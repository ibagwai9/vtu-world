/**
 * @vtu/shared-types
 *
 * DTOs and types shared between frontend (web) and backend (api).
 * These are the contracts that both sides must agree on.
 * Any change here affects both frontend and backend — review carefully.
 */

// ── API Response Envelope ─────────────────────────────────────────────────────

export interface ApiResponse<T> {
  data: T | null;
  error: ApiError | null;
  meta?: PaginationMeta;
}

export interface ApiError {
  code: string;
  message: string;
  details?: unknown;
}

export interface PaginationMeta {
  total?: number;
  nextCursor?: string;
  hasMore?: boolean;
}

// ── Common Types ──────────────────────────────────────────────────────────────

export type KycTier = 'TIER0' | 'TIER1' | 'TIER2';

/** DB / backend uses uppercase; purchase-form hooks use lowercase aliases */
export type ServiceType = 'AIRTIME' | 'DATA' | 'CABLE' | 'ELECTRICITY' | 'EDUCATION';
export type ServiceTypeLower = 'airtime' | 'data' | 'cable' | 'electricity' | 'education';

export type TransactionStatus =
  | 'INITIATED'
  | 'WALLET_DEBITED'
  | 'PROVIDER_PENDING'
  | 'PROVIDER_SUCCESS'
  | 'COMPLETED'
  | 'PROVIDER_FAILED'
  | 'REFUNDED'
  | 'TIMEOUT'
  | 'RECONCILING';

export type LedgerDirection = 'CREDIT' | 'DEBIT';

export type AuthType = 'BEARER' | 'TOKEN' | 'HEADER' | 'QUERY';

/** Registered adapter keys — must exactly match ProviderRouterService.adapters keys */
export type AdapterKey = 'vtpass' | 'baxi' | 'adex_dataplug' | 'mysubwallet';

/**
 * Data plan sub-categories — matches the Prisma DataPlanCategory enum.
 * SME: wholesale/reseller rates
 * GIFTING: personal gifting bundles
 * CORPORATE_GIFTING: corporate/bulk gifting bundles
 */
export type DataPlanCategory = 'SME' | 'GIFTING' | 'CORPORATE_GIFTING';

export const DATA_PLAN_CATEGORY_LABELS: Record<DataPlanCategory, string> = {
  SME: 'SME',
  GIFTING: 'Gifting',
  CORPORATE_GIFTING: 'Corporate Gifting',
};

/**
 * Electricity DISCO — now a DB row, not a hardcoded enum.
 * Admins create/edit these via POST/PATCH /admin/discos.
 *
 * externalCode is stored on the Product, not here, because different
 * providers use different numeric IDs for the same real-world DISCO.
 */
