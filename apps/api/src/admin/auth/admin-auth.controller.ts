// apps/api/src/admin/auth/admin-auth.controller.ts
import {
  Controller,
  Post,
  Get,
  Body,
  Res,
  Req,
  HttpCode,
  HttpStatus,
  UnauthorizedException,
} from '@nestjs/common';
import type { Response, Request } from 'express';
import { PortalScope } from '@prisma/client';
import { Throttle } from '@nestjs/throttler';
import { AuthService } from '../../auth/auth.service.js';
import { AdminLoginDto } from './dto/admin-login.dto.js';
import { Public } from '../../authorization/decorators/public.decorator.js';
import { RequirePortal } from '../../authorization/decorators/portal.decorator.js';
import { CurrentUser } from '../../authorization/decorators/current-user.decorator.js';
import type { AuthContext } from '../../authorization/auth-context.interface.js';

const ADMIN_COOKIE_NAME = 'adminRefreshToken';
const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

export interface AuthenticatedStaffRequest extends Request {
  user: AuthContext;
}

@Controller('admin/auth')
export class AdminAuthController {
  constructor(private readonly authService: AuthService) {}

  @Public()
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  @HttpCode(HttpStatus.OK)
  @Post('login')
  async login(
    @Body() dto: AdminLoginDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.authService.staffLogin(dto, {
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
    });

    res.cookie(ADMIN_COOKIE_NAME, result.refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: SEVEN_DAYS_MS,
    });

    return { accessToken: result.accessToken, user: result.user };
  }

  @Public()
  @HttpCode(HttpStatus.OK)
  @Post('refresh')
  async refresh(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const refreshToken = req.cookies?.[ADMIN_COOKIE_NAME];
    if (!refreshToken) {
      throw new UnauthorizedException('No admin refresh token provided');
    }

    const tokens = await this.authService.refreshTokensFromCookie(
      refreshToken,
      PortalScope.ADMIN_PORTAL,
      { ipAddress: req.ip, userAgent: req.headers['user-agent'] },
    );

    res.cookie(ADMIN_COOKIE_NAME, tokens.refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: SEVEN_DAYS_MS,
    });

    return { accessToken: tokens.accessToken };
  }

  @Public()
  @HttpCode(HttpStatus.OK)
  @Post('logout')
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const refreshToken = req.cookies?.[ADMIN_COOKIE_NAME];
    if (refreshToken) {
      await this.authService.logoutByRefreshToken(refreshToken);
    }

    res.clearCookie(ADMIN_COOKIE_NAME, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
    });

    return { success: true, message: 'Admin signed out successfully' };
  }

  @Get('me')
  @RequirePortal(PortalScope.ADMIN_PORTAL)
  async getMe(@CurrentUser() user: AuthContext) {
    return this.authService.getMeFromAuthContext(user.userId, PortalScope.ADMIN_PORTAL);
  }
}