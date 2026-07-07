import { SetMetadata } from '@nestjs/common';

export const ROLES_KEY = 'roles';

/**
 * Restrict a route to specific roles.
 * Usage: @RequireRole('super_admin', 'finance')
 */
export const RequireRole = (...roles: string[]) => SetMetadata(ROLES_KEY, roles);
