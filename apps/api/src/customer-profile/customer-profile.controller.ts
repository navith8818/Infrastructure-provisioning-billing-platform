// apps/api/src/customer-profile/customer-profile.controller.ts
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Res,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { Response } from 'express';
import { PortalScope, Role } from '@prisma/client';
import { RequirePortal } from '../authorization/decorators/portal.decorator.js';
import { Roles } from '../authorization/decorators/roles.decorator.js';
import { CurrentUser } from '../authorization/decorators/current-user.decorator.js';
import type { AuthContext } from '../authorization/auth-context.interface.js';
import { ChangePasswordDto } from '../auth/dto/change-password.dto.js';
import { CustomerProfileService } from './customer-profile.service.js';
import {
  ActivityQueryDto,
  UpdateCustomerBillingDto,
  UpdateCustomerProfileDto,
  UpdateNotificationPreferencesDto,
} from './dto/customer-profile.dto.js';

const CUSTOMER_REFRESH_COOKIE = 'refreshToken';

const clearRefreshCookieOptions = () => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax' as const,
  path: '/',
});

@Controller('customer/profile')
@RequirePortal(PortalScope.CUSTOMER_PORTAL)
@Roles(Role.CUSTOMER)
export class CustomerProfileController {
  constructor(
    private readonly customerProfileService: CustomerProfileService,
  ) {}

  @Get()
  async getProfile(@CurrentUser() actor: AuthContext) {
    return this.customerProfileService.getProfile(actor);
  }

  @Patch()
  async updateProfile(
    @CurrentUser() actor: AuthContext,
    @Body() dto: UpdateCustomerProfileDto,
  ) {
    return this.customerProfileService.updateProfile(actor, dto);
  }

  @Patch('billing')
  async updateBilling(
    @CurrentUser() actor: AuthContext,
    @Body() dto: UpdateCustomerBillingDto,
  ) {
    return this.customerProfileService.updateBilling(actor, dto);
  }

  @Patch('notifications')
  async updateNotificationPreferences(
    @CurrentUser() actor: AuthContext,
    @Body() dto: UpdateNotificationPreferencesDto,
  ) {
    return this.customerProfileService.updateNotificationPreferences(
      actor,
      dto,
    );
  }

  @Post('change-password')
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  @HttpCode(HttpStatus.OK)
  async changePassword(
    @CurrentUser() actor: AuthContext,
    @Body() dto: ChangePasswordDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.customerProfileService.changePassword(actor, dto);
    // Clear the now-revoked HttpOnly refresh cookie cleanly
    res.clearCookie(CUSTOMER_REFRESH_COOKIE, clearRefreshCookieOptions());
    return result;
  }

  @Get('activity')
  async getAccountActivity(
    @CurrentUser() actor: AuthContext,
    @Query() query: ActivityQueryDto,
  ) {
    return this.customerProfileService.getAccountActivity(actor, query);
  }

  @Delete('sessions/:sessionId')
  async revokeSession(
    @CurrentUser() actor: AuthContext,
    @Param('sessionId', ParseUUIDPipe) sessionId: string,
  ) {
    return this.customerProfileService.revokeSession(actor, sessionId);
  }
}