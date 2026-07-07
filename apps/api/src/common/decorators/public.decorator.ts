import { SetMetadata } from '@nestjs/common';

export const IS_PUBLIC_KEY = 'isPublic';

/**
 * Mark a route as publicly accessible (no JWT required).
 * Usage: @Public() on a controller or method.
 */
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);
