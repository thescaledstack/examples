import { Injectable } from '@nestjs/common';
import { Notifier } from '../domain/notifier.js';
import { OrderRepository } from '../domain/order.repository.js';

export class OrderTooLargeError extends Error {}

export type PlaceOrderCmd = { userId: string; items: { price: number; qty: number }[] };

@Injectable()
export class PlaceOrder {
  constructor(
    private readonly orders: OrderRepository,
    private readonly notifier: Notifier,
  ) {}

  async execute(cmd: PlaceOrderCmd) {
    const total = cmd.items.reduce((s, i) => s + i.price * i.qty, 0);
    if (total > 10_000) throw new OrderTooLargeError();
    const order = await this.orders.save({ userId: cmd.userId, total });
    await this.notifier.send(cmd.userId, `Order ${order.id} placed`);
    return order;
  }
}
