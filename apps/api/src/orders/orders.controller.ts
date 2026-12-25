// apps/api/src/orders/orders.controller.ts
import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
} from '@nestjs/common';
import { PortalScope, Role } from '@prisma/client';
import { Throttle } from '@nestjs/throttler';
import { OrdersService } from './orders.service.js';
import {
  CreateOrderDto,
  InitiateDemoPaymentDto,
  ValidateCartDto,
} from './dto/order.dto.js';
import { Public } from '../authorization/decorators/public.decorator.js';
import { RequirePortal } from '../authorization/decorators/portal.decorator.js';
import { Roles } from '../authorization/decorators/roles.decorator.js';
import { CurrentUser } from '../authorization/decorators/current-user.decorator.js';

@Controller('orders')
export class OrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  /**
   * Public authoritative cart validation against published DB catalog.
   * Does not create an order or trust client-calculated totals.
   */
  @Public()
  @Throttle({ default: { limit: 30, ttl: 60000 } })
  @HttpCode(HttpStatus.OK)
  @Post('validate-cart')
  async validateCart(@Body() dto: ValidateCartDto) {
    return this.ordersService.validateCart(dto);
  }

  /**
   * Create a persistent order from a validated cart for the authenticated customer.
   */
  @RequirePortal(PortalScope.CUSTOMER_PORTAL)
  @Roles(Role.CUSTOMER)
  @Throttle({ default: { limit: 15, ttl: 60000 } })
  @Post()
  async createOrder(
    @CurrentUser('userId') userId: string,
    @Body() dto: CreateOrderDto,
  ) {
    return this.ordersService.createOrder(userId, dto);
  }

  @RequirePortal(PortalScope.CUSTOMER_PORTAL)
  @Roles(Role.CUSTOMER)
  @Get('my')
  async getMyOrders(@CurrentUser('userId') userId: string) {
    return this.ordersService.getMyOrders(userId);
  }

  @RequirePortal(PortalScope.CUSTOMER_PORTAL)
  @Roles(Role.CUSTOMER)
  @Get(':orderId')
  async getOrder(
    @CurrentUser('userId') userId: string,
    @Param('orderId') orderId: string,
  ) {
    return this.ordersService.getOrderById(userId, orderId);
  }

  /**
   * Initiate a temporary simulated payment.
   * Disabled in production unless DEMO_PAYMENTS_ENABLED=true on the server.
   */
  @RequirePortal(PortalScope.CUSTOMER_PORTAL)
  @Roles(Role.CUSTOMER)
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @HttpCode(HttpStatus.OK)
  @Post(':orderId/demo-payment')
  async initiateDemoPayment(
    @CurrentUser('userId') userId: string,
    @Param('orderId') orderId: string,
    @Body() dto: InitiateDemoPaymentDto,
  ) {
    return this.ordersService.initiateDemoPayment(userId, orderId, dto);
  }
}
