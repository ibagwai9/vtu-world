import {
  Controller, Get, Post, Patch, Delete, Put,
  Param, Query, Body,
  UseGuards, UseInterceptors, HttpCode, HttpStatus,
  ParseUUIDPipe,
} from '@nestjs/common';
import {
  ApiTags, ApiBearerAuth, ApiOperation,
  ApiParam, ApiQuery, ApiBody, ApiProperty,
  ApiOkResponse, ApiCreatedResponse, ApiBadRequestResponse,
  ApiNotFoundResponse, ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import {
  IsString, IsOptional, IsBoolean, IsIn, MinLength,
  IsNotEmpty, IsObject, IsArray, ValidateNested, IsNumber, Min,
} from 'class-validator';
import { Type } from 'class-transformer';
import { AdminService, PROVIDER_ACTION_TYPES } from './admin.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { RequireRole } from '../../common/decorators/roles.decorator';
import { AuditLogInterceptor, AuditAction } from '../../common/interceptors/audit-log.interceptor';

// ── DTOs ──────────────────────────────────────────────────────────────────────

class CreateProviderDto {
  @ApiProperty({ example: 'VTpass', minLength: 2 })
  @IsString() @IsNotEmpty() @MinLength(2) name!: string;

  @ApiProperty({ enum: ['vtpass', 'baxi', 'adex_dataplug', 'mysubwallet'], example: 'vtpass' })
  @IsString() @IsNotEmpty()
  @IsIn(['vtpass', 'baxi', 'adex_dataplug', 'mysubwallet'])
  adapterKey!: string;

  @ApiProperty({ example: 'https://sandbox.vtpass.com/api' })
  @IsString() @IsNotEmpty() baseUrl!: string;

  @ApiProperty({ enum: ['BEARER', 'TOKEN', 'HEADER', 'QUERY'], required: false })
  @IsOptional() @IsString()
  @IsIn(['BEARER', 'TOKEN', 'HEADER', 'QUERY'])
  authType?: string;

  @ApiProperty({ example: 'Authorization', required: false })
  @IsOptional() @IsString() authHeaderName?: string;

  @ApiProperty({ description: 'Raw API key — encrypted at rest', required: false })
  @IsOptional() @IsString() apiKey?: string;

  @ApiProperty({ default: false, required: false })
  @IsOptional() @IsBoolean() sandboxMode?: boolean;
}

class UpdateProviderDto {
  @ApiProperty({ minLength: 2, required: false })
  @IsOptional() @IsString() @MinLength(2) name?: string;

  @ApiProperty({ required: false })
  @IsOptional() @IsString() baseUrl?: string;

  @ApiProperty({ enum: ['BEARER', 'TOKEN', 'HEADER', 'QUERY'], required: false })
  @IsOptional() @IsString()
  @IsIn(['BEARER', 'TOKEN', 'HEADER', 'QUERY'])
  authType?: string;

  @ApiProperty({ required: false })
  @IsOptional() @IsString() authHeaderName?: string;

  @ApiProperty({ required: false })
  @IsOptional() @IsString() apiKey?: string;

  @ApiProperty({ required: false })
  @IsOptional() @IsBoolean() isActive?: boolean;

  @ApiProperty({ required: false })
  @IsOptional() @IsBoolean() sandboxMode?: boolean;
}

class ProviderActionDto {
  @ApiProperty({ enum: [...PROVIDER_ACTION_TYPES], example: 'data_purchase' })
  @IsString() @IsNotEmpty()
  @IsIn([...PROVIDER_ACTION_TYPES])
  actionType!: string;

  @ApiProperty({ enum: ['GET', 'POST'], example: 'POST' })
  @IsString() @IsIn(['GET', 'POST']) method!: 'GET' | 'POST';

  @ApiProperty({ example: '/data/', description: 'Relative path on the provider baseUrl' })
  @IsString() @IsNotEmpty() pathTemplate!: string;

  @ApiProperty({ required: false, description: 'JSON template with {{placeholder}} vars' })
  @IsOptional() @IsObject() requestBodyTemplate?: Record<string, unknown> | null;

  @ApiProperty({ required: false, example: 'status' })
  @IsOptional() @IsString() responseSuccessPath?: string | null;

  @ApiProperty({ required: false, example: 'success' })
  @IsOptional() @IsString() responseSuccessValue?: string | null;

  @ApiProperty({ required: false, example: 'request-id' })
  @IsOptional() @IsString() responseReferencePath?: string | null;

  @ApiProperty({ required: false, example: 'message' })
  @IsOptional() @IsString() responseMessagePath?: string | null;
}

class SetServiceConfigDto {
  @ApiProperty({ enum: ['AIRTIME', 'DATA', 'CABLE', 'ELECTRICITY', 'EDUCATION'], example: 'DATA' })
  @IsString() @IsNotEmpty()
  @IsIn(['AIRTIME', 'DATA', 'CABLE', 'ELECTRICITY', 'EDUCATION'])
  serviceType!: string;

  @ApiProperty({ required: false, example: 'mtn', nullable: true })
  @IsOptional() @IsString() network?: string | null;

  @ApiProperty({ required: false, description: 'null = clear routing for this service+network', nullable: true })
  @IsOptional() @IsString() providerId?: string | null;
}

class CreateDiscoDto {
  @ApiProperty({ example: 'IKEDC' })
  @IsString() @IsNotEmpty() code!: string;

  @ApiProperty({ example: 'Ikeja Electric (IKEDC)' })
  @IsString() @IsNotEmpty() name!: string;

  @ApiProperty({ example: 'Lagos', required: false, nullable: true })
  @IsOptional() @IsString() state?: string | null;
}

class UpdateDiscoDto {
  @ApiProperty({ required: false })
  @IsOptional() @IsString() name?: string;

  @ApiProperty({ required: false, nullable: true })
  @IsOptional() @IsString() state?: string | null;

  @ApiProperty({ required: false })
  @IsOptional() @IsBoolean() isActive?: boolean;
}

class CreateProductDto {
  @ApiProperty({ description: 'UUID of the provider row' })
  @IsString() @IsNotEmpty() providerId!: string;

  @ApiProperty({ enum: ['AIRTIME', 'DATA', 'CABLE', 'ELECTRICITY', 'EDUCATION'] })
  @IsString() @IsNotEmpty()
  @IsIn(['AIRTIME', 'DATA', 'CABLE', 'ELECTRICITY', 'EDUCATION'])
  serviceType!: string;

  @ApiProperty({ required: false, example: 'mtn', nullable: true })
  @IsOptional() @IsString() network?: string | null;

  @ApiProperty({ example: 'MTN 1GB SME — 30 days' })
  @IsString() @IsNotEmpty() name!: string;

  @ApiProperty({ enum: ['SME', 'GIFTING', 'CORPORATE_GIFTING'], required: false, nullable: true })
  @IsOptional() @IsString()
  @IsIn(['SME', 'GIFTING', 'CORPORATE_GIFTING'])
  dataPlanCategory?: string | null;

  @ApiProperty({ example: '1GB', required: false, nullable: true })
  @IsOptional() @IsString() dataSize?: string | null;

  @ApiProperty({ example: 1073741824, required: false, nullable: true })
  @IsOptional() dataSizeBytes?: number | null;

  @ApiProperty({ description: 'ID of ElectricityDisco row — required for ELECTRICITY', required: false, nullable: true })
  @IsOptional() @IsString() discoId?: string | null;

  @ApiProperty({ enum: ['prepaid', 'postpaid'], required: false, nullable: true })
  @IsOptional() @IsString()
  @IsIn(['prepaid', 'postpaid'])
  meterType?: string | null;

  @ApiProperty({ example: '1', description: "Provider's own plan/disco ID" })
  @IsString() @IsNotEmpty() externalCode!: string;

  @ApiProperty({ example: 30000, description: 'Price in kobo (integer)' })
  @IsNotEmpty() priceKobo!: number;

  @ApiProperty({ example: '30 days', required: false, nullable: true })
  @IsOptional() @IsString() validity?: string | null;

  @ApiProperty({ required: false, nullable: true })
  @IsOptional() @IsObject() metadata?: Record<string, unknown> | null;
}

class UpdateProductDto {
  @ApiProperty({ required: false })
  @IsOptional() @IsString() name?: string;

  @ApiProperty({ enum: ['SME', 'GIFTING', 'CORPORATE_GIFTING'], required: false, nullable: true })
  @IsOptional() @IsString()
  @IsIn(['SME', 'GIFTING', 'CORPORATE_GIFTING'])
  dataPlanCategory?: string | null;

  @ApiProperty({ required: false, nullable: true })
  @IsOptional() @IsString() dataSize?: string | null;

  @ApiProperty({ required: false, nullable: true })
  @IsOptional() dataSizeBytes?: number | null;

  @ApiProperty({ required: false, nullable: true })
  @IsOptional() @IsString() discoId?: string | null;

  @ApiProperty({ enum: ['prepaid', 'postpaid'], required: false, nullable: true })
  @IsOptional() @IsString()
  @IsIn(['prepaid', 'postpaid'])
  meterType?: string | null;

  @ApiProperty({ required: false })
  @IsOptional() @IsString() externalCode?: string;

  @ApiProperty({ required: false })
  @IsOptional() priceKobo?: number;

  @ApiProperty({ required: false, nullable: true })
  @IsOptional() @IsString() validity?: string | null;

  @ApiProperty({ required: false })
  @IsOptional() @IsBoolean() isActive?: boolean;

  @ApiProperty({ required: false, nullable: true })
  @IsOptional() @IsObject() metadata?: Record<string, unknown> | null;
}

/** Single product entry for bulk import */
class BulkImportProductItemDto {
  @ApiProperty({ enum: ['AIRTIME', 'DATA', 'CABLE', 'ELECTRICITY', 'EDUCATION'] })
  @IsString() @IsNotEmpty()
  @IsIn(['AIRTIME', 'DATA', 'CABLE', 'ELECTRICITY', 'EDUCATION'])
  serviceType!: string;

  @ApiProperty({ required: false, nullable: true })
  @IsOptional() @IsString() network?: string | null;

  @ApiProperty({ example: 'MTN 1GB SME — 30 days' })
  @IsString() @IsNotEmpty() name!: string;

  @ApiProperty({ enum: ['SME', 'GIFTING', 'CORPORATE_GIFTING'], required: false, nullable: true })
  @IsOptional() @IsString()
  @IsIn(['SME', 'GIFTING', 'CORPORATE_GIFTING'])
  dataPlanCategory?: string | null;

  @ApiProperty({ required: false, nullable: true })
  @IsOptional() @IsString() dataSize?: string | null;

  @ApiProperty({ required: false, nullable: true })
  @IsOptional() dataSizeBytes?: number | null;

  @ApiProperty({ required: false, nullable: true })
  @IsOptional() @IsString() discoId?: string | null;

  @ApiProperty({ enum: ['prepaid', 'postpaid'], required: false, nullable: true })
  @IsOptional() @IsString()
  @IsIn(['prepaid', 'postpaid'])
  meterType?: string | null;

  @ApiProperty({ example: '42', description: "Provider's own plan/disco ID" })
  @IsString() @IsNotEmpty() externalCode!: string;

  @ApiProperty({ example: 30000, description: 'Price in kobo (integer)' })
  @IsNumber() @Min(0) priceKobo!: number;

  @ApiProperty({ required: false, nullable: true })
  @IsOptional() @IsString() validity?: string | null;

  @ApiProperty({ required: false, nullable: true })
  @IsOptional() @IsObject() metadata?: Record<string, unknown> | null;
}

class BulkImportProductsDto {
  @ApiProperty({ type: [BulkImportProductItemDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => BulkImportProductItemDto)
  products!: BulkImportProductItemDto[];
}

// ── Controller ────────────────────────────────────────────────────────────────

@ApiTags('admin')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@RequireRole('super_admin', 'support')
@UseInterceptors(AuditLogInterceptor)
@Controller('admin')
export class AdminController {
  constructor(private readonly admin: AdminService) {}

  // ── Users ──────────────────────────────────────────────────────────────────

  @Get('users')
  @ApiOperation({ summary: 'List users (cursor-paginated)' })
  @ApiQuery({ name: 'cursor', required: false })
  @ApiQuery({ name: 'limit', required: false, example: 20 })
  @ApiQuery({ name: 'search', required: false, description: 'Filter by phone number' })
  listUsers(
    @Query('cursor') cursor?: string,
    @Query('limit') limit = 20,
    @Query('search') search?: string,
  ) {
    return this.admin.listUsers({ cursor, limit: Number(limit), search });
  }

  @Patch('users/:id/status')
  @HttpCode(HttpStatus.OK)
  @AuditAction('admin.user.status_change')
  @ApiOperation({ summary: 'Suspend or activate a user account' })
  @ApiParam({ name: 'id', description: 'User UUID' })
  @ApiBody({
    schema: {
      properties: {
        action: { type: 'string', enum: ['suspend', 'activate'] },
        reason: { type: 'string', required: [] },
      },
      required: ['action'],
    },
  })
  updateUserStatus(
    @Param('id') id: string,
    @Body() body: { action: 'suspend' | 'activate'; reason?: string },
  ) {
    return this.admin.updateUserStatus(id, body.action, body.reason);
  }

  // ── Providers ──────────────────────────────────────────────────────────────

  @Get('providers')
  @ApiOperation({ summary: 'List all providers with their configured endpoint actions' })
  listProviders() {
    return this.admin.listProviders();
  }

  @Get('providers/:id')
  @ApiOperation({ summary: 'Get a single provider with all actions' })
  getProvider(@Param('id', ParseUUIDPipe) id: string) {
    return this.admin.getProvider(id);
  }

  @Post('providers')
  @HttpCode(HttpStatus.CREATED)
  @AuditAction('admin.provider.create')
  @ApiOperation({ summary: 'Create a new provider' })
  createProvider(@Body() body: CreateProviderDto) {
    return this.admin.createProvider(body);
  }

  @Patch('providers/:id')
  @HttpCode(HttpStatus.OK)
  @AuditAction('admin.provider.update')
  @ApiOperation({ summary: 'Update provider credentials, status, or sandbox mode' })
  updateProvider(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: UpdateProviderDto,
  ) {
    return this.admin.updateProvider(id, body);
  }

  @Delete('providers/:id')
  @HttpCode(HttpStatus.OK)
  @AuditAction('admin.provider.delete')
  @ApiOperation({ summary: 'Delete a provider (blocked if it has transactions)' })
  deleteProvider(@Param('id', ParseUUIDPipe) id: string) {
    return this.admin.deleteProvider(id);
  }

  // ── Provider Actions (per-provider endpoint registry) ──────────────────────

  @Get('providers/:id/actions')
  @ApiOperation({ summary: 'List all configured API endpoints for this provider' })
  listProviderActions(@Param('id', ParseUUIDPipe) id: string) {
    return this.admin.listProviderActions(id);
  }

  @Put('providers/:id/actions')
  @HttpCode(HttpStatus.OK)
  @AuditAction('admin.provider.action.upsert')
  @ApiOperation({
    summary: 'Create or update one API endpoint action for a provider',
    description:
      'Upserts by (providerId, actionType). Use this to configure data_purchase, ' +
      'airtime_purchase, cable_subscribe, bill_payment, exam_pin, verify_iuc, ' +
      'verify_meter, get_data_plans, check_balance, webhook_callback, etc.',
  })
  upsertProviderAction(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: ProviderActionDto,
  ) {
    return this.admin.upsertProviderAction(id, body);
  }

  @Delete('providers/:id/actions/:actionId')
  @HttpCode(HttpStatus.OK)
  @AuditAction('admin.provider.action.delete')
  @ApiOperation({ summary: 'Remove a configured endpoint action from a provider' })
  @ApiParam({ name: 'id', description: 'Provider UUID' })
  @ApiParam({ name: 'actionId', description: 'ProviderAction UUID' })
  @ApiOkResponse({ description: '{ success: true }' })
  @ApiNotFoundResponse({ description: 'Provider or action not found' })
  deleteProviderAction(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('actionId', ParseUUIDPipe) actionId: string,
  ) {
    return this.admin.deleteProviderAction(id, actionId);
  }

  // ── Provider Balance & Health ───────────────────────────────────────────────

  @Get('providers/:id/balance')
  @ApiOperation({
    summary: "Check provider wallet balance",
    description: "Calls the provider's balance API and returns balanceKobo + display string. Admin-only.",
  })
  @ApiParam({ name: 'id', description: 'Provider UUID' })
  @ApiOkResponse({
    description: 'Provider balance retrieved',
    schema: {
      example: {
        providerId: 'uuid',
        providerName: 'AdexDataPlug',
        adapterKey: 'adex_dataplug',
        balanceKobo: 500000,
        balanceDisplay: '₦5,000.00',
        retrievedAt: '2026-07-08T12:00:00.000Z',
      },
    },
  })
  @ApiNotFoundResponse({ description: 'Provider not found' })
  @ApiUnauthorizedResponse({ description: 'Admin auth required' })
  checkProviderBalance(@Param('id', ParseUUIDPipe) id: string) {
    return this.admin.checkProviderBalance(id);
  }

  @Post('providers/:id/test')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Test provider API connectivity',
    description: 'Pings the provider API and returns reachable status + latency. Does not throw on failure.',
  })
  @ApiParam({ name: 'id', description: 'Provider UUID' })
  @ApiOkResponse({
    description: 'Test result (reachable may be false)',
    schema: {
      example: {
        providerId: 'uuid',
        providerName: 'VTpass',
        adapterKey: 'vtpass',
        reachable: true,
        latencyMs: 142,
      },
    },
  })
  @ApiNotFoundResponse({ description: 'Provider not found' })
  testProviderConnection(@Param('id', ParseUUIDPipe) id: string) {
    return this.admin.testProviderConnection(id);
  }

  @Post('providers/:id/products/import')
  @HttpCode(HttpStatus.OK)
  @AuditAction('admin.provider.products.bulk_import')
  @ApiOperation({
    summary: 'Bulk-import products for a provider',
    description:
      'Upserts products by (providerId, externalCode). ' +
      'Existing products are updated; new ones are inserted. ' +
      'Returns counts: { created, updated, failed, errors }.',
  })
  @ApiParam({ name: 'id', description: 'Provider UUID' })
  @ApiBody({ type: BulkImportProductsDto })
  @ApiOkResponse({
    description: 'Import results',
    schema: {
      example: { providerId: 'uuid', total: 10, created: 8, updated: 2, failed: 0, errors: [] },
    },
  })
  @ApiBadRequestResponse({ description: 'Validation errors in products array' })
  @ApiNotFoundResponse({ description: 'Provider not found' })
  bulkImportProducts(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: BulkImportProductsDto,
  ) {
    return this.admin.bulkImportProducts(id, body.products);
  }

  // ── Service Routing ────────────────────────────────────────────────────────

  @Get('service-configs')
  @ApiOperation({ summary: 'List service → provider routing (which provider handles each service+network)' })
  listServiceConfigs() {
    return this.admin.listServiceConfigs();
  }

  @Put('service-configs')
  @HttpCode(HttpStatus.OK)
  @AuditAction('admin.service_config.set')
  @ApiOperation({
    summary: 'Assign a provider to a service+network combo',
    description: 'e.g. { serviceType: "DATA", network: "mtn", providerId: "<adex_id>" } routes MTN data purchases to AdexDataPlug.',
  })
  setServiceConfig(@Body() body: SetServiceConfigDto) {
    return this.admin.setServiceConfig(body.serviceType, body.network, body.providerId ?? null);
  }

  // ── Electricity DISCOs ──────────────────────────────────────────────────────

  @Get('discos')
  @ApiOperation({
    summary: 'List electricity DISCOs',
    description: 'Returns all DISCOs. Pass ?includeInactive=true to include deactivated ones.',
  })
  listDiscos(@Query('includeInactive') includeInactive?: string) {
    return this.admin.listDiscos(includeInactive === 'true');
  }

  @Post('discos')
  @HttpCode(HttpStatus.CREATED)
  @AuditAction('admin.disco.create')
  @ApiOperation({
    summary: 'Create a new electricity DISCO',
    description: 'code must be unique (e.g. IKEDC, EKEDC, PHED). No migration needed — just add a row.',
  })
  createDisco(@Body() body: CreateDiscoDto) {
    return this.admin.createDisco(body);
  }

  @Patch('discos/:id')
  @HttpCode(HttpStatus.OK)
  @AuditAction('admin.disco.update')
  @ApiOperation({ summary: 'Update a DISCO name, state, or active status' })
  updateDisco(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: UpdateDiscoDto,
  ) {
    return this.admin.updateDisco(id, body);
  }

  @Delete('discos/:id')
  @HttpCode(HttpStatus.OK)
  @AuditAction('admin.disco.delete')
  @ApiOperation({ summary: 'Delete a DISCO (blocked if products reference it)' })
  deleteDisco(@Param('id', ParseUUIDPipe) id: string) {
    return this.admin.deleteDisco(id);
  }

  // ── Product / Plan Catalog ──────────────────────────────────────────────────

  @Get('products')
  @ApiOperation({
    summary: 'List products/plans with optional filters',
    description: 'Filter by providerId, serviceType, network, dataPlanCategory (SME/GIFTING/CORPORATE_GIFTING), discoId, isActive.',
  })
  listProducts(
    @Query('providerId') providerId?: string,
    @Query('serviceType') serviceType?: string,
    @Query('network') network?: string,
    @Query('dataPlanCategory') dataPlanCategory?: string,
    @Query('discoId') discoId?: string,
    @Query('isActive') isActive?: string,
    @Query('cursor') cursor?: string,
    @Query('limit') limit = 50,
  ) {
    return this.admin.listProducts({
      providerId,
      serviceType,
      network,
      dataPlanCategory,
      discoId,
      isActive: isActive !== undefined ? isActive === 'true' : undefined,
      cursor,
      limit: Number(limit),
    });
  }

  @Post('products')
  @HttpCode(HttpStatus.CREATED)
  @AuditAction('admin.product.create')
  @ApiOperation({
    summary: 'Create a product/plan',
    description: 'For data plans: include dataPlanCategory (SME/GIFTING/CORPORATE_GIFTING), dataSize (500MB/1GB), network. For electricity: include discoId (ElectricityDisco row ID) and meterType (prepaid/postpaid).',
  })
  createProduct(@Body() body: CreateProductDto) {
    return this.admin.createProduct(body);
  }

  @Patch('products/:id')
  @HttpCode(HttpStatus.OK)
  @AuditAction('admin.product.update')
  @ApiOperation({ summary: 'Update a product/plan (price, size, status, etc.)' })
  updateProduct(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: UpdateProductDto,
  ) {
    return this.admin.updateProduct(id, body);
  }

  @Delete('products/:id')
  @HttpCode(HttpStatus.OK)
  @AuditAction('admin.product.delete')
  @ApiOperation({ summary: 'Delete a product (blocked if it has transactions)' })
  deleteProduct(@Param('id', ParseUUIDPipe) id: string) {
    return this.admin.deleteProduct(id);
  }

  // ── Transactions ────────────────────────────────────────────────────────────

  @Get('transactions')
  @ApiOperation({ summary: 'List all transactions (admin view, cursor-paginated)' })
  @ApiQuery({ name: 'cursor', required: false })
  @ApiQuery({ name: 'limit', required: false, example: 20 })
  @ApiQuery({ name: 'userId', required: false })
  @ApiQuery({ name: 'status', required: false, description: 'e.g. COMPLETED, PROVIDER_FAILED' })
  @ApiQuery({ name: 'serviceType', required: false, description: 'e.g. DATA, AIRTIME' })
  @ApiQuery({ name: 'search', required: false, description: 'Filter by recipient, ID, or provider reference' })
  @ApiQuery({ name: 'from', required: false, description: 'ISO date string' })
  @ApiQuery({ name: 'to', required: false, description: 'ISO date string' })
  listTransactions(
    @Query('cursor') cursor?: string,
    @Query('limit') limit = 20,
    @Query('userId') userId?: string,
    @Query('status') status?: string,
    @Query('serviceType') serviceType?: string,
    @Query('search') search?: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    return this.admin.listTransactions({
      cursor, limit: Number(limit), userId, status, serviceType, search, from, to,
    });
  }

  // ── Overview dashboard ──────────────────────────────────────────────────────

  @Get('overview')
  @ApiOperation({ summary: 'Admin dashboard overview — users, transactions, wallets, fees' })
  getOverview() {
    return this.admin.getOverview();
  }

  // ── Roles & permissions ─────────────────────────────────────────────────────

  @Get('roles')
  @ApiOperation({ summary: 'List roles with their permissions and assigned user counts' })
  listRoles() {
    return this.admin.listRoles();
  }

  // ── Themes ──────────────────────────────────────────────────────────────────

  @Get('themes')
  @ApiOperation({ summary: 'List configured themes and their versions' })
  listThemes() {
    return this.admin.listThemes();
  }

  // ── System Config (read-only) ───────────────────────────────────────────────

  @Get('system-config')
  @ApiOperation({ summary: 'Read current non-secret platform configuration' })
  getSystemConfig() {
    return this.admin.getSystemConfig();
  }

  // ── Funding Fee Report ──────────────────────────────────────────────────────

  @Get('reports/funding-fees')
  @ApiOperation({
    summary: 'Wallet funding fee totals: ZenVTU revenue and tax collected (platform ledger)',
  })
  @ApiQuery({ name: 'from', required: false, description: 'ISO date string' })
  @ApiQuery({ name: 'to', required: false, description: 'ISO date string' })
  getFundingFeeReport(@Query('from') from?: string, @Query('to') to?: string) {
    return this.admin.getFundingFeeReport({ from, to });
  }

  // ── Audit Logs ──────────────────────────────────────────────────────────────

  @Get('audit-logs')
  @ApiOperation({ summary: 'List audit log entries (cursor-paginated)' })
  @ApiQuery({ name: 'cursor', required: false })
  @ApiQuery({ name: 'limit', required: false, example: 20 })
  @ApiQuery({ name: 'action', required: false, description: 'Filter by action substring, e.g. admin.provider' })
  listAuditLogs(
    @Query('cursor') cursor?: string,
    @Query('limit') limit = 20,
    @Query('action') action?: string,
  ) {
    return this.admin.listAuditLogs({ cursor, limit: Number(limit), action });
  }
}
