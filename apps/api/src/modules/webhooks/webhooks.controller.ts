import { Controller, Post, Param, Req, RawBodyRequest, HttpCode, HttpStatus, Logger } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Public } from '../../common/decorators/public.decorator';
import { PrismaService } from '../../prisma/prisma.service';
import { ProviderRouterService } from '../providers/provider-router.service';
import type { Request } from 'express';

@ApiTags('webhooks')
@Controller('webhooks')
export class WebhooksController {
  private readonly logger = new Logger(WebhooksController.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly providerRouter: ProviderRouterService,
  ) {}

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
        // Find the transaction by provider reference and update its status
        const txn = await this.prisma.transaction.findFirst({
          where: { providerReference: result.providerReference },
        });

        if (txn && txn.status === 'RECONCILING') {
          const newStatus = result.status === 'success' ? 'COMPLETED' : 'PROVIDER_FAILED';
          await this.prisma.$transaction([
            this.prisma.transactionEvent.create({
              data: {
                transactionId: txn.id,
                fromStatus: 'RECONCILING',
                toStatus: newStatus,
                triggeredBy: 'webhook',
                metadata: { providerReference: result.providerReference },
              },
            }),
            this.prisma.transaction.update({
              where: { id: txn.id },
              data: { status: newStatus, providerReference: result.providerReference },
            }),
          ]);
          this.logger.log(`Webhook resolved transaction ${txn.id} → ${newStatus}`);
        }
      }
    } catch (error) {
      this.logger.error(`Webhook error for provider ${providerId}:`, error);
    }

    return { received: true };
  }
}
