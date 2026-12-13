import { createApp } from './app';
import { createDb } from './db/connection';

const port = Number(process.env.PORT ?? 4000);
const app = createApp({
  db: createDb(process.env.DB_FILE ?? 'data.db'),
  jwtSecret: process.env.JWT_SECRET ?? 'dev-only-secret',
});
app.listen(port, () => console.log(`API listening on http://localhost:${port}`));
