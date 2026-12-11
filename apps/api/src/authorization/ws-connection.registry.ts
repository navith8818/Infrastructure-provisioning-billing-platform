// apps/api/src/authorization/ws-connection.registry.ts
import { Injectable, Logger } from '@nestjs/common';

export interface DisconnectableSocket {
  id?: string;
  disconnect?: (close?: boolean) => void;
  close?: (code?: number, reason?: string) => void;
}

@Injectable()
export class WsConnectionRegistry {
  private readonly logger = new Logger(WsConnectionRegistry.name);
  private readonly socketsByUser = new Map<string, Set<DisconnectableSocket>>();

  register(userId: string, socket: DisconnectableSocket): void {
    let set = this.socketsByUser.get(userId);
    if (!set) {
      set = new Set();
      this.socketsByUser.set(userId, set);
    }
    set.add(socket);
  }

  unregister(userId: string, socket: DisconnectableSocket): void {
    const set = this.socketsByUser.get(userId);
    if (!set) return;
    set.delete(socket);
    if (set.size === 0) {
      this.socketsByUser.delete(userId);
    }
  }

  disconnectUser(userId: string, reason = 'Access revoked'): number {
    const set = this.socketsByUser.get(userId);
    if (!set || set.size === 0) return 0;

    let count = 0;
    for (const socket of set) {
      try {
        if (typeof socket.disconnect === 'function') {
          socket.disconnect(true);
        } else if (typeof socket.close === 'function') {
          socket.close(4001, reason);
        }
        count++;
      } catch {
        this.logger.warn(`Failed to force-close socket for user ${userId}`);
      }
    }
    this.socketsByUser.delete(userId);
    return count;
  }
}