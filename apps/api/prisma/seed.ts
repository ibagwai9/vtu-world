import { PrismaClient, ServiceType, DataPlanCategory } from '@prisma/client';
import * as argon2 from 'argon2';
import axios from 'axios';

const prisma = new PrismaClient();

const PERMISSIONS: string[] = [
  'users.read',
  'users.write',
  'users.suspend',
  'providers.read',
  'providers.write',
  'providers.products.import',
  'transactions.read',
  'transactions.refund',
  'wallets.read',
  'wallets.adjust',
  'themes.read',
  'themes.write',
  'themes.activate',
  'roles.read',
  'roles.write',
  'audit_logs.read',
  'system_config.read',
  'system_config.write',
];

const ROLES: { name: string; description: string; permissions: string[] | 'all' }[] = [
  { name: 'super_admin', description: 'Full platform access', permissions: 'all' },
  {
    name: 'support',
    description: 'Customer support — read users and transactions',
    permissions: ['users.read', 'transactions.read', 'providers.read'],
  },
  {
    name: 'finance',
    description: 'Finance — wallets, ledger, refunds',
    permissions: ['transactions.read', 'transactions.refund', 'wallets.read', 'wallets.adjust', 'users.read'],
  },
  {
    name: 'content_editor',
    description: 'Theme and content management',
    permissions: ['themes.read', 'themes.write'],
  },
];

const NETWORK_BY_NAME: Record<string, string> = {
  MTN: 'mtn',
  AIRTEL: 'airtel',
  GLO: 'glo',
  '9MOBILE': '9mobile',
};

const NETWORK_ID_BY_KEY: Record<string, number> = {
  mtn: 1,
  airtel: 2,
  glo: 3,
  '9mobile': 4,
};

function parseDataSizeBytes(size?: string): bigint | null {
  if (!size) return null;
  const match = /([\d.]+)\s*(GB|MB|KB)/i.exec(size);
  if (!match) return null;
  const value = parseFloat(match[1]!);
  const unit = match[2]!.toUpperCase();
  const multiplier = unit === 'GB' ? 1024 ** 3 : unit === 'MB' ? 1024 ** 2 : 1024;
  return BigInt(Math.round(value * multiplier));
}

function toPlanCategory(planType: string): DataPlanCategory | null {
  const upper = planType.toUpperCase();
  if (upper.includes('CORPORATE') || upper.includes('COOPERATE')) return 'CORPORATE_GIFTING';
  if (upper.includes('GIFTING')) return 'GIFTING';
  if (upper.includes('SME')) return 'SME';
  return null;
}

async function seedRbac() {
  for (const key of PERMISSIONS) {
    await prisma.permission.upsert({
      where: { key },
      update: {},
      create: { key },
    });
  }

  for (const role of ROLES) {
    const created = await prisma.role.upsert({
      where: { name: role.name },
      update: { description: role.description },
      create: { name: role.name, description: role.description },
    });

    const keys = role.permissions === 'all' ? PERMISSIONS : role.permissions;
    for (const key of keys) {
      const permission = await prisma.permission.findUnique({ where: { key } });
      if (!permission) continue;
      await prisma.rolePermission.upsert({
        where: { roleId_permissionId: { roleId: created.id, permissionId: permission.id } },
        update: {},
        create: { roleId: created.id, permissionId: permission.id },
      });
    }
  }
  console.log(`RBAC: ${PERMISSIONS.length} permissions, ${ROLES.length} roles`);
}

async function seedAdmin() {
  const phone = process.env.ADMIN_PHONE ?? '08000000000';
  const password = process.env.ADMIN_PASSWORD ?? 'Admin@12345';
  const pin = process.env.ADMIN_PIN ?? '1234';

  const passwordHash = await argon2.hash(password);
  const pinHash = await argon2.hash(pin);

  const admin = await prisma.user.upsert({
    where: { phone },
    update: { passwordHash, pinHash, isActive: true, isSuspended: false },
    create: { phone, email: process.env.ADMIN_EMAIL ?? null, passwordHash, pinHash },
  });

  await prisma.wallet.upsert({
    where: { userId: admin.id },
    update: {},
    create: { userId: admin.id, balanceKobo: BigInt(0) },
  });

  const superAdmin = await prisma.role.findUniqueOrThrow({ where: { name: 'super_admin' } });
  await prisma.userRole.upsert({
    where: { userId_roleId: { userId: admin.id, roleId: superAdmin.id } },
    update: {},
    create: { userId: admin.id, roleId: superAdmin.id },
  });

  console.log(`Admin ready: phone=${phone} password=${password} pin=${pin} (change these in production)`);
  return admin;
}

