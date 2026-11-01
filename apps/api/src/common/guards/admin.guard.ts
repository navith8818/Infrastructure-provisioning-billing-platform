import {
  Injectable,
  CanActivate,
  ExecutionContext,
  UnauthorizedException,
  ForbiddenException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';

const STAFF_ROLES = [
  'ADMIN',
  'OPERATIONAL_STAFF',
  'SUPPORT_AGENT',
  'BILLING_STAFF',
];

@Injectable()
export class AdminGuard implements CanActivate {
    constructor(
    private jwtService: JwtService,
    private configService: ConfigService,
  ) {}

    async canActivate(context: ExecutionContext): Promise<boolean> {
        const request = context.switchToHttp().getRequest();
        const authHeader = request.headers.authorization;

        if (!authHeader || !authHeader.startsWith('Bearer ')) {
        throw new UnauthorizedException('No authorization token provided');
        }

        const token = authHeader.split(' ')[1];

        try {
            const payload = await this.jwtService.verifyAsync(token, {
                secret: this.configService.get<string>('JWT_ACCESS_SECRET'),
            });

            if (!STAFF_ROLES.includes(payload.role)) {
                throw new ForbiddenException('Staff authorization required');
            }

            request.user = payload;
            return true;

        } catch (err) {

            if (err instanceof ForbiddenException) throw err;
            throw new UnauthorizedException('Invalid or expired access token');

        }

    }

}