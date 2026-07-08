/**
 * @vtu/shared-types
 *
 * DTOs and types shared between frontend (web) and backend (api).
 * These are the contracts that both sides must agree on.
 * Any change here affects both frontend and backend — review carefully.
 */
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
export type KycTier = 'TIER0' | 'TIER1' | 'TIER2';
export type ServiceType = 'airtime' | 'data' | 'cable' | 'electricity' | 'education';
export type TransactionStatus = 'INITIATED' | 'WALLET_DEBITED' | 'PROVIDER_PENDING' | 'PROVIDER_SUCCESS' | 'COMPLETED' | 'PROVIDER_FAILED' | 'REFUNDED' | 'TIMEOUT' | 'RECONCILING';
export type LedgerDirection = 'CREDIT' | 'DEBIT';
export interface RegisterDto {
    phone: string;
    password: string;
    referralCode?: string;
}
export interface LoginDto {
    phone: string;
    password: string;
    deviceId: string;
    deviceName?: string;
}
export interface OtpRequestDto {
    phone: string;
    purpose: 'register' | 'login' | 'reset_password';
}
export interface OtpVerifyDto {
    phone: string;
    code: string;
    purpose: 'register' | 'login' | 'reset_password';
}
export interface AuthTokensResponse {
    accessToken: string;
    expiresIn: number;
    user: UserProfile;
}
export interface SetPinDto {
    pin: string;
}
export interface ChangePinDto {
    currentPin: string;
    newPin: string;
}
export interface UserProfile {
    id: string;
    phone: string;
    email: string | null;
    kycTier: KycTier;
    isActive: boolean;
    createdAt: string;
}
export interface UpdateProfileDto {
    email?: string;
    firstName?: string;
    lastName?: string;
}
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
    balanceAfterKobo: number;
    transactionId: string | null;
    createdAt: string;
}
export interface FundWalletInitiateDto {
    amountKobo: number;
}
export interface FundWalletInitiateResponse {
    paymentUrl: string;
    reference: string;
    amountKobo: number;
}
export interface ValidateRecipientDto {
    serviceType: ServiceType;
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
    serviceType: ServiceType;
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
export interface TransactionSummary {
    id: string;
    serviceType: ServiceType;
    amountKobo: number;
    status: TransactionStatus;
    recipient: string;
    network: string | null;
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
export interface ProductSummary {
    id: string;
    name: string;
    priceKobo: number;
    validity: string | null;
    serviceType: ServiceType;
    network: string | null;
}
export interface Plan {
    id: string;
    name: string;
    description?: string;
    priceKobo: number;
    validity?: string;
}
export interface NotificationDto {
    id: string;
    title: string;
    body: string;
    type: 'info' | 'success' | 'warning' | 'error';
    read: boolean;
    createdAt: string;
}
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
export interface AdminUserDto extends UserProfile {
    isSuspended: boolean;
    lastLoginAt: string | null;
}
export interface SuspendUserDto {
    reason: string;
}
export interface ProviderDto {
    id: string;
    name: string;
    adapterKey: string;
    isActive: boolean;
    sandboxMode: boolean;
}
export interface AuditLogDto {
    id: string;
    userId: string | null;
    action: string;
    metadata: unknown;
    createdAt: string;
}
export declare function formatNaira(amountKobo: number): string;
//# sourceMappingURL=index.d.ts.map