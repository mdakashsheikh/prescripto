import {
  applyDecorators,
  CanActivate,
  createParamDecorator,
  ExecutionContext,
  Injectable,
  SetMetadata,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { SessionService, type Role, type Session } from './session.service.js';

const ROLES = 'roles';
type AuthedRequest = Request & { session: Session };

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly sessions: SessionService,
  ) {}

  async canActivate(context: ExecutionContext) {
    const roles = this.reflector.getAllAndOverride<Role[]>(ROLES, [
      context.getHandler(),
      context.getClass(),
    ]);
    const request = context.switchToHttp().getRequest<AuthedRequest>();
    const session = await this.sessions.read(request, roles);
    if (!session) throw new UnauthorizedException('Please log in again');
    request.session = session;
    return true;
  }
}

/** Lets in only a logged-in account that has one of the given roles. */
export const Auth = (...roles: Role[]) =>
  applyDecorators(SetMetadata(ROLES, roles), UseGuards(AuthGuard));

export const CurrentSession = createParamDecorator(
  (_: unknown, context: ExecutionContext) =>
    context.switchToHttp().getRequest<AuthedRequest>().session,
);

/** Id of the logged-in patient or doctor. */
export const CurrentId = createParamDecorator(
  (_: unknown, context: ExecutionContext) =>
    context.switchToHttp().getRequest<AuthedRequest>().session.id,
);