export interface DiscoDto {
  id: string;
  code: string;       // short key: 'IKEDC', 'EKEDC', 'PHED' — unique
  name: string;       // display: 'Ikeja Electric (IKEDC)'
  state: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CreateDiscoDto {
  code: string;
  name: string;
  state?: string | null;
}

export interface UpdateDiscoDto {
  name?: string;
  state?: string | null;
  isActive?: boolean;
}

/**
 * All action types a provider can expose.
 * Each corresponds to one stored API endpoint (ProviderAction row in DB).
 */
export type ProviderActionType =
  // Service vending
  | 'data_purchase'
  | 'airtime_purchase'
  | 'cable_subscribe'
  | 'bill_payment'
  | 'exam_pin'
  | 'data_card'
  | 'recharge_card'
  | 'bulksms_send'
  // Validation / verification
  | 'verify_iuc'
  | 'verify_meter'
  // Plan / catalog fetching
  | 'get_data_plans'
  | 'get_cable_plans'
  | 'get_bill_packages'
  | 'get_exam_types'
  // Account
  | 'check_balance'
  // Webhook
  | 'webhook_callback';

export const ALL_ACTION_TYPES: ProviderActionType[] = [
  'data_purchase',
  'airtime_purchase',
  'cable_subscribe',
  'bill_payment',
  'exam_pin',
  'data_card',
  'recharge_card',
  'bulksms_send',
  'verify_iuc',
  'verify_meter',
  'get_data_plans',
  'get_cable_plans',
  'get_bill_packages',
  'get_exam_types',
  'check_balance',
  'webhook_callback',
];

/** Human-readable labels for each action type (used in the admin UI) */
export const ACTION_TYPE_LABELS: Record<ProviderActionType, string> = {
  data_purchase: 'Data Vending',
  airtime_purchase: 'Airtime Vending',
  cable_subscribe: 'Cable Subscription',
  bill_payment: 'Bill Vending (Electricity)',
  exam_pin: 'Exam Pin Vending',
  data_card: 'Data Card',
  recharge_card: 'Recharge Card',
  bulksms_send: 'Bulk SMS',
  verify_iuc: 'Verify IUC (Smart Card)',
  verify_meter: 'Verify Meter Number',
  get_data_plans: 'Get Data Plans',
  get_cable_plans: 'Get Cable Plans',
  get_bill_packages: 'Get Bill Packages',
  get_exam_types: 'Get Exam Types',
  check_balance: 'Check Provider Balance',
  webhook_callback: 'Webhook Callback URL',
};

// ── Auth DTOs ─────────────────────────────────────────────────────────────────

export interface RegisterDto {
  phone: string;
  password: string;
  referralCode?: string;
}

export interface LoginDto {
  phone?: string;
  email?: string;
  password: string;
  deviceId: string;
  deviceName?: string;
}

export interface OtpRequestDto {
  phone?: string;
  email?: string;
  purpose: 'register' | 'login' | 'reset_password';
}

export interface OtpVerifyDto {
  phone?: string;
  email?: string;
  code: string;
  purpose: 'register' | 'login' | 'reset_password';
}

export interface AuthTokensResponse {
  accessToken: string;
  expiresIn: number;
  user: UserProfile;
}

/** OTP verification returns tokens for register/login, or a message + resetToken for password reset. */
export type OtpVerifyResponse =
  | AuthTokensResponse
  | { message: string; resetToken?: string };

export interface ResetPasswordDto {
  phone?: string;
  email?: string;
  resetToken: string;
  password: string;
}

export interface ResetPasswordResponse {
  message: string;
}

export interface VerifyPinResetResponse {
  pinResetToken: string;
}

export interface ResetPinRequest {
  pinResetToken: string;
  pin: string;
}

export interface ResetPinResponse {
  message: string;
}

export interface SetPinDto {
  pin: string; // 4 digits
}

export interface ChangePinDto {
  currentPin: string;
  newPin: string;
}

// ── User DTOs ─────────────────────────────────────────────────────────────────

export interface UserProfile {
  id: string;
  phone: string;
  email: string | null;
  pendingEmail?: string | null;
  firstName?: string | null;
  lastName?: string | null;
  kycTier: KycTier;
  isActive: boolean;
  createdAt: string;
  roles?: string[];
  hasPin?: boolean;
}

export interface UpdateProfileDto {
  email?: string;
  firstName?: string;
  lastName?: string;
}

// ── Wallet DTOs ───────────────────────────────────────────────────────────────

export interface WalletBalance {
  id: string;
  balanceKobo: number;
  currency: string;
  updatedAt: string;
}

export interface LedgerEntryDto {
  id: string;
  amountKobo: number;
  direction: LedgerDirection;
  reason: string;
  /** null for fee lines deducted from a bank transfer (not a wallet balance). */
  balanceAfterKobo: number | null;
  transactionId: string | null;
  /** Set on funding fee lines: REVENUE (service fee) or TAX (transfer tax). */
  feeCategory?: 'REVENUE' | 'TAX';
  createdAt: string;
}

export interface FundWalletInitiateDto {
  amountKobo: number;
}

export interface FundingFeeRule {
  /** Total fee in kobo below the threshold (all revenue). */
  flatKobo: number;
  /** Total fee in kobo at or above the threshold. */
  highKobo: number;
  /** Tax part in kobo inside the high fee (collected, not revenue). */
  taxPartKobo: number;
  /** Principal in kobo at or above which the high fee applies. */
  taxThresholdKobo: number;
}

export interface FundWalletInitiateResponse {
  paymentUrl: string;
  reference: string;
  /** Principal amount that will be credited to the wallet. */
  amountKobo: number;
  feeKobo: number;
  serviceFeeKobo: number;
  transferTaxKobo: number;
  /** Amount charged at checkout (principal + fee). */
  totalToPayKobo: number;
}

export interface VirtualAccountBank {
  bankCode: string;
  bankName: string;
  accountNumber: string;
  accountName: string;
}

export interface VirtualAccountDto {
  id: string;
  provider: string;
  accountReference: string;
  accountName: string;
  customerEmail: string | null;
  customerName: string | null;
  accounts: VirtualAccountBank[];
  status: string;
  createdAt: string;
}

// ── Purchase DTOs ─────────────────────────────────────────────────────────────

export interface ValidateRecipientDto {
  serviceType: ServiceTypeLower;
  identifier: string;
  network?: string;
}

export interface ValidateRecipientResponse {
  valid: boolean;
  meta?: {
    name?: string;
    address?: string;
    [key: string]: unknown;
  };
}

export interface PurchaseDto {
  serviceType: ServiceTypeLower;
  recipient: string;
  amountKobo: number;
  network?: string;
  planId?: string;
  pin: string;
}

export interface PurchaseResponse {
  transactionId: string;
  status: TransactionStatus;
  message: string;
}

// ── Transaction DTOs ──────────────────────────────────────────────────────────

export interface TransactionSummary {
  id: string;
  serviceType: ServiceType;
  amountKobo: number;
  status: TransactionStatus;
  recipient: string;
  network: string | null;
  createdAt: string;
  /** Set for bulk data orders so history can group the batch. */
  batchId?: string | null;
  planId?: string | null;
  productName?: string | null;
}

/** Pending data order used by the bulk upload duplicate check. */
export interface PendingDataTransaction {
  id: string;
  recipient: string;
  network: string | null;
  planId: string | null;
  productName: string | null;
  status: TransactionStatus;
  batchId: string | null;
  createdAt: string;
}

export interface TransactionDetail extends TransactionSummary {
  providerReference: string | null;
  product: ProductSummary | null;
  events: TransactionEventDto[];
  receiptUrl: string | null;
}

export interface TransactionEventDto {
  id: string;
  fromStatus: TransactionStatus | null;
  toStatus: TransactionStatus;
  createdAt: string;
}

// ── Products & Plans ──────────────────────────────────────────────────────────

export interface ProductSummary {
  id: string;
  name: string;
  priceKobo: number;
  validity: string | null;
  serviceType: ServiceType;
  network: string | null;
  dataPlanCategory?: DataPlanCategory | null;
}

export interface Plan {
  id: string;
  name: string;
  description?: string;
  priceKobo: number;
  validity?: string;
}

// ── Notifications ─────────────────────────────────────────────────────────────

export interface NotificationDto {
  id: string;
  title: string;
  body: string;
  type: 'info' | 'success' | 'warning' | 'error';
  read: boolean;
  createdAt: string;
}

// ── Referrals ─────────────────────────────────────────────────────────────────

export interface ReferralDto {
  id: string;
  referredUserPhone: string;
  status: 'pending' | 'qualified' | 'rewarded' | 'rejected';
  rewardKobo: number;
  createdAt: string;
}

export interface ReferralCodeResponse {
  code: string;
  totalReferrals: number;
  totalEarnedKobo: number;
}

// ── Theme ─────────────────────────────────────────────────────────────────────

export interface ThemeTokens {
  '--color-primary': string;
  '--color-secondary': string;
  '--color-accent': string;
  '--color-bg': string;
  '--color-surface': string;
  '--color-text': string;
  '--radius-button': string;
  '--radius-card': string;
  [key: string]: string;
}

export interface ActiveThemeResponse {
  themeVersionId: string;
  tokens: ThemeTokens;
}

// ── Admin: Provider DTOs ──────────────────────────────────────────────────────

export interface AdminUserDto extends UserProfile {
  isSuspended: boolean;
  lastLoginAt: string | null;
}

export interface SuspendUserDto {
  reason: string;
}

/**
 * One configured API endpoint action for a provider.
 * Stored as a ProviderAction row in DB.
 */
export interface ProviderActionDto {
  id: string;
  providerId: string;
  actionType: ProviderActionType;
  method: 'GET' | 'POST';
  /** Relative path on the provider's baseUrl. e.g. /data/ */
  pathTemplate: string;
  /** JSON body template with {{placeholder}} variables */
  requestBodyTemplate: Record<string, unknown> | null;
  /** Dot-path to success flag in response. e.g. 'status' */
  responseSuccessPath: string | null;
  /** Expected value at that path. e.g. 'success' */
  responseSuccessValue: string | null;
  /** Dot-path to provider transaction reference */
  responseReferencePath: string | null;
  /** Dot-path to human message */
  responseMessagePath: string | null;
  createdAt: string;
}

export interface UpsertProviderActionDto {
  actionType: ProviderActionType;
  method: 'GET' | 'POST';
  pathTemplate: string;
  requestBodyTemplate?: Record<string, unknown> | null;
  responseSuccessPath?: string | null;
  responseSuccessValue?: string | null;
  responseReferencePath?: string | null;
  responseMessagePath?: string | null;
}

export interface ProviderDto {
  id: string;
  name: string;
  adapterKey: AdapterKey;
  baseUrl: string;
  authType: AuthType;
  authHeaderName: string | null;
  isActive: boolean;
  sandboxMode: boolean;
  createdAt: string;
  updatedAt: string;
  actions: ProviderActionDto[];
}

export interface CreateProviderDto {
  name: string;
  adapterKey: AdapterKey;
  baseUrl: string;
  authType?: AuthType;
  authHeaderName?: string;
  /** Written-only — never returned in GET responses */
  apiKey?: string;
  sandboxMode?: boolean;
}

export interface UpdateProviderDto {
  name?: string;
  baseUrl?: string;
  authType?: AuthType;
  authHeaderName?: string;
  apiKey?: string;
  isActive?: boolean;
  sandboxMode?: boolean;
}

export interface ProviderRef {
  id: string;
  name: string;
  adapterKey: AdapterKey;
  isActive: boolean;
}

export interface ServiceConfigDto {
  id: string;
  serviceType: ServiceType;
  network: string | null;
  isActive: boolean;
  activeProvider: ProviderRef | null;
  updatedAt: string;
}

export interface SetServiceConfigDto {
  serviceType: ServiceType;
  network?: string | null;
  providerId: string | null;
}

export interface AuditLogDto {
  id: string;
  userId: string | null;
  action: string;
  metadata: unknown;
  createdAt: string;
}

// ── Admin: Product / Plan catalog DTOs ───────────────────────────────────────

/**
 * A product/plan row as returned from the admin API.
 * Covers both data plans (with category) and electricity products (with disco FK).
 */
export interface ProductDto {
  id: string;
  providerId: string;
  serviceType: ServiceType;
  network: string | null;
  name: string;
  /** Only set for DATA service type */
  dataPlanCategory: DataPlanCategory | null;
  /** Human-readable data size label: '500MB', '1GB', '2GB' */
  dataSize: string | null;
  /** Machine-comparable data size in bytes */
  dataSizeBytes: number | null;
  /** FK to ElectricityDisco — only set for ELECTRICITY service type */
  discoId: string | null;
  /** Populated when discoId is set */
  disco: DiscoDto | null;
  /** 'prepaid' | 'postpaid' — only for electricity */
  meterType: string | null;
  /** Provider's own plan code / disco numeric ID */
  externalCode: string;
  priceKobo: number;
  validity: string | null;
  isActive: boolean;
  metadata: unknown;
  createdAt: string;
  updatedAt: string;
}

export interface CreateProductDto {
  providerId: string;
  serviceType: ServiceType;
  network?: string | null;
  name: string;
  dataPlanCategory?: DataPlanCategory | null;
  dataSize?: string | null;
  dataSizeBytes?: number | null;
  /** ID of the ElectricityDisco row — required when serviceType is ELECTRICITY */
  discoId?: string | null;
  meterType?: string | null;
  externalCode: string;
  priceKobo: number;
  validity?: string | null;
  metadata?: Record<string, unknown> | null;
}

export interface UpdateProductDto {
  name?: string;
  dataPlanCategory?: DataPlanCategory | null;
  dataSize?: string | null;
  dataSizeBytes?: number | null;
  discoId?: string | null;
  meterType?: string | null;
  externalCode?: string;
  priceKobo?: number;
  validity?: string | null;
  isActive?: boolean;
  metadata?: Record<string, unknown> | null;
}

// ── Admin: paginated + dashboard DTOs ─────────────────────────────────────────

export interface PaginatedDto<T> {
  items: T[];
  nextCursor: string | null;
}

export interface AdminOverviewDto {
  users: {
    total: number;
    active: number;
    suspended: number;
    newLast7Days: number;
  };
  transactions: {
    total: number;
    completed: number;
    failed: number;
    volumeKobo: number;
    todayCount: number;
    todayVolumeKobo: number;
  };
  wallets: {
    totalBalanceKobo: number;
  };
  fundingFees: {
    revenueKobo: number;
    taxKobo: number;
    totalKobo: number;
  };
  providers: {
    total: number;
    active: number;
  };
  recentTransactions: TransactionSummary[];
}

export interface AdminRoleDto {
  id: string;
  name: string;
  description: string | null;
  permissions: string[];
  userCount: number;
  createdAt: string;
}

export interface AdminThemeVersionDto {
  id: string;
  isDraft: boolean;
  activatedAt: string | null;
  createdAt: string;
  tokens: Record<string, string>;
}

export interface AdminThemeDto {
  id: string;
  name: string;
  description: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  versions: AdminThemeVersionDto[];
}

export interface FundingFeeReportDto {
  from: string | null;
  to: string | null;
  revenueKobo: number;
  taxKobo: number;
  totalFeeKobo: number;
  breakdown: Array<{
    category: string;
    reason: string;
    amountKobo: number;
    count: number;
  }>;
  recent: Array<{
    id: string;
    category: string;
    reason: string;
    amountKobo: number;
    provider: string;
    userId: string | null;
    reference: string;
    createdAt: string;
  }>;
}

export interface SystemConfigDto {
  environment: string;
  appUrl: string | null;
  maintenanceMode: boolean;
  fundingFee: {
    flatKobo: number;
    highKobo: number;
    taxPartKobo: number;
    taxThresholdKobo: number;
  };
  otp: { expiresInMinutes: number; maxAttempts: number };
  pin: { maxAttempts: number; lockoutMinutes: number };
  rateLimit: {
    authMax: number;
    authTtlSec: number;
    globalMax: number;
    globalTtlSec: number;
  };
  smsProvider: string | null;
  reconciliationCron: string | null;
}

// ── Utility ───────────────────────────────────────────────────────────────────

export function formatNaira(amountKobo: number): string {
  const naira = amountKobo / 100;
  return new Intl.NumberFormat('en-NG', {
    style: 'currency',
    currency: 'NGN',
    minimumFractionDigits: 2,
  }).format(naira);
}
