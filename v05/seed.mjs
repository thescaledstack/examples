import { pool } from './lib.mjs';
await pool.query(`drop table if exists orders; create table orders (id bigserial primary key, customer_id int not null, amount numeric(10,2) not null, created_at timestamptz not null default now());`);
await pool.query(`insert into orders (customer_id, amount) select (random()*100000)::int, (random()*500)::numeric(10,2) from generate_series(1, 2000000);`);
await pool.query('analyze orders');
console.log('seeded', (await pool.query('select count(*)::int n from orders')).rows[0].n, 'orders');
process.exit(0);
