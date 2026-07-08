export declare const ROLES_KEY = "roles";
/**
 * Restrict a route to specific roles.
 * Usage: @RequireRole('super_admin', 'finance')
 */
export declare const RequireRole: (...roles: string[]) => import("@nestjs/common").CustomDecorator<string>;
//# sourceMappingURL=roles.decorator.d.ts.map