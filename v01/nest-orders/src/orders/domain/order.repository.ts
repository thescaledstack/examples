export type Order = { id: string; userId: string; total: number };

// Port: the use case depends on this, never on Postgres.
export abstract class OrderRepository {
  abstract save(order: { userId: string; total: number }): Promise<Order>;
}
