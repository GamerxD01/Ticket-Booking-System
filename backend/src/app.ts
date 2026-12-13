import cors from 'cors';
import express from 'express';
import { Db } from './db/connection';
import { authRoutes } from './modules/auth/auth.routes';
import { AuthService } from './modules/auth/auth.service';
import { UserRepository } from './modules/auth/user.repository';
import { errorHandler } from './shared/middleware';

export interface AppDeps { db: Db; jwtSecret: string }

/** Composition root: wires repositories → services → routes. Kept free of listen() so tests can use it. */
export function createApp({ db, jwtSecret }: AppDeps) {
  const app = express();
  app.use(cors());
  app.use(express.json());

  const authService = new AuthService(new UserRepository(db), jwtSecret);
  app.use('/api/auth', authRoutes(authService));

  app.use(errorHandler);
  return app;
}
