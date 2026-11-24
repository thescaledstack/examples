import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';

const app = await NestFactory.create(AppModule, { logger: ['error', 'warn', 'log'] });
app.setGlobalPrefix('api');
app.enableShutdownHooks(); // SIGTERM from `docker stop` closes the pool cleanly
await app.listen(Number(process.env.PORT ?? 3001), '0.0.0.0');
