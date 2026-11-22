import { Injectable } from '@nestjs/common';
import pg from 'pg';
import type { Order } from '../domain/order.repository.js';
import { OrderRepository } from '../domain/order.repository.js';

@Injectable()
export class PgOrderRepository extends OrderRepository {
  private readonly pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });

  async save(o: { userId: string; total: number }): Promise<Order> {
    const { rows } = await this.pool.query(
      'insert into orders (user_id, total) values ($1, $2) returning id::text, user_id as "userId", total::float8 as total',
      [o.userId, o.total],
    );
    return rows[0];
  }
}
