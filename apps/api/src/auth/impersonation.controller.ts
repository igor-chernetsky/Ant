import {
  BadRequestException,
  Body,
  Controller,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { Request } from 'express';
import { JwtPayload } from './jwt-payload';
import { JwtAuthGuard } from './jwt-auth.guard';
import { Roles } from './roles.decorator';
import { RolesGuard } from './roles.guard';
import { ImpersonationService } from './impersonation.service';

interface StartImpersonationBody {
  userId?: string;
  reason?: string;
}

@Controller('v1/admin/impersonation')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('admin')
export class ImpersonationController {
  constructor(private readonly impersonation: ImpersonationService) {}

  @Post('start')
  async start(
    @Req() req: Request & { user: JwtPayload },
    @Body() body: StartImpersonationBody,
  ) {
    const adminSub = req.user?.sub;
    if (!adminSub) {
      throw new BadRequestException('Missing user identity');
    }
    if (!body?.userId || typeof body.userId !== 'string') {
      throw new BadRequestException('userId is required');
    }
    return this.impersonation.start(adminSub, body.userId, body.reason);
  }
}
