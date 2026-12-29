import {
  ForbiddenException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';
import {
  IMPERSONATION_TOKEN_TTL_SECONDS,
  ImpersonationTokenPayload,
  signImpersonationToken,
  verifyImpersonationToken,
} from './impersonation-token';

export interface StartImpersonationResult {
  token: string;
  target: {
    id: string;
    displayName: string | null;
    email: string | null;
  };
  expiresInSeconds: number;
}

@Injectable()
export class ImpersonationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  private secret(): string | null {
    const value = this.config.get<string>('IMPERSONATION_SECRET')?.trim();
    return value || null;
  }

  async start(
    adminKeycloakSub: string,
    targetUserId: string,
    reason?: string,
  ): Promise<StartImpersonationResult> {
    const secret = this.secret();
    if (!secret) {
      throw new ServiceUnavailableException(
        'Admin impersonation is not configured',
      );
    }

    const admin = await this.prisma.user.findUnique({
      where: { keycloakSub: adminKeycloakSub },
    });
    if (!admin) {
      throw new ForbiddenException('Admin account not found');
    }

    const target = await this.prisma.user.findUnique({
      where: { id: targetUserId },
    });
    if (!target || target.deletedAt) {
      throw new NotFoundException('User not found');
    }
    if (target.keycloakRoles.includes('admin')) {
      throw new ForbiddenException('Cannot impersonate another admin');
    }

    const token = signImpersonationToken(secret, {
      sub: target.keycloakSub,
      roles: target.keycloakRoles,
      imp: { adminId: admin.id, targetId: target.id },
      exp: Math.floor(Date.now() / 1000) + IMPERSONATION_TOKEN_TTL_SECONDS,
    });

    await this.prisma.adminImpersonationLog.create({
      data: {
        adminUserId: admin.id,
        targetUserId: target.id,
        reason: reason?.trim() || null,
      },
    });

    return {
      token,
      target: {
        id: target.id,
        displayName: target.displayName,
        email: target.email,
      },
      expiresInSeconds: IMPERSONATION_TOKEN_TTL_SECONDS,
    };
  }

  verify(token: string): ImpersonationTokenPayload | null {
    const secret = this.secret();
    if (!secret) {
      return null;
    }
    return verifyImpersonationToken(secret, token);
  }
}
