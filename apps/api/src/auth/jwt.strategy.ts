import { ForbiddenException, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { passportJwtSecret } from 'jwks-rsa';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { Request } from 'express';
import { JwtPayload } from './jwt-payload';
import { ImpersonationService } from './impersonation.service';

export const IMPERSONATION_HEADER = 'x-ant-impersonation';

const READ_ONLY_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    config: ConfigService,
    private readonly impersonation: ImpersonationService,
  ) {
    const issuer = config.getOrThrow<string>('KEYCLOAK_ISSUER');
    const jwksUri = config.getOrThrow<string>('KEYCLOAK_JWKS_URI');

    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      issuer,
      algorithms: ['RS256'],
      secretOrKeyProvider: passportJwtSecret({
        cache: true,
        rateLimit: true,
        jwksRequestsPerMinute: 10,
        jwksUri,
      }),
      passReqToCallback: true,
    });
  }

  /**
   * Resolve the effective identity for this request.
   *
   * Without an impersonation header the Keycloak payload passes through as-is.
   * With one, the signed token replaces it with the target user's subject and
   * roles, so every downstream `findOrCreateFromJwt` / `hasRole` resolves the
   * impersonated account — while mutations are rejected (read-only view).
   */
  async validate(req: Request, payload: JwtPayload): Promise<JwtPayload> {
    const raw = req.headers[IMPERSONATION_HEADER];
    const token = Array.isArray(raw) ? raw[0] : raw;
    if (typeof token !== 'string' || !token.trim()) {
      return payload;
    }

    const resolved = this.impersonation.verify(token);
    if (!resolved) {
      throw new ForbiddenException('Invalid or expired impersonation session');
    }

    const method = (req.method ?? 'GET').toUpperCase();
    if (!READ_ONLY_METHODS.has(method)) {
      throw new ForbiddenException('Impersonation is read-only');
    }

    return {
      sub: resolved.sub,
      realm_access: { roles: resolved.roles },
      impersonation: {
        adminId: resolved.imp.adminId,
        targetId: resolved.imp.targetId,
      },
    };
  }
}
