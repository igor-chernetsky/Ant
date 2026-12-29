import { Module } from '@nestjs/common';
import { PassportModule } from '@nestjs/passport';
import { JwtStrategy } from './jwt.strategy';
import { RolesGuard } from './roles.guard';
import { ImpersonationService } from './impersonation.service';
import { ImpersonationController } from './impersonation.controller';

@Module({
  imports: [PassportModule.register({ defaultStrategy: 'jwt' })],
  controllers: [ImpersonationController],
  providers: [JwtStrategy, RolesGuard, ImpersonationService],
  exports: [PassportModule, RolesGuard],
})
export class AuthModule {}