import {
  Controller,
  Post,
  Get,
  Body,
  Res,
  Req,
  UseGuards,
  UnauthorizedException,
} from '@nestjs/common';
import type { Response, Request } from 'express';
import type { Role } from '@prisma/client';
import { AdminAuthService } from './admin-auth.service.js';
import { AdminLoginDto } from './dto/admin-login.dto.js';
import { AdminGuard } from '../../common/guards/admin.guard.js';
import { Throttle } from '@nestjs/throttler';

const ADMIN_COOKIE_NAME = 'adminRefreshToken';
const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

export interface AuthenticatedStaffRequest extends Request {
  user: {
    sub: string;
    email: string;
    role: Role;
    realm?: string;
  };
}

@Controller('admin/auth')
export class AdminAuthController{

    constructor(private adminAuthService: AdminAuthService) {}

    @Throttle({ default: { limit: 5, ttl: 60000 } }) // Max 5 login attempts per minute
    @Post('login')
    async login(
        @Body() dto: AdminLoginDto,
        @Res({ passthrough: true }) res: Response,
    ) {
        const result = await this.adminAuthService.login(dto);

        // Set isolated admin refresh token cookie
        res.cookie(ADMIN_COOKIE_NAME, result.refreshToken, {

        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        path: '/admin', // Restricted strictly to admin routes
        maxAge: SEVEN_DAYS_MS,

        });

        return {
            accessToken: result.accessToken,
            user: result.user,
        };
    }

    @Post('refresh')
    async refresh(
        @Req() req: Request,
        @Res({ passthrough: true }) res: Response,
    ) {
        const refreshToken = req.cookies?.[ADMIN_COOKIE_NAME];

        if (!refreshToken) {
            throw new UnauthorizedException('No admin refresh token provided');
        }
        const tokens = await this.adminAuthService.refreshTokensFromCookie(refreshToken);

        res.cookie(ADMIN_COOKIE_NAME, tokens.refreshToken, {
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            sameSite: 'lax',
            path: '/admin',
            maxAge: SEVEN_DAYS_MS,
        });
        return { accessToken: tokens.accessToken };
    }

    @Post('logout')
    async logout(
        @Req() req: Request,
        @Res({ passthrough: true }) res: Response,
    ) {
        const refreshToken = req.cookies?.[ADMIN_COOKIE_NAME];

        if (refreshToken) {
            await this.adminAuthService.logoutByRefreshToken(refreshToken);
        }

        res.clearCookie(ADMIN_COOKIE_NAME, {
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            sameSite: 'lax',
            path: '/admin',
        });

        return { success: true, message: 'Admin signed out successfully' };
    }
    

    @Get('me')
    @UseGuards(AdminGuard)
    async getMe(@Req() req: AuthenticatedStaffRequest) {
        return this.adminAuthService.getStaffProfile(req.user.sub);
    }

}