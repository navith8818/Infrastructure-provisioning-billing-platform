import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { PortalScope, Role } from '@prisma/client';
import { RequirePortal } from '../../authorization/decorators/portal.decorator.js';
import { Roles } from '../../authorization/decorators/roles.decorator.js';
import { RequirePermissions } from '../../authorization/decorators/permissions.decorator.js';
import { CurrentUser } from '../../authorization/decorators/current-user.decorator.js';
import type { AuthContext } from '../../authorization/auth-context.interface.js';
import { AdminOrdersService } from './admin-orders.service.js';
import {
  AddOrderNoteDto,
  CancelAdminOrderDto,
  ListAdminOrdersQueryDto,
} from './dto/admin-orders.dto.js';

@Controller('admin/orders')
@RequirePortal(PortalScope.ADMIN_PORTAL)
@Roles(Role.ADMIN, Role.OPERATIONAL_STAFF, Role.BILLING_STAFF, Role.SUPPORT_AGENT)
export class AdminOrdersController {
  constructor(private readonly ordersService: AdminOrdersService) {}

  @Get()
  @RequirePermissions('orders.read')
  async list(@Query() query: ListAdminOrdersQueryDto) {
    return this.ordersService.listOrders(query);
  }

  @Get(':id')
  @RequirePermissions('orders.read')
  async getOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.ordersService.getOrder(id);
  }

  @Post(':id/cancel')
  @RequirePermissions('orders.manage')
  @Roles(Role.ADMIN, Role.OPERATIONAL_STAFF)
  @Throttle({ default: { limit: 15, ttl: 60000 } })
  async cancel(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CancelAdminOrderDto,
    @CurrentUser() actor: AuthContext,
  ) {
    return this.ordersService.cancelOrder(id, dto, actor);
  }

  @Post(':id/retry-provisioning')
  @RequirePermissions('provisioning.manage')
  @Roles(Role.ADMIN, Role.OPERATIONAL_STAFF)
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  async retryProvisioning(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() actor: AuthContext,
  ) {
    return this.ordersService.retryProvisioning(id, actor);
  }

  @Post(':id/notes')
  @RequirePermissions('orders.read')
  @Throttle({ default: { limit: 30, ttl: 60000 } })
  async addNote(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AddOrderNoteDto,
    @CurrentUser() actor: AuthContext,
  ) {
    return this.ordersService.addNote(id, dto, actor);
  }
}