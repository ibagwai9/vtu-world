import {
  Controller,
  Post,
  Param,
  Req,
  RawBodyRequest,
  HttpCode,
  HttpStatus,
  Logger,
  Headers,
  UnauthorizedException,
  ServiceUnavailableException,
} from '@nestjs/common';
import * as crypto from 'crypto';
import { ApiTags } from '@nestjs/swagger';
import { Public } from '../../common/decorators/public.decorator';
import { PrismaService } from '../../prisma/prisma.service';
import { ProviderRouterService } from '../providers/provider-router.service';
import { TransactionSettlementService } from '../purchases/transaction-settlement.service';
import type { Request } from 'express';

@ApiTags('webhooks')
@Controller('webhooks')
export class WebhooksController {
  private readonly logger = new Logger(WebhooksController.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly providerRouter: ProviderRouterService,
    private readonly settlement: TransactionSettlementService,
  ) {}

  /** Termii SMS delivery reports. Verified with X-Termii-Signature (HMAC SHA512). */
  @Public()
  @Post('sms/termii')
  @HttpCode(HttpStatus.OK)
  async handleTermiiWebhook(
    @Headers('x-termii-signature') signature: string | undefined,
    @Req() req: RawBodyRequest<Request>,
  ) {
    const secret = process.env.TERMII_WEBHOOK_SECRET;
    if (!secret) {
      this.logger.warn('TERMII_WEBHOOK_SECRET is not set; rejecting Termii webhook.');
      throw new ServiceUnavailableException('Webhook is not configured');
    }

    const rawBody = req.rawBody;
    if (!rawBody || !signature) {
      throw new UnauthorizedException('Missing webhook signature');
    }

    const expected = crypto.createHmac('sha512', secret).update(rawBody).digest('hex');
    const given = signature.trim().toLowerCase();
    const expectedBuf = Buffer.from(expected, 'utf8');
    const givenBuf = Buffer.from(given, 'utf8');
    if (expectedBuf.length !== givenBuf.length || !crypto.timingSafeEqual(expectedBuf, givenBuf)) {
      throw new UnauthorizedException('Invalid webhook signature');
    }

    let event: Record<string, unknown>;
    try {
      event = JSON.parse(rawBody.toString()) as Record<string, unknown>;
    } catch {
      this.logger.warn('Termii webhook body is not valid JSON');
      return { received: true };
    }

    const str = (value: unknown): string | null =>
      typeof value === 'string' && value.length > 0 ? value : null;

    // message_id identifies the SMS. Fall back to the request id, then to a hash
    // of the body, so a report without ids is still stored and de-duplicated.
    const messageId =
      str(event.message_id) ??
      str(event.id) ??
      crypto.createHash('sha256').update(rawBody).digest('hex').slice(0, 32);

    const data = {
      requestId: str(event.id),
      type: str(event.type),
      receiver: str(event.receiver),
      sender: str(event.sender),
      status: str(event.status),
      channel: str(event.channel),
      cost: str(event.cost),
      sentAt: str(event.sent_at),
      payload: event as object,
    };

    await this.prisma.termiiDeliveryReport.upsert({
      where: { messageId },
      create: { messageId, ...data },
      update: data,
    });

    this.logger.log(
      `Termii delivery report saved: message ${messageId} to ${data.receiver ?? 'unknown'} → ${data.status ?? 'unknown'}`,
    );

    return { received: true };
  }

  /** Inbound async callbacks from VTU providers */
  @Public()
  @Post('providers/:providerId')
  @HttpCode(HttpStatus.OK)
  async handleProviderWebhook(
    @Param('providerId') providerId: string,
    @Req() req: RawBodyRequest<Request>,
  ) {
    const rawBody = req.rawBody;
    if (!rawBody) return { received: true };

    try {
      const adapter = await this.providerRouter.getAdapterById(providerId);
      const result = await adapter.handleWebhook(JSON.parse(rawBody.toString()) as unknown);

      if (result.providerReference) {
        // The provider reference is usually our own request-id (idempotency key),
        // which is not stored on the transaction until it completes — match both.
        const txn = await this.prisma.transaction.findFirst({
          where: {
            OR: [
              { providerReference: result.providerReference },
              { idempotencyKey: result.providerReference },
            ],
          },
          select: { id: true, status: true },
        });

        if (
          txn &&
          ['WALLET_DEBITED', 'PROVIDER_PENDING', 'RECONCILING', 'TIMEOUT'].includes(txn.status)
        ) {
          if (result.status === 'success') {
            await this.settlement.complete(
              txn.id,
              result.providerReference,
              result.message ? { message: result.message } : undefined,
            );
            this.logger.log(`Webhook resolved transaction ${txn.id} → COMPLETED`);
          } else if (result.status === 'failed') {
            await this.settlement.refund(
              txn.id,
              result.message ?? 'Provider reported failure',
            );
            this.logger.log(`Webhook resolved transaction ${txn.id} → REFUNDED`);
          }
        }
      }
    } catch (error) {
      this.logger.error(`Webhook error for provider ${providerId}:`, error);
    }

    return { received: true };
  }
}
