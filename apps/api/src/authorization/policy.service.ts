// apps/api/src/authorization/policy.service.ts
import {
  Injectable,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { Role } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service.js';
import type { AuthContext } from './auth-context.interface.js';
import type {
  PolicyAction,
  PolicyResourceType,
} from './decorators/policy.decorator.js';

const DOMAIN_PERMISSION_MAP: Record<
  PolicyResourceType,
  Record<PolicyAction, string>
> = {
  Order: {
    read: 'orders.read',
    update: 'orders.manage',
    delete: 'orders.manage',
    manage: 'orders.manage',
  },
  Invoice: {
    read: 'invoices.read',
    update: 'invoices.manage',
    delete: 'invoices.manage',
    manage: 'invoices.manage',
  },
  PaymentTransaction: {
    read: 'payments.read',
    update: 'invoices.refund',
    delete: 'invoices.refund',
    manage: 'invoices.refund',
  },
  PaymentMethod: {
    read: 'payments.read',
    update: 'invoices.manage',
    delete: 'invoices.manage',
    manage: 'invoices.manage',
  },
  HostingService: {
    read: 'services.read',
    update: 'services.manage',
    delete: 'services.manage',
    manage: 'services.manage',
  },
  SupportTicket: {
    read: 'tickets.read',
    update: 'tickets.reply',
    delete: 'tickets.assign',
    manage: 'tickets.assign',
  },
  User: {
    read: 'customers.read',
    update: 'customers.update',
    delete: 'staff.manage',
    manage: 'staff.manage',
  },
};

@Injectable()
export class AuthorizationPolicyService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Synchronous check when the resource is already loaded inside a service.
   */
  canAccessOwnedResource(
    actor: AuthContext,
    action: PolicyAction,
    resourceType: PolicyResourceType,
    ownerUserId: string,
  ): boolean {
    if (actor.role === Role.ADMIN) return true;

    if (actor.role === Role.CUSTOMER) {
      // Customers may only access their own records (and cannot invoke admin-only 'manage')
      if (action === 'manage') return false;
      return ownerUserId === actor.userId;
    }

    // Internal staff must hold the corresponding domain permission
    const requiredPerm = DOMAIN_PERMISSION_MAP[resourceType][action];
    return actor.permissions.includes(requiredPerm);
  }

  /**
   * Throws ForbiddenException if the actor cannot perform action on the loaded resource.
   */
  assertCan(
    actor: AuthContext,
    action: PolicyAction,
    resourceType: PolicyResourceType,
    ownerUserId: string,
  ): void {
    if (!this.canAccessOwnedResource(actor, action, resourceType, ownerUserId)) {
      throw new ForbiddenException(
        `You are not authorized to ${action} this ${resourceType}`,
      );
    }
  }

  /**
   * Loads only the owner column from PostgreSQL and enforces ownership/permission policy.
   * Used automatically by PolicyGuard via @CheckPolicy(action, resourceType, paramKey).
   */
  async assertCanAccessById(
    actor: AuthContext,
    action: PolicyAction,
    resourceType: PolicyResourceType,
    resourceId: string,
  ): Promise<void> {
    if (actor.role === Role.ADMIN) return;

    const ownerId = await this.resolveOwnerUserId(resourceType, resourceId);
    if (!ownerId) {
      throw new NotFoundException(`${resourceType} not found`);
    }

    if (!this.canAccessOwnedResource(actor, action, resourceType, ownerId)) {
      // Avoid IDOR enumeration for customers by returning 404 when inspecting someone else's ID
      if (actor.role === Role.CUSTOMER) {
        throw new NotFoundException(`${resourceType} not found`);
      }
      throw new ForbiddenException(
        `Insufficient permissions to ${action} this ${resourceType}`,
      );
    }
  }

  private async resolveOwnerUserId(
    resourceType: PolicyResourceType,
    resourceId: string,
  ): Promise<string | null> {
    switch (resourceType) {
      case 'Order': {
        const row = await this.prisma.order.findUnique({
          where: { id: resourceId },
          select: { userId: true },
        });
        return row?.userId ?? null;
      }
      case 'Invoice': {
        const row = await this.prisma.invoice.findUnique({
          where: { id: resourceId },
          select: { customerId: true },
        });
        return row?.customerId ?? null;
      }
      case 'PaymentTransaction': {
        const row = await this.prisma.paymentTransaction.findUnique({
          where: { id: resourceId },
          select: { customerId: true },
        });
        return row?.customerId ?? null;
      }
      case 'PaymentMethod': {
        const row = await this.prisma.paymentMethod.findUnique({
          where: { id: resourceId },
          select: { customerId: true },
        });
        return row?.customerId ?? null;
      }
      case 'HostingService': {
        const row = await this.prisma.hostingService.findUnique({
          where: { id: resourceId },
          select: { userId: true },
        });
        return row?.userId ?? null;
      }
      case 'SupportTicket': {
        const row = await this.prisma.supportTicket.findUnique({
          where: { id: resourceId },
          select: { userId: true },
        });
        return row?.userId ?? null;
      }
      case 'User': {
        const row = await this.prisma.user.findUnique({
          where: { id: resourceId },
          select: { id: true },
        });
        return row?.id ?? null;
      }
    }
  }
}