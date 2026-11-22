import { OrderTooLargeError, PlaceOrder } from './application/place-order.js';
import type { Order } from './domain/order.repository.js';

class InMemoryOrders {
  saved: Order[] = [];
  async save(o: { userId: string; total: number }) {
    const r = { id: '1', ...o };
    this.saved.push(r);
    return r;
  }
}
class FakeNotifier {
  sent: string[] = [];
  async send(_u: string, m: string) {
    this.sent.push(m);
  }
}

describe('PlaceOrder', () => {
  it('rejects over-limit orders', async () => {
    const uc = new PlaceOrder(new InMemoryOrders(), new FakeNotifier());
    await expect(uc.execute({ userId: 'u1', items: [{ price: 20000, qty: 1 }] })).rejects.toBeInstanceOf(
      OrderTooLargeError,
    );
  });

  it('saves and notifies', async () => {
    const repo = new InMemoryOrders();
    const n = new FakeNotifier();
    await new PlaceOrder(repo, n).execute({ userId: 'u1', items: [{ price: 10, qty: 2 }] });
    expect(repo.saved[0].total).toBe(20);
    expect(n.sent).toHaveLength(1);
  });
});
