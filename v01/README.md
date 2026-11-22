# v01: NestJS vs Express demos

Same `POST /orders` feature twice. Node 24 LTS-era toolchain, ESM, Vitest.

```bash
cd express-orders && npm i && npm test && npm start     # :3000
cd nest-orders    && npm i && npm test && npm run test:e2e && npm run start:dev   # :3000
```

Real DB (optional): `docker compose up -d`, then
`DATABASE_URL=postgres://postgres:pw@localhost:5432/orders npm start`

Benchmark (production build, run 3x, take the median):
```bash
cd express-orders && npm run build && NODE_ENV=production node dist/server.js
cd nest-orders    && npm run build && NODE_ENV=production node dist/main.js
npx autocannon -c 100 -d 30 http://localhost:3000/health
```
