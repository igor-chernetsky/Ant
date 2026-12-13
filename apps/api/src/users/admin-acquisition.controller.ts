import { Controller, Get, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { UsersService } from './users.service';

/** Aggregated "how did you hear about us" data for the admin settings chart. */
@Controller('v1/admin/acquisition-stats')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('admin')
export class AdminAcquisitionController {
  constructor(private readonly usersService: UsersService) {}

  @Get()
  stats() {
    return this.usersService.acquisitionStats();
  }
}
