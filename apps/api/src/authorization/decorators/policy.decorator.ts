// apps/api/src/authorization/decorators/policy.decorator.ts
import { SetMetadata } from '@nestjs/common';

export type PolicyAction = 'read' | 'update' | 'delete' | 'manage';

export type PolicyResourceType =
  | 'Order'
  | 'Invoice'
  | 'PaymentTransaction'
  | 'PaymentMethod'
  | 'HostingService'
  | 'SupportTicket'
  | 'User';

export interface PolicyRequirement {
  action: PolicyAction;
  resourceType: PolicyResourceType;
  paramKey: string;
}

export const POLICY_KEY = 'resourcePolicy';

export const CheckPolicy = (
  action: PolicyAction,
  resourceType: PolicyResourceType,
  paramKey = 'id',
) => SetMetadata(POLICY_KEY, { action, resourceType, paramKey } satisfies PolicyRequirement);