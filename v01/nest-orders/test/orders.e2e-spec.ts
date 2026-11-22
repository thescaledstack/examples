import { ValidationPipe, type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { Notifier } from '../src/orders/domain/notifier.js';
import { OrderRepository } from '../src/orders/domain/order.repository.js';

describe('orders (e2e, DI overrides: no DB needed)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const mod = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(OrderRepository)
      .useValue({ save: async (o: object) => ({ id: '1', ...o }) })
      .overrideProvider(Notifier)
      .useValue({ send: async () => {} })
      .compile();
    app = mod.createNestApplication();
    app.useGlobalPipes(new ValidationPipe());
    await app.init();
  });
  afterAll(() => app.close());

  it('GET /health', () => request(app.getHttpServer()).get('/health').expect(200));
  it('201 on valid order', () =>
    request(app.getHttpServer()).post('/orders').send({ userId: 'u1', items: [{ price: 10, qty: 2 }] }).expect(201));
  it('400 on invalid body', () => request(app.getHttpServer()).post('/orders').send({}).expect(400));
  it('422 on over limit', () =>
    request(app.getHttpServer()).post('/orders').send({ userId: 'u1', items: [{ price: 20000, qty: 1 }] }).expect(422));
});
