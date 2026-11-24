import { Controller, Get, Inject, ServiceUnavailableException } from '@nestjs/common';
import type { Pool } from 'pg';

@Controller('health')
export class HealthController {
  constructor(@Inject('PG') private readonly pool: Pool) {}

  /** 200 only when the database answers: what a load balancer or `docker compose --wait` should check. */
  @Get()
  async check() {
    try {
      const { rows } = await this.pool.query<{ now: string; visits: number }>(
        'insert into visits default values returning (select count(*)::int from visits) as visits, now()::text as now');
      return { status: 'ok', dbTime: rows[0].now, visits: rows[0].visits };
    } catch (err) {
      throw new ServiceUnavailableException({ status: 'db-down', message: (err as Error).message });
    }
  }
}
