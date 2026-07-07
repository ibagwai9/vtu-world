import { createParamDecorator, ExecutionContext } from '@nestjs/common';

interface JwtPayload {
  sub: string;
  phone: string;
  roles: string[];
  iat: number;
  exp: number;
}

/**
 * Extracts the authenticated user from the request.
 * Requires JwtAuthGuard to be active on the route.
 *
 * Usage: (@CurrentUser() user: JwtPayload)
 */
export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): JwtPayload => {
    const request = ctx.switchToHttp().getRequest<{ user: JwtPayload }>();
    return request.user;
  },
);
