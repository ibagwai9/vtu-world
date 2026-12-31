import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { ProviderRouterService } from '../providers/provider-router.service';
import { fundingFeeRuleFromEnv } from '../wallets/funding-fee';

// ── All action types a provider can support ───────────────────────────────────
export const PROVIDER_ACTION_TYPES = [
  // Service vending
  'data_purchase',
  'airtime_purchase',
  'cable_subscribe',
  'bill_payment',
  'exam_pin',
  'data_card',
  'recharge_card',
  'bulksms_send',
  // Validation
  'verify_iuc',
  'verify_meter',
  // Plans / catalog
  'get_data_plans',
  'get_cable_plans',
  'get_bill_packages',
  'get_exam_types',
  // Wallet / balance
  'check_balance',
  // Webhook
  'webhook_callback',
] as const;

export type ProviderActionType = (typeof PROVIDER_ACTION_TYPES)[number];

/** Registered adapter keys — extend as new adapters are coded */
export const REGISTERED_ADAPTER_KEYS = ['vtpass', 'baxi', 'adex_dataplug', 'mysubwallet'] as const;
export type AdapterKey = (typeof REGISTERED_ADAPTER_KEYS)[number];

@Injectable()
export class AdminService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly providerRouter: ProviderRouterService,
  ) {}

  // ── Users ────────────────────────────────────────────────────────────────

  async listUsers(opts: { cursor?: string; limit?: number; search?: string }) {
    const limit = Math.min(opts.limit ?? 20, 100);
    const items = await this.prisma.user.findMany({
      take: limit + 1,
      ...(opts.cursor ? { cursor: { id: opts.cursor }, skip: 1 } : {}),
      ...(opts.search ? { where: { phone: { contains: opts.search } } } : {}),
      orderBy: { createdAt: 'desc' },
      select: {
        id: true, phone: true, email: true, kycTier: true,
        isActive: true, isSuspended: true, lastLoginAt: true, createdAt: true,
      },
    });

    const hasMore = items.length > limit;
    const page = hasMore ? items.slice(0, limit) : items;
    return {
      items: page.map((u) => ({
        ...u,
        lastLoginAt: u.lastLoginAt?.toISOString() ?? null,
        createdAt: u.createdAt.toISOString(),
      })),
      nextCursor: hasMore ? (page[page.length - 1]?.id ?? null) : null,
    };
  }

  async updateUserStatus(
    targetUserId: string,
    action: 'suspend' | 'activate',
    reason?: string,
  ) {
    const user = await this.prisma.user.findUnique({ where: { id: targetUserId } });
    if (!user) throw new NotFoundException('User not found');

    return this.prisma.user.update({
      where: { id: targetUserId },
      data: {
        isSuspended: action === 'suspend',
        suspendedAt: action === 'suspend' ? new Date() : null,
        suspendReason: action === 'suspend' ? (reason ?? null) : null,
        isActive: action !== 'suspend',
      },
      select: { id: true, isSuspended: true, isActive: true },
    });
  }

  // ── Providers ─────────────────────────────────────────────────────────────

  private serializeProvider(p: {
    id: string;
    name: string;
    adapterKey: string;
    baseUrl: string;
    authType: string;
    authHeaderName: string | null;
    isActive: boolean;
    sandboxMode: boolean;
    createdAt: Date;
    updatedAt: Date;
    actions?: Array<{
      id: string;
      actionType: string;
      method: string;
      pathTemplate: string;
      requestBodyTemplate: unknown;
      responseSuccessPath: string | null;
      responseSuccessValue: string | null;
      responseReferencePath: string | null;
      responseMessagePath: string | null;
    }>;
  }) {
    return {
      id: p.id,
      name: p.name,
      adapterKey: p.adapterKey,
      baseUrl: p.baseUrl,
      authType: p.authType,
      authHeaderName: p.authHeaderName,
      isActive: p.isActive,
      sandboxMode: p.sandboxMode,
      createdAt: p.createdAt.toISOString(),
      updatedAt: p.updatedAt.toISOString(),
      actions: p.actions ?? [],
    };
  }

  async listProviders() {
    const providers = await this.prisma.provider.findMany({
      select: {
        id: true, name: true, adapterKey: true, baseUrl: true,
        authType: true, authHeaderName: true, isActive: true, sandboxMode: true,
        createdAt: true, updatedAt: true,
        actions: {
          select: {
            id: true, actionType: true, method: true, pathTemplate: true,
            requestBodyTemplate: true, responseSuccessPath: true,
            responseSuccessValue: true, responseReferencePath: true, responseMessagePath: true,
          },
          orderBy: { actionType: 'asc' },
        },
      },
      orderBy: { name: 'asc' },
    });
    return providers.map((p) => this.serializeProvider(p));
  }

  async getProvider(providerId: string) {
    const provider = await this.prisma.provider.findUnique({
      where: { id: providerId },
      select: {
        id: true, name: true, adapterKey: true, baseUrl: true,
        authType: true, authHeaderName: true, isActive: true, sandboxMode: true,
        createdAt: true, updatedAt: true,
        actions: {
          select: {
            id: true, actionType: true, method: true, pathTemplate: true,
            requestBodyTemplate: true, responseSuccessPath: true,
            responseSuccessValue: true, responseReferencePath: true, responseMessagePath: true,
          },
          orderBy: { actionType: 'asc' },
        },
      },
    });
    if (!provider) throw new NotFoundException('Provider not found');
    return this.serializeProvider(provider);
  }

  async createProvider(data: {
    name: string;
    adapterKey: string;
    baseUrl: string;
    authType?: string;
    authHeaderName?: string;
    apiKey?: string;
    sandboxMode?: boolean;
  }) {
    if (!REGISTERED_ADAPTER_KEYS.includes(data.adapterKey as AdapterKey)) {
      throw new BadRequestException(
        `Unknown adapterKey '${data.adapterKey}'. Must be one of: ${REGISTERED_ADAPTER_KEYS.join(', ')}`,
      );
    }

    const existing = await this.prisma.provider.findUnique({ where: { name: data.name } });
    if (existing) throw new ConflictException(`Provider '${data.name}' already exists`);

    const created = await this.prisma.provider.create({
      data: {
        name: data.name,
        adapterKey: data.adapterKey,
        baseUrl: data.baseUrl,
        authType: (data.authType ?? 'BEARER') as import('@prisma/client').AuthType,
        authHeaderName: data.authHeaderName ?? null,
        // NOTE: production — encrypt before storage via EncryptionService
        encryptedApiKey: data.apiKey ?? null,
        sandboxMode: data.sandboxMode ?? false,
        isActive: true,
      },
      select: {
        id: true, name: true, adapterKey: true, baseUrl: true,
        authType: true, authHeaderName: true, isActive: true, sandboxMode: true,
        createdAt: true, updatedAt: true,
        actions: { select: { id: true, actionType: true, method: true, pathTemplate: true,
          requestBodyTemplate: true, responseSuccessPath: true, responseSuccessValue: true,
          responseReferencePath: true, responseMessagePath: true } },
      },
    });
    return this.serializeProvider(created);
  }

  async updateProvider(
    providerId: string,
    data: {
      name?: string;
      baseUrl?: string;
      authType?: string;
      authHeaderName?: string;
      apiKey?: string;
      isActive?: boolean;
      sandboxMode?: boolean;
    },
  ) {
    const provider = await this.prisma.provider.findUnique({ where: { id: providerId } });
    if (!provider) throw new NotFoundException('Provider not found');

    if (data.name && data.name !== provider.name) {
      const clash = await this.prisma.provider.findUnique({ where: { name: data.name } });
      if (clash) throw new ConflictException(`Name '${data.name}' already taken`);
    }

    const updateData: Record<string, unknown> = {};
    if (data.name !== undefined) updateData.name = data.name;
    if (data.baseUrl !== undefined) updateData.baseUrl = data.baseUrl;
    if (data.authType !== undefined) updateData.authType = data.authType;
    if (data.authHeaderName !== undefined) updateData.authHeaderName = data.authHeaderName;
    if (data.apiKey !== undefined) updateData.encryptedApiKey = data.apiKey;
    if (data.isActive !== undefined) updateData.isActive = data.isActive;
    if (data.sandboxMode !== undefined) updateData.sandboxMode = data.sandboxMode;

    const updated = await this.prisma.provider.update({
      where: { id: providerId },
      data: updateData,
      select: {
        id: true, name: true, adapterKey: true, baseUrl: true,
        authType: true, authHeaderName: true, isActive: true, sandboxMode: true,
        createdAt: true, updatedAt: true,
        actions: { select: { id: true, actionType: true, method: true, pathTemplate: true,
          requestBodyTemplate: true, responseSuccessPath: true, responseSuccessValue: true,
          responseReferencePath: true, responseMessagePath: true } },
      },
    });
    return this.serializeProvider(updated);
  }

  async deleteProvider(providerId: string) {
    const provider = await this.prisma.provider.findUnique({
      where: { id: providerId },
      include: { transactions: { take: 1 } },
    });
    if (!provider) throw new NotFoundException('Provider not found');

    if (provider.transactions.length > 0) {
      throw new BadRequestException(
        'Cannot delete a provider with transactions. Deactivate it instead.',
      );
    }

    await this.prisma.serviceProviderConfig.updateMany({
      where: { activeProviderId: providerId },
      data: { activeProviderId: null, isActive: false },
    });

    await this.prisma.providerAction.deleteMany({ where: { providerId } });
    await this.prisma.provider.delete({ where: { id: providerId } });
    return { success: true };
  }

  // ── Provider Actions (endpoint registry per provider) ─────────────────────

  async listProviderActions(providerId: string) {
    await this.getProvider(providerId); // 404 if not found
    return this.prisma.providerAction.findMany({
      where: { providerId },
      orderBy: { actionType: 'asc' },
    });
  }

  async upsertProviderAction(
    providerId: string,
    data: {
      actionType: string;
      method: 'GET' | 'POST';
      pathTemplate: string;
      requestBodyTemplate?: Record<string, unknown> | null;
      responseSuccessPath?: string | null;
      responseSuccessValue?: string | null;
      responseReferencePath?: string | null;
      responseMessagePath?: string | null;
    },
  ) {
    if (!PROVIDER_ACTION_TYPES.includes(data.actionType as ProviderActionType)) {
      throw new BadRequestException(
        `Unknown actionType '${data.actionType}'. Valid types: ${PROVIDER_ACTION_TYPES.join(', ')}`,
      );
    }

    await this.getProvider(providerId); // 404 if not found

    const existing = await this.prisma.providerAction.findUnique({
      where: { providerId_actionType: { providerId, actionType: data.actionType } },
    });

    if (existing) {
      return this.prisma.providerAction.update({
        where: { id: existing.id },
        data: {
          method: data.method,
          pathTemplate: data.pathTemplate,
          requestBodyTemplate: (data.requestBodyTemplate ?? undefined) as import('@prisma/client').Prisma.InputJsonValue | undefined,
          responseSuccessPath: data.responseSuccessPath ?? null,
          responseSuccessValue: data.responseSuccessValue ?? null,
          responseReferencePath: data.responseReferencePath ?? null,
          responseMessagePath: data.responseMessagePath ?? null,
        },
      });
    }

    return this.prisma.providerAction.create({
      data: {
        providerId,
        actionType: data.actionType,
        method: data.method,
        pathTemplate: data.pathTemplate,
        requestBodyTemplate: (data.requestBodyTemplate ?? undefined) as import('@prisma/client').Prisma.InputJsonValue | undefined,
        responseSuccessPath: data.responseSuccessPath ?? null,
        responseSuccessValue: data.responseSuccessValue ?? null,
        responseReferencePath: data.responseReferencePath ?? null,
        responseMessagePath: data.responseMessagePath ?? null,
      },
    });
  }

  async deleteProviderAction(providerId: string, actionId: string) {
    const action = await this.prisma.providerAction.findUnique({
      where: { id: actionId },
    });
    if (!action || action.providerId !== providerId) {
      throw new NotFoundException('Provider action not found');
    }
    await this.prisma.providerAction.delete({ where: { id: actionId } });
    return { success: true };
  }

  // ── Service Routing Config ─────────────────────────────────────────────────

  async listServiceConfigs() {
    const configs = await this.prisma.serviceProviderConfig.findMany({
      include: {
        activeProvider: {
          select: { id: true, name: true, adapterKey: true, isActive: true },
        },
      },
      orderBy: [{ serviceType: 'asc' }, { network: 'asc' }],
    });

    return configs.map((c) => ({
      id: c.id,
      serviceType: c.serviceType,
      network: c.network,
      isActive: c.isActive,
      activeProvider: c.activeProvider ?? null,
      updatedAt: c.updatedAt.toISOString(),
    }));
  }

  async setServiceConfig(
    serviceType: string,
    network: string | null | undefined,
    providerId: string | null,
  ) {
    const VALID_SERVICES = ['AIRTIME', 'DATA', 'CABLE', 'ELECTRICITY', 'EDUCATION'];
    const normalizedService = serviceType.toUpperCase();
    if (!VALID_SERVICES.includes(normalizedService)) {
      throw new BadRequestException(`Unknown serviceType '${serviceType}'`);
    }

    if (providerId) {
      const provider = await this.prisma.provider.findUnique({ where: { id: providerId } });
      if (!provider) throw new NotFoundException(`Provider ${providerId} not found`);
    }

    const existing = await this.prisma.serviceProviderConfig.findFirst({
      where: {
        serviceType: normalizedService as import('@prisma/client').ServiceType,
        network: network ?? null,
      },
    });

    const select = {
      include: {
        activeProvider: {
          select: { id: true, name: true, adapterKey: true, isActive: true },
        },
      },
    };

    const record = existing
      ? await this.prisma.serviceProviderConfig.update({
          where: { id: existing.id },
          data: { activeProviderId: providerId ?? null, isActive: !!providerId },
          ...select,
        })
      : await this.prisma.serviceProviderConfig.create({
          data: {
            serviceType: normalizedService as import('@prisma/client').ServiceType,
            network: network ?? null,
            activeProviderId: providerId ?? null,
            isActive: !!providerId,
          },
          ...select,
        });

    return {
      id: record.id,
      serviceType: record.serviceType,
      network: record.network,
      isActive: record.isActive,
      activeProvider: record.activeProvider ?? null,
      updatedAt: record.updatedAt.toISOString(),
    };
  }

  // ── Electricity DISCOs ────────────────────────────────────────────────────

  async listDiscos(includeInactive = false) {
    return this.prisma.electricityDisco.findMany({
      where: includeInactive ? undefined : { isActive: true },
      orderBy: { code: 'asc' },
    });
  }

  async createDisco(data: { code: string; name: string; state?: string | null }) {
    const existing = await this.prisma.electricityDisco.findUnique({
      where: { code: data.code.toUpperCase() },
    });
    if (existing) {
      throw new ConflictException(`DISCO with code '${data.code}' already exists`);
    }

    return this.prisma.electricityDisco.create({
      data: {
        code: data.code.toUpperCase(),
        name: data.name,
        state: data.state ?? null,
        isActive: true,
      },
    });
  }

  async updateDisco(
    discoId: string,
    data: { name?: string; state?: string | null; isActive?: boolean },
  ) {
    const disco = await this.prisma.electricityDisco.findUnique({ where: { id: discoId } });
    if (!disco) throw new NotFoundException('DISCO not found');

    return this.prisma.electricityDisco.update({
      where: { id: discoId },
      data: {
        ...(data.name !== undefined ? { name: data.name } : {}),
        ...(data.state !== undefined ? { state: data.state } : {}),
        ...(data.isActive !== undefined ? { isActive: data.isActive } : {}),
      },
    });
  }

  async deleteDisco(discoId: string) {
    const disco = await this.prisma.electricityDisco.findUnique({
      where: { id: discoId },
      include: { products: { take: 1 } },
    });
    if (!disco) throw new NotFoundException('DISCO not found');

    if (disco.products.length > 0) {
      throw new BadRequestException(
        'Cannot delete a DISCO that has products. Deactivate it instead.',
      );
    }

    await this.prisma.electricityDisco.delete({ where: { id: discoId } });
    return { success: true };
  }

  // ── Product / Plan Catalog ────────────────────────────────────────────────

  async listProducts(opts: {
    providerId?: string;
    serviceType?: string;
    network?: string;
    dataPlanCategory?: string;
    discoId?: string;
    isActive?: boolean;
    cursor?: string;
    limit?: number;
  }) {
    const limit = Math.min(opts.limit ?? 50, 200);
    const items = await this.prisma.product.findMany({
      take: limit + 1,
      ...(opts.cursor ? { cursor: { id: opts.cursor }, skip: 1 } : {}),
      where: {
        ...(opts.providerId ? { providerId: opts.providerId } : {}),
        ...(opts.serviceType
          ? { serviceType: opts.serviceType.toUpperCase() as import('@prisma/client').ServiceType }
          : {}),
        ...(opts.network ? { network: opts.network } : {}),
        ...(opts.dataPlanCategory
          ? { dataPlanCategory: opts.dataPlanCategory.toUpperCase() as import('@prisma/client').DataPlanCategory }
          : {}),
        ...(opts.discoId ? { discoId: opts.discoId } : {}),
        ...(opts.isActive !== undefined ? { isActive: opts.isActive } : {}),
      },
      include: {
        disco: true,
      },
      orderBy: [
        { serviceType: 'asc' },
        { network: 'asc' },
        { dataPlanCategory: 'asc' },
        { priceKobo: 'asc' },
      ],
    });

    const hasMore = items.length > limit;
    const page = hasMore ? items.slice(0, limit) : items;
    return {
      items: page.map((p) => ({
        ...p,
        priceKobo: Number(p.priceKobo),
        dataSizeBytes: p.dataSizeBytes ? Number(p.dataSizeBytes) : null,
        createdAt: p.createdAt.toISOString(),
        updatedAt: p.updatedAt.toISOString(),
      })),
      nextCursor: hasMore ? (page[page.length - 1]?.id ?? null) : null,
    };
  }

  async createProduct(data: {
    providerId: string;
    serviceType: string;
    network?: string | null;
    name: string;
    dataPlanCategory?: string | null;
    dataSize?: string | null;
    dataSizeBytes?: number | null;
    discoId?: string | null;
    meterType?: string | null;
    externalCode: string;
    priceKobo: number;
    validity?: string | null;
    metadata?: Record<string, unknown> | null;
  }) {
    const provider = await this.prisma.provider.findUnique({ where: { id: data.providerId } });
    if (!provider) throw new NotFoundException(`Provider ${data.providerId} not found`);

    if (data.discoId) {
      const disco = await this.prisma.electricityDisco.findUnique({ where: { id: data.discoId } });
      if (!disco) throw new NotFoundException(`DISCO ${data.discoId} not found`);
    }

    const product = await this.prisma.product.create({
      data: {
        providerId: data.providerId,
        serviceType: data.serviceType.toUpperCase() as import('@prisma/client').ServiceType,
        network: data.network ?? null,
        name: data.name,
        dataPlanCategory: data.dataPlanCategory
          ? (data.dataPlanCategory.toUpperCase() as import('@prisma/client').DataPlanCategory)
          : null,
        dataSize: data.dataSize ?? null,
        dataSizeBytes: data.dataSizeBytes ? BigInt(data.dataSizeBytes) : null,
        discoId: data.discoId ?? null,
        meterType: data.meterType ?? null,
        externalCode: data.externalCode,
        priceKobo: BigInt(data.priceKobo),
        validity: data.validity ?? null,
        metadata: (data.metadata ?? undefined) as import('@prisma/client').Prisma.InputJsonValue | undefined,
        isActive: true,
      },
      include: { disco: true },
    });

    return {
      ...product,
      priceKobo: Number(product.priceKobo),
      dataSizeBytes: product.dataSizeBytes ? Number(product.dataSizeBytes) : null,
      createdAt: product.createdAt.toISOString(),
      updatedAt: product.updatedAt.toISOString(),
    };
  }

  async updateProduct(
    productId: string,
    data: {
      name?: string;
      dataPlanCategory?: string | null;
      dataSize?: string | null;
      dataSizeBytes?: number | null;
      discoId?: string | null;
      meterType?: string | null;
      externalCode?: string;
      priceKobo?: number;
      validity?: string | null;
      isActive?: boolean;
      metadata?: Record<string, unknown> | null;
    },
  ) {
    const product = await this.prisma.product.findUnique({ where: { id: productId } });
    if (!product) throw new NotFoundException('Product not found');

    if (data.discoId) {
      const disco = await this.prisma.electricityDisco.findUnique({ where: { id: data.discoId } });
      if (!disco) throw new NotFoundException(`DISCO ${data.discoId} not found`);
    }

    const updateData: Record<string, unknown> = {};
    if (data.name !== undefined) updateData.name = data.name;
    if (data.dataPlanCategory !== undefined)
      updateData.dataPlanCategory = data.dataPlanCategory
        ? data.dataPlanCategory.toUpperCase()
        : null;
    if (data.dataSize !== undefined) updateData.dataSize = data.dataSize;
    if (data.dataSizeBytes !== undefined)
      updateData.dataSizeBytes = data.dataSizeBytes ? BigInt(data.dataSizeBytes) : null;
    if (data.discoId !== undefined) updateData.discoId = data.discoId ?? null;
    if (data.meterType !== undefined) updateData.meterType = data.meterType;
    if (data.externalCode !== undefined) updateData.externalCode = data.externalCode;
    if (data.priceKobo !== undefined) updateData.priceKobo = BigInt(data.priceKobo);
    if (data.validity !== undefined) updateData.validity = data.validity;
    if (data.isActive !== undefined) updateData.isActive = data.isActive;
    if (data.metadata !== undefined) updateData.metadata = data.metadata;

    const updated = await this.prisma.product.update({
      where: { id: productId },
      data: updateData,
      include: { disco: true },
    });

    return {
      ...updated,
      priceKobo: Number(updated.priceKobo),
      dataSizeBytes: updated.dataSizeBytes ? Number(updated.dataSizeBytes) : null,
      createdAt: updated.createdAt.toISOString(),
      updatedAt: updated.updatedAt.toISOString(),
    };
  }

  async deleteProduct(productId: string) {
    const product = await this.prisma.product.findUnique({
      where: { id: productId },
      include: { transactions: { take: 1 } },
    });
    if (!product) throw new NotFoundException('Product not found');

    if (product.transactions.length > 0) {
      throw new BadRequestException(
        'Cannot delete a product with transactions. Deactivate it instead.',
      );
    }

    await this.prisma.product.delete({ where: { id: productId } });
    return { success: true };
  }

  // ── Transactions ──────────────────────────────────────────────────────────

  async listTransactions(opts: {
    cursor?: string;
    limit?: number;
    userId?: string;
    status?: string;
    serviceType?: string;
    search?: string;
    from?: string;
    to?: string;
  }) {
    const limit = Math.min(opts.limit ?? 20, 100);
    const search = opts.search?.trim();
    const items = await this.prisma.transaction.findMany({
      take: limit + 1,
      ...(opts.cursor ? { cursor: { id: opts.cursor }, skip: 1 } : {}),
      where: {
        ...(opts.userId ? { userId: opts.userId } : {}),
        ...(opts.status ? { status: opts.status.toUpperCase() as 'COMPLETED' } : {}),
        ...(opts.serviceType ? { serviceType: opts.serviceType.toUpperCase() as 'DATA' } : {}),
        ...(search
          ? {
              OR: [
                { recipient: { contains: search, mode: 'insensitive' as const } },
                { id: { contains: search, mode: 'insensitive' as const } },
                { providerReference: { contains: search, mode: 'insensitive' as const } },
              ],
            }
          : {}),
        ...(opts.from || opts.to
          ? {
              createdAt: {
                ...(opts.from ? { gte: new Date(opts.from) } : {}),
                ...(opts.to ? { lte: new Date(opts.to) } : {}),
              },
            }
          : {}),
      },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true, serviceType: true, amountKobo: true, status: true,
        recipient: true, userId: true, createdAt: true,
      },
    });

    const hasMore = items.length > limit;
    const page = hasMore ? items.slice(0, limit) : items;
    return {
      items: page.map((t) => ({
        ...t,
        amountKobo: Number(t.amountKobo),
        createdAt: t.createdAt.toISOString(),
      })),
      nextCursor: hasMore ? (page[page.length - 1]?.id ?? null) : null,
    };
  }

  // ── Audit Logs ────────────────────────────────────────────────────────────

  async listAuditLogs(opts: { cursor?: string; limit?: number; action?: string }) {
    const limit = Math.min(opts.limit ?? 20, 100);
    const items = await this.prisma.auditLog.findMany({
      take: limit + 1,
      ...(opts.cursor ? { cursor: { id: opts.cursor }, skip: 1 } : {}),
      ...(opts.action ? { where: { action: { contains: opts.action } } } : {}),
      orderBy: { createdAt: 'desc' },
      select: { id: true, userId: true, action: true, metadata: true, createdAt: true },
    });

    const hasMore = items.length > limit;
    const page = hasMore ? items.slice(0, limit) : items;
    return {
      items: page.map((l) => ({ ...l, createdAt: l.createdAt.toISOString() })),
      nextCursor: hasMore ? (page[page.length - 1]?.id ?? null) : null,
    };
  }

  // ── Overview dashboard ────────────────────────────────────────────────────

  async getOverview() {
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

    const [
      totalUsers,
      activeUsers,
      suspendedUsers,
      newUsers7d,
      totalTransactions,
      completedTransactions,
      failedTransactions,
      todayTransactions,
      completedVolume,
      todayCompletedVolume,
      walletTotal,
      fundingRevenue,
      fundingTax,
      totalProviders,
      activeProviders,
      recent,
    ] = await Promise.all([
      this.prisma.user.count(),
      this.prisma.user.count({ where: { isActive: true, isSuspended: false } }),
      this.prisma.user.count({ where: { isSuspended: true } }),
      this.prisma.user.count({ where: { createdAt: { gte: sevenDaysAgo } } }),
      this.prisma.transaction.count(),
      this.prisma.transaction.count({ where: { status: 'COMPLETED' } }),
      this.prisma.transaction.count({
        where: { status: { in: ['PROVIDER_FAILED', 'REFUNDED'] } },
      }),
      this.prisma.transaction.count({ where: { createdAt: { gte: startOfToday } } }),
      this.prisma.transaction.aggregate({
        where: { status: 'COMPLETED' },
        _sum: { amountKobo: true },
      }),
      this.prisma.transaction.aggregate({
        where: { status: 'COMPLETED', createdAt: { gte: startOfToday } },
        _sum: { amountKobo: true },
      }),
      this.prisma.wallet.aggregate({ _sum: { balanceKobo: true } }),
      this.prisma.platformLedgerEntry.aggregate({
        where: { category: 'REVENUE' },
        _sum: { amountKobo: true },
      }),
      this.prisma.platformLedgerEntry.aggregate({
        where: { category: 'TAX' },
        _sum: { amountKobo: true },
      }),
      this.prisma.provider.count(),
      this.prisma.provider.count({ where: { isActive: true } }),
      this.prisma.transaction.findMany({
        orderBy: { createdAt: 'desc' },
        take: 8,
        select: {
          id: true, serviceType: true, amountKobo: true, status: true,
          recipient: true, userId: true, createdAt: true,
        },
      }),
    ]);

    const revenueKobo = Number(fundingRevenue._sum.amountKobo ?? 0);
    const taxKobo = Number(fundingTax._sum.amountKobo ?? 0);

    return {
      users: {
        total: totalUsers,
        active: activeUsers,
        suspended: suspendedUsers,
        newLast7Days: newUsers7d,
      },
      transactions: {
        total: totalTransactions,
        completed: completedTransactions,
        failed: failedTransactions,
        volumeKobo: Number(completedVolume._sum.amountKobo ?? 0),
        todayCount: todayTransactions,
        todayVolumeKobo: Number(todayCompletedVolume._sum.amountKobo ?? 0),
      },
      wallets: {
        totalBalanceKobo: Number(walletTotal._sum.balanceKobo ?? 0),
      },
      fundingFees: {
        revenueKobo,
        taxKobo,
        totalKobo: revenueKobo + taxKobo,
      },
      providers: {
        total: totalProviders,
        active: activeProviders,
      },
      recentTransactions: recent.map((t) => ({
        ...t,
        amountKobo: Number(t.amountKobo),
        createdAt: t.createdAt.toISOString(),
      })),
    };
  }

  // ── Roles & permissions ───────────────────────────────────────────────────

  async listRoles() {
    const roles = await this.prisma.role.findMany({
      include: {
        permissions: { include: { permission: { select: { key: true } } } },
        _count: { select: { userRoles: true } },
      },
      orderBy: { name: 'asc' },
    });

    return roles.map((role) => ({
      id: role.id,
      name: role.name,
      description: role.description,
      permissions: role.permissions.map((p) => p.permission.key).sort(),
      userCount: role._count.userRoles,
      createdAt: role.createdAt.toISOString(),
    }));
  }

  // ── Themes (read-only listing) ────────────────────────────────────────────

  async listThemes() {
    const themes = await this.prisma.theme.findMany({
      include: {
        versions: {
          orderBy: { createdAt: 'desc' },
          select: { id: true, isDraft: true, activatedAt: true, createdAt: true, tokens: true },
        },
      },
      orderBy: { createdAt: 'asc' },
    });

    return themes.map((theme) => ({
      id: theme.id,
      name: theme.name,
      description: theme.description,
      isActive: theme.isActive,
      createdAt: theme.createdAt.toISOString(),
      updatedAt: theme.updatedAt.toISOString(),
      versions: theme.versions.map((v) => ({
        id: v.id,
        isDraft: v.isDraft,
        activatedAt: v.activatedAt?.toISOString() ?? null,
        createdAt: v.createdAt.toISOString(),
        tokens: (v.tokens ?? {}) as Record<string, string>,
      })),
    }));
  }

  // ── System config (read-only, non-secret) ─────────────────────────────────

  getSystemConfig() {
    const env = process.env;
    const num = (key: string, fallback: number): number => {
      const value = Number(env[key]);
      return Number.isFinite(value) && value > 0 ? value : fallback;
    };

    return {
      environment: env.NODE_ENV ?? 'development',
      appUrl: env.APP_URL ?? null,
      maintenanceMode: env.MAINTENANCE_MODE === 'true',
      fundingFee: fundingFeeRuleFromEnv(env),
      otp: {
        expiresInMinutes: num('OTP_EXPIRES_IN_MINUTES', 5),
        maxAttempts: num('OTP_MAX_ATTEMPTS', 3),
      },
      pin: {
        maxAttempts: num('PIN_MAX_ATTEMPTS', 5),
        lockoutMinutes: num('PIN_LOCKOUT_MINUTES', 15),
      },
      rateLimit: {
        authMax: num('RATE_LIMIT_AUTH_MAX', 10),
        authTtlSec: num('RATE_LIMIT_AUTH_TTL_SEC', 60),
        globalMax: num('RATE_LIMIT_GLOBAL_MAX', 120),
        globalTtlSec: num('RATE_LIMIT_GLOBAL_TTL_SEC', 60),
      },
      smsProvider: env.SMS_PROVIDER ?? null,
      reconciliationCron: env.RECONCILIATION_CRON ?? null,
    };
  }

  // ── Provider Balance Check ────────────────────────────────────────────────

  /**
   * Check the wallet balance of a configured provider via its adapter.
   * Admin-only — used to monitor provider credits before they run dry.
   */
  async checkProviderBalance(providerId: string) {
    // Validate provider exists first for a clean 404 response
    const provider = await this.prisma.provider.findUnique({
      where: { id: providerId },
      select: { id: true, name: true, adapterKey: true, isActive: true },
    });
    if (!provider) throw new NotFoundException('Provider not found');

    const adapter = await this.providerRouter.getAdapterById(providerId);
    const result = await adapter.checkBalance();

    return {
      providerId: provider.id,
      providerName: provider.name,
      adapterKey: provider.adapterKey,
      ...result,
    };
  }

  // ── Provider Test Connection ──────────────────────────────────────────────

  /**
   * Ping a provider API to verify credentials and network connectivity.
   * Does not throw — always returns { reachable, latencyMs, message? }.
   */
  async testProviderConnection(providerId: string) {
    const provider = await this.prisma.provider.findUnique({
      where: { id: providerId },
      select: { id: true, name: true, adapterKey: true },
    });
    if (!provider) throw new NotFoundException('Provider not found');

    const adapter = await this.providerRouter.getAdapterById(providerId);
    const result = await adapter.testConnection();

    return {
      providerId: provider.id,
      providerName: provider.name,
      adapterKey: provider.adapterKey,
      ...result,
    };
  }

  // ── Bulk Product Import ───────────────────────────────────────────────────

  /**
   * Bulk-import products from an external source (JSON payload).
   *
   * Accepts an array of product definitions and upserts them by
   * (providerId, serviceType, externalCode). This lets admins seed
   * plan catalogs without going through the single-create endpoint
   * one-by-one. Existing products with the same externalCode are
   * updated; new ones are inserted.
   *
   * Returns counts: { created, updated, failed, errors }.
   */
  async bulkImportProducts(
    providerId: string,
    products: Array<{
      serviceType: string;
      network?: string | null;
      name: string;
      dataPlanCategory?: string | null;
      dataSize?: string | null;
      dataSizeBytes?: number | null;
      discoId?: string | null;
      meterType?: string | null;
      externalCode: string;
      priceKobo: number;
      validity?: string | null;
      metadata?: Record<string, unknown> | null;
    }>,
  ) {
    const provider = await this.prisma.provider.findUnique({ where: { id: providerId } });
    if (!provider) throw new NotFoundException(`Provider ${providerId} not found`);

    const VALID_SERVICES = ['AIRTIME', 'DATA', 'CABLE', 'ELECTRICITY', 'EDUCATION'];

    let created = 0;
    let updated = 0;
    const errors: Array<{ index: number; externalCode: string; error: string }> = [];

    for (let i = 0; i < products.length; i++) {
      const p = products[i];

      try {
        const serviceType = p.serviceType.toUpperCase();
        if (!VALID_SERVICES.includes(serviceType)) {
          throw new Error(`Invalid serviceType '${p.serviceType}'`);
        }

        if (!p.externalCode?.trim()) {
          throw new Error('externalCode is required');
        }

        if (typeof p.priceKobo !== 'number' || p.priceKobo < 0) {
          throw new Error('priceKobo must be a non-negative number');
        }

        // Validate discoId if provided
        if (p.discoId) {
          const disco = await this.prisma.electricityDisco.findUnique({
            where: { id: p.discoId },
          });
          if (!disco) throw new Error(`DISCO ${p.discoId} not found`);
        }

        const existing = await this.prisma.product.findFirst({
          where: { providerId, externalCode: p.externalCode },
        });

        const productData = {
          providerId,
          serviceType: serviceType as import('@prisma/client').ServiceType,
          network: p.network ?? null,
          name: p.name,
          dataPlanCategory: p.dataPlanCategory
            ? (p.dataPlanCategory.toUpperCase() as import('@prisma/client').DataPlanCategory)
            : null,
          dataSize: p.dataSize ?? null,
          dataSizeBytes: p.dataSizeBytes != null ? BigInt(p.dataSizeBytes) : null,
          discoId: p.discoId ?? null,
          meterType: p.meterType ?? null,
          externalCode: p.externalCode,
          priceKobo: BigInt(p.priceKobo),
          validity: p.validity ?? null,
          metadata: (p.metadata ?? undefined) as import('@prisma/client').Prisma.InputJsonValue | undefined,
        };

        if (existing) {
          await this.prisma.product.update({
            where: { id: existing.id },
            data: productData,
          });
          updated++;
        } else {
          await this.prisma.product.create({
            data: { ...productData, isActive: true },
          });
          created++;
        }
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Unknown error';
        errors.push({ index: i, externalCode: p.externalCode ?? '?', error: message });
      }
    }

    return {
      providerId,
      total: products.length,
      created,
      updated,
      failed: errors.length,
      errors,
    };
  }

  // ── Funding fee report (ZenVTU revenue vs tax collected) ──────────────────

  async getFundingFeeReport(opts: { from?: string; to?: string } = {}) {
    const parseDate = (value?: string): Date | undefined => {
      if (!value) return undefined;
      const date = new Date(value);
      return Number.isNaN(date.getTime()) ? undefined : date;
    };
    const from = parseDate(opts.from);
    const to = parseDate(opts.to);
    const where: import('@prisma/client').Prisma.PlatformLedgerEntryWhereInput =
      from || to
        ? {
            createdAt: {
              ...(from ? { gte: from } : {}),
              ...(to ? { lte: to } : {}),
            },
          }
        : {};

    const [grouped, recent] = await Promise.all([
      this.prisma.platformLedgerEntry.groupBy({
        by: ['category', 'reason'],
        where,
        _sum: { amountKobo: true },
        _count: { _all: true },
      }),
      this.prisma.platformLedgerEntry.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        take: 50,
      }),
    ]);

    let revenueKobo = 0;
    let taxKobo = 0;
    const breakdown = grouped.map((row) => {
      const amountKobo = Number(row._sum.amountKobo ?? 0);
      if (row.category === 'TAX') taxKobo += amountKobo;
      else revenueKobo += amountKobo;
      return {
        category: row.category,
        reason: row.reason,
        amountKobo,
        count: row._count._all,
      };
    });

    return {
      from: from?.toISOString() ?? null,
      to: to?.toISOString() ?? null,
      revenueKobo,
      taxKobo,
      totalFeeKobo: revenueKobo + taxKobo,
      breakdown,
      recent: recent.map((entry) => ({
        id: entry.id,
        category: entry.category,
        reason: entry.reason,
        amountKobo: Number(entry.amountKobo),
        provider: entry.provider,
        userId: entry.userId,
        reference: entry.reference,
        createdAt: entry.createdAt.toISOString(),
      })),
    };
  }
}
