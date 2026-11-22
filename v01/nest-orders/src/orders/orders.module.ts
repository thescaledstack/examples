import { Module } from '@nestjs/common';
import { PlaceOrder } from './application/place-order.js';
import { Notifier } from './domain/notifier.js';
import { OrderRepository } from './domain/order.repository.js';
import { EmailNotifier } from './infrastructure/email.notifier.js';
import { OrdersController } from './infrastructure/orders.controller.js';
import { PgOrderRepository } from './infrastructure/pg-order.repository.js';

@Module({
  controllers: [OrdersController],
  providers: [
    PlaceOrder,
    { provide: OrderRepository, useClass: PgOrderRepository },
    { provide: Notifier, useClass: EmailNotifier },
  ],
})
export class OrdersModule {}
