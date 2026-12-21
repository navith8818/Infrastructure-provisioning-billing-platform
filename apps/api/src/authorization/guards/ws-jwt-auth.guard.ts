// apps/api/src/authorization/guards/ws-jwt-auth.guard.ts
import {
  Injectable,
  CanActivate,
  ExecutionContext,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtAuthGuard } from './jwt-auth.guard.js';
import type { AuthContext } from '../auth-context.interface.js';

export interface SocketLike {
  id?: string;
  handshake?: {
    auth?: { token?: string };
    headers?: { authorization?: string };
  };
  data?: { user?: AuthContext };
  user?: AuthContext;
  disconnect?: (close?: boolean) => void;
}

@Injectable()
export class WsJwtAuthGuard implements CanActivate {
  constructor(private readonly jwtAuthGuard: JwtAuthGuard) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const client = context.switchToWs().getClient<SocketLike>();
    const authContext = await this.authenticateSocket(client);
    if (client.data) {
      client.data.user = authContext;
    } else {
      client.user = authContext;
    }
    return true;
  }

  /**
   * Call from handleConnection(client) in any Socket.IO Gateway for instant handshake auth.
   */
  async authenticateSocket(client: SocketLike): Promise<AuthContext> {
    const rawAuth =
      client.handshake?.auth?.token || client.handshake?.headers?.authorization;

    if (!rawAuth) {
      throw new UnauthorizedException('Missing WebSocket authorization token');
    }

    const token = rawAuth.startsWith('Bearer ') ? rawAuth.slice(7).trim() : rawAuth.trim();
    return this.jwtAuthGuard.verifyAccessToken(token);
  }
}