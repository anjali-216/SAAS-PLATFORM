import { Injectable, ExecutionContext, UnauthorizedException, CanActivate, SetMetadata } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Reflector } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';

export const IS_PUBLIC_KEY = 'isPublic';
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private jwtService: JwtService,
    private reflector: Reflector,
    private configService: ConfigService,
  ) {}

  canActivate(context: ExecutionContext): boolean {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const request = context.switchToHttp().getRequest();
    const token = (request.headers.authorization?.split(' ') ?? [])[1];
    if (!token) throw new UnauthorizedException('No token provided');
    try {
      request.user = this.jwtService.verify(token, { secret: this.configService.get('jwt.secret') });
      return true;
    } catch {
      throw new UnauthorizedException('Invalid token');
    }
  }
}
