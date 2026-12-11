// apps/api/src/authorization/guards/policy.guard.ts
import { Injectable, CanActivate, ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { POLICY_KEY, PolicyRequirement } from '../decorators/policy.decorator.js';
import { AuthorizationPolicyService } from '../policy.service.js';
import type { AuthContext } from '../auth-context.interface.js';

@Injectable()
export class PolicyGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly policyService: AuthorizationPolicyService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    if (context.getType() !== 'http') return true;
    const reqPolicy = this.reflector.getAllAndOverride<PolicyRequirement>(POLICY_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!reqPolicy) return true;

    const request = context.switchToHttp().getRequest();
    const actor = request.user as AuthContext;
    const resourceId: string | undefined = request.params?.[reqPolicy.paramKey];

    if (resourceId) {
      await this.policyService.assertCanAccessById(
        actor,
        reqPolicy.action,
        reqPolicy.resourceType,
        resourceId,
      );
    }

    return true;
  }
}