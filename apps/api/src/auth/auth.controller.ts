import { Controller, Post, Body, Res, Req, UnauthorizedException, Get } from '@nestjs/common';
import type { Response, Request } from 'express';
import { RegisterDto } from './dto/register.dto.js';
import { LoginDto } from './dto/login.dto.js';
import { AuthService } from './auth.service.js';
import { Throttle } from '@nestjs/throttler';

const REFRESH_COOKIE_NAME = 'refreshToken';
const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

@Controller('auth')
export class AuthController {
    constructor(private authService: AuthService){}

    @Throttle({ default: { limit: 3, ttl: 60000 } }) // Max 3 registrations per minute
    @Post('register')
    async register(
        @Body() registerDto: RegisterDto,
        @Res({ passthrough: true }) res: Response,    
    ) {
        const tokens = await this.authService.register(registerDto);

        // 1. Set long-lived Refresh Token in secure HttpOnly cookie
        res.cookie(REFRESH_COOKIE_NAME, tokens.refreshToken, {
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            sameSite: 'lax',
            path: '/',
            maxAge: SEVEN_DAYS_MS,
        });

        // 2. Return ONLY the short-lived Access Token in the response body
        return { accessToken: tokens.accessToken };
    }


    @Throttle({ default: { limit: 5, ttl: 60000 } }) // Max 5 attempts per minute
    @Post('login')
    async login(
        @Body() loginDto: LoginDto,
        @Res({ passthrough: true }) res: Response,
    ){
        const tokens = await this.authService.login(loginDto);

        res.cookie(REFRESH_COOKIE_NAME, tokens.refreshToken, {
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            sameSite: 'lax',
            path: '/',
            maxAge: SEVEN_DAYS_MS,
        }); 

        return { accessToken: tokens.accessToken };

    }

    @Post('refresh')
    async refresh(
        @Req() req: Request,
        @Res({ passthrough: true }) res: Response,
    ){
        const refreshToken = req.cookies?.[REFRESH_COOKIE_NAME];
        if (!refreshToken) {
            throw new UnauthorizedException('No refresh token provided');
        }

        // Call service to rotate token pair
        const tokens = await this.authService.refreshTokensFromCookie(refreshToken);

        // Re-set updated cookie (Token Rotation)
        res.cookie(REFRESH_COOKIE_NAME, tokens.refreshToken, {
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            sameSite: 'lax',
            path: '/',
            maxAge: SEVEN_DAYS_MS,
        });
        return { accessToken: tokens.accessToken };
    }

    @Post('logout')
    async logout(
        @Req() req: Request,
        @Res({ passthrough: true }) res: Response,
    ) {

        const refreshToken = req.cookies?.[REFRESH_COOKIE_NAME];

        if (refreshToken) {
            await this.authService.logoutByRefreshToken(refreshToken);
        }

        res.clearCookie(REFRESH_COOKIE_NAME, {
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            sameSite: 'lax',
            path: '/',
        });
        
        return { message: 'Logged out successfully' };
    }

    @Get('me')
    async getMe(@Req() req: Request) {
        const authHeader = req.headers.authorization;
        if (!authHeader || !authHeader.startsWith('Bearer ')) {
        throw new UnauthorizedException('No access token provided');
        }
        const token = authHeader.split(' ')[1];
        return this.authService.getMeFromToken(token);
    }

}