async function seedProvider() {
  const baseUrl = process.env.MYSW_BASE_URL ?? 'https://api.mysubwallet.ng';
  const provider = await prisma.provider.upsert({
    where: { name: 'MySubWallet' },
    update: { adapterKey: 'mysubwallet', baseUrl, isActive: true, authType: 'BEARER', authHeaderName: 'Authorization' },
    create: {
      name: 'MySubWallet',
      adapterKey: 'mysubwallet',
      baseUrl,
      isActive: true,
      authType: 'BEARER',
      authHeaderName: 'Authorization',
    },
  });

  for (const serviceType of ['DATA', 'AIRTIME'] as ServiceType[]) {
    const existing = await prisma.serviceProviderConfig.findFirst({
      where: { serviceType, network: null },
    });
    if (existing) {
      await prisma.serviceProviderConfig.update({
        where: { id: existing.id },
        data: { activeProviderId: provider.id, isActive: true },
      });
    } else {
      await prisma.serviceProviderConfig.create({
        data: { serviceType, network: null, activeProviderId: provider.id, isActive: true },
      });
    }
  }

  console.log(`Provider ready: ${provider.name} (${provider.id}) — DATA and AIRTIME routed to MySubWallet`);
  return provider;
}

async function seedMySubWalletProducts(providerId: string) {
  const token = process.env.MYSW_API_TOKEN ?? '';
  if (!token || token.startsWith('REPLACE')) {
    console.log('Skipping data plan import: MYSW_API_TOKEN is not set');
    return;
  }

  const baseUrl = (process.env.MYSW_BASE_URL ?? 'https://api.mysubwallet.ng').replace(/\/$/, '');
  const markup = Number(process.env.DATA_MARKUP_PERCENT ?? '0');

  const res = await axios.get<{
    status: string;
    plan: Array<{
      network: string;
      network_type: string;
      name: string;
      plan_id: string;
      amount: string;
    }>;
  }>(`${baseUrl}/api/data-plan`, {
    headers: { Authorization: `Token ${token}` },
    timeout: 30_000,
  });

  const plans = res.data?.plan ?? [];
  if (plans.length === 0) {
    console.warn('MySubWallet returned 0 data plans — check MYSW_API_TOKEN');
    return;
  }

  let created = 0;
  let updated = 0;
  for (const p of plans) {
    const network = NETWORK_BY_NAME[p.network.toUpperCase()];
    if (!network) continue;

    const costKobo = Math.round(parseFloat(p.amount) * 100);
    const priceKobo = Math.round(costKobo * (1 + markup / 100));
    const category = toPlanCategory(p.network_type);
    const dataSize = /([\d.]+\s*(?:TB|GB|MB|KB))/i.exec(p.name)?.[1]?.replace(/\s+/g, '') ?? null;
    const validity = /(\d+\s*(?:Hours?|Days?|Weeks?|Months?))/i.exec(p.name)?.[1] ?? null;

    const data = {
      providerId,
      serviceType: 'DATA' as ServiceType,
      network,
      name: p.name,
      dataPlanCategory: category,
      dataSize,
      dataSizeBytes: parseDataSizeBytes(dataSize ?? undefined),
      externalCode: String(p.plan_id),
      priceKobo: BigInt(priceKobo),
      validity,
      isActive: true,
      metadata: {
        costKobo,
        planType: p.network_type,
        networkId: NETWORK_ID_BY_KEY[network],
      },
    };

    const existing = await prisma.product.findFirst({
      where: { providerId, serviceType: 'DATA', externalCode: String(p.plan_id) },
    });
    if (existing) {
      await prisma.product.update({ where: { id: existing.id }, data });
      updated++;
    } else {
      await prisma.product.create({ data });
      created++;
    }
  }

  console.log(`Data plans imported: ${created} created, ${updated} updated (markup ${markup}%)`);
}

async function main() {
  await seedRbac();
  await seedAdmin();
  const provider = await seedProvider();
  await seedMySubWalletProducts(provider.id);
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (err) => {
    console.error(err);
    await prisma.$disconnect();
    process.exit(1);
  });
