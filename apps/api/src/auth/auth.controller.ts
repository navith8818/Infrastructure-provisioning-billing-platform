// apps/api/src/auth/auth.controller.ts
import {
  Controller,
  Post,
  Body,
  Res,
  Req,
  UnauthorizedException,
  Get,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import type { Response, Request } from 'express';
import { PortalScope } from '@prisma/client';
import { Throttle } from '@nestjs/throttler';
import { AuthService } from './auth.service.js';
import { RegisterDto } from './dto/register.dto.js';
import { LoginDto } from './dto/login.dto.js';
import { SendOtpDto } from './dto/send-otp.dto.js';
import { VerifyOtpDto } from './dto/verify-otp.dto.js';
import { GoogleAuthDto } from './dto/google-auth.dto.js';
import { ResetPasswordDto } from './dto/reset-password.dto.js';
import { Public } from '../authorization/decorators/public.decorator.js';
import { CurrentUser } from '../authorization/decorators/current-user.decorator.js';
import type { AuthContext } from '../authorization/auth-context.interface.js';

const CUSTOMER_COOKIE = 'refreshToken';
const ADMIN_COOKIE = 'adminRefreshToken';
const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

const cookieOptions = () => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax' as const,
  path: '/',
  maxAge: SEVEN_DAYS_MS,
});

const clearCookieOptions = () => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax' as const,
  path: '/',
});

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Public()
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  @Post('register/send-otp')
  async sendRegisterOtp(@Body() dto: SendOtpDto) {
    return this.authService.sendRegistrationOtp(dto);
  }

  @Public()
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @Post('register/verify-otp')
  async verifyRegisterOtp(@Body() dto: VerifyOtpDto) {
    return this.authService.verifyRegistrationOtp(dto);
  }

  @Public()
  @Post('register')
  async register(
    @Body() registerDto: RegisterDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const tokens = await this.authService.register(registerDto);
    res.cookie(CUSTOMER_COOKIE, tokens.refreshToken, cookieOptions());
    return { accessToken: tokens.accessToken };
  }

  @Public()
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  @HttpCode(HttpStatus.OK)
  @Post('login')
  async login(
    @Body() loginDto: LoginDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const tokens = await this.authService.login(loginDto, {
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
    });
    res.cookie(CUSTOMER_COOKIE, tokens.refreshToken, cookieOptions());
    return { accessToken: tokens.accessToken };
  }

  @Public()
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  @HttpCode(HttpStatus.OK)
  @Post('staff/login')
  async staffLogin(
    @Body() dto: LoginDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.authService.staffLogin(dto, {
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
    });
    res.cookie(ADMIN_COOKIE, result.refreshToken, cookieOptions());
    return {
      accessToken: result.accessToken,
      user: result.user,
    };
  }

  @Public()
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @HttpCode(HttpStatus.OK)
  @Post('google')
  async googleLogin(
    @Body() dto: GoogleAuthDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const tokens = await this.authService.googleLogin(dto);
    res.cookie(CUSTOMER_COOKIE, tokens.refreshToken, cookieOptions());
    return { accessToken: tokens.accessToken };
  }

  @Public()
  @HttpCode(HttpStatus.OK)
  @Post('refresh')
  async refresh(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const isAdminScope =
      req.headers['x-portal-scope'] === PortalScope.ADMIN_PORTAL ||
      req.query?.portal === 'admin';
    const cookieName = isAdminScope ? ADMIN_COOKIE : CUSTOMER_COOKIE;
    const expectedScope = isAdminScope
      ? PortalScope.ADMIN_PORTAL
      : PortalScope.CUSTOMER_PORTAL;
    const refreshToken = req.cookies?.[cookieName];

    if (!refreshToken) {
      throw new UnauthorizedException('No refresh token provided');
    }

    try {
      const tokens = await this.authService.refreshTokensFromCookie(
        refreshToken,
        expectedScope,
        {
          ipAddress: req.ip,
          userAgent: req.headers['user-agent'],
        },
      );

      res.cookie(cookieName, tokens.refreshToken, cookieOptions());
      return { accessToken: tokens.accessToken };
    } catch (err) {
      // Wipe stale/invalid HttpOnly cookie so the browser is never stuck
      res.clearCookie(cookieName, clearCookieOptions());
      throw err;
    }
  }

  @Public()
  @HttpCode(HttpStatus.OK)
  @Post('logout')
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const isAdminScope =
      req.headers['x-portal-scope'] === PortalScope.ADMIN_PORTAL ||
      req.query?.portal === 'admin';
    const cookieName = isAdminScope ? ADMIN_COOKIE : CUSTOMER_COOKIE;
    const refreshToken = req.cookies?.[cookieName];

    if (refreshToken) {
      await this.authService.logoutByRefreshToken(refreshToken);
    }

    res.clearCookie(cookieName, clearCookieOptions());
    return { success: true, message: 'Logged out successfully' };
  }

  // Protected by global JwtAuthGuard
  @Get('me')
  async getMe(@CurrentUser() user: AuthContext) {
    return this.authService.getMeFromAuthContext(user.userId, user.portalScope);
  }

  @Public()
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  @HttpCode(HttpStatus.OK)
  @Post('forgot-password/send-otp')
  async sendForgotPasswordOtp(@Body() dto: SendOtpDto) {
    return this.authService.sendPasswordResetOtp(dto);
  }

  @Public()
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @HttpCode(HttpStatus.OK)
  @Post('forgot-password/verify-otp')
  async verifyForgotPasswordOtp(@Body() dto: VerifyOtpDto) {
    return this.authService.verifyPasswordResetOtp(dto);
  }

  @Public()
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  @HttpCode(HttpStatus.OK)
  @Post('forgot-password/reset')
  async resetPassword(
    @Body() dto: ResetPasswordDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.authService.resetPassword(dto);
    res.clearCookie(CUSTOMER_COOKIE, clearCookieOptions());
    res.clearCookie(ADMIN_COOKIE, clearCookieOptions());
    return result;
  }
}
