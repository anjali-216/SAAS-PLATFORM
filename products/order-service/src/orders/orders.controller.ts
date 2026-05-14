import { Controller, Get, Post, Patch, Body, Param, ParseIntPipe, Query, Req } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation, ApiQuery } from '@nestjs/swagger';
import { OrdersService } from './orders.service';
import { CreateOrderDto } from './dto/create-order.dto';
import { UpdateOrderStatusDto } from './dto/update-order-status.dto';
import { RejectOrderDto } from './dto/reject-order.dto';

@ApiTags('Orders')
@ApiBearerAuth()
@Controller('orders')
export class OrdersController {
  constructor(private ordersService: OrdersService) {}

  // ── Buyer ──────────────────────────────────────────────────────────────────

  @Post()
  @ApiOperation({ summary: 'Place orders from cart (one per seller, PENDING_APPROVAL)' })
  createOrder(@Req() req: any, @Body() dto: CreateOrderDto) {
    return this.ordersService.createOrder(req.user.sub, req.user.role, dto);
  }

  @Get()
  @ApiOperation({ summary: 'Buyer: get own order history' })
  @ApiQuery({ name: 'page',  required: false, example: 1  })
  @ApiQuery({ name: 'limit', required: false, example: 10 })
  getOrders(@Req() req: any, @Query('page') page = 1, @Query('limit') limit = 10) {
    return this.ordersService.getOrders(req.user.sub, +page, +limit);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Buyer: get single order detail' })
  getOrder(@Req() req: any, @Param('id', ParseIntPipe) id: number) {
    return this.ordersService.getOrder(req.user.sub, id);
  }

  // ── Seller ─────────────────────────────────────────────────────────────────

  @Get('seller/requests')
  @ApiOperation({ summary: 'Seller: get orders on their listings' })
  @ApiQuery({ name: 'status', required: false, example: 'PENDING_APPROVAL' })
  @ApiQuery({ name: 'page',   required: false, example: 1  })
  @ApiQuery({ name: 'limit',  required: false, example: 20 })
  getSellerOrders(
    @Req() req: any,
    @Query('status') status?: string,
    @Query('page')   page = 1,
    @Query('limit')  limit = 20,
  ) {
    return this.ordersService.getSellerOrders(req.user.sub, status, +page, +limit);
  }

  @Patch(':id/approve')
  @ApiOperation({ summary: 'Seller: approve order — captures payment + deducts stock' })
  approveOrder(@Req() req: any, @Param('id', ParseIntPipe) id: number) {
    return this.ordersService.approveOrder(id, req.user.sub);
  }

  @Patch(':id/reject')
  @ApiOperation({ summary: 'Seller: reject order — releases payment authorization' })
  rejectOrder(@Req() req: any, @Param('id', ParseIntPipe) id: number, @Body() dto: RejectOrderDto) {
    return this.ordersService.rejectOrder(id, req.user.sub, dto);
  }

  @Patch(':id/advance')
  @ApiOperation({ summary: 'Seller: advance shipping status (APPROVED→SHIPPED→DELIVERED)' })
  advanceOrder(@Req() req: any, @Param('id', ParseIntPipe) id: number, @Body() dto: UpdateOrderStatusDto) {
    return this.ordersService.advanceOrder(id, req.user.sub, dto);
  }

  // ── Admin ──────────────────────────────────────────────────────────────────

  @Get('admin/all')
  @ApiOperation({ summary: 'Admin: get all orders on the platform' })
  @ApiQuery({ name: 'page',  required: false, example: 1  })
  @ApiQuery({ name: 'limit', required: false, example: 20 })
  getAllOrdersAdmin(@Req() req: any, @Query('page') page = 1, @Query('limit') limit = 20) {
    return this.ordersService.getAllOrdersAdmin(req.user.role, +page, +limit);
  }

  @Patch(':id/status')
  @ApiOperation({ summary: 'Admin: force-update order status' })
  updateStatus(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateOrderStatusDto) {
    return this.ordersService.updateStatus(id, dto);
  }
}
