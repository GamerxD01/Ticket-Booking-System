import { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { AppError, forbidden, unauthorized } from './errors';

export interface AuthUser { id: number; role: 'user' | 'admin' }
export type AuthedRequest = Request & { user?: AuthUser };

export function authenticate(secret: string) {
  return (req: AuthedRequest, _res: Response, next: NextFunction) => {
    const header = req.headers.authorization ?? '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : null;
    if (!token) return next(unauthorized());
    try {
      const payload = jwt.verify(token, secret) as { sub: string; role: AuthUser['role'] };
      req.user = { id: Number(payload.sub), role: payload.role };
      next();
    } catch {
      next(unauthorized('Invalid or expired token'));
    }
  };
}

export function requireAdmin(req: AuthedRequest, _res: Response, next: NextFunction) {
  if (req.user?.role !== 'admin') return next(forbidden());
  next();
}

export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  if (err instanceof AppError) return res.status(err.status).json({ error: err.message });
  console.error(err);
  res.status(500).json({ error: 'Something went wrong' });
}
