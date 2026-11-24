import { Module } from '@nestjs/common';
import pg from 'pg';
import { HealthController } from './health.controller.js';

@Module({
  controllers: [HealthController],
  providers: [{ provide: 'PG', useFactory: () => new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 5 }) }],
})
export class AppModule {}
