import { app } from './app.js';

app.listen(Number(process.env.PORT ?? 3000), () => console.log('express-orders listening'));
