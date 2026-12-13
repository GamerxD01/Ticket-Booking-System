import { Router } from 'express';
import { z } from 'zod';
import { validate } from '../../shared/validate';
import { AuthService } from './auth.service';

const registerSchema = z.object({
  name: z.string().trim().min(1),
  email: z.string().email(),
  password: z.string().min(6),
});
const loginSchema = z.object({ email: z.string().email(), password: z.string().min(1) });

export function authRoutes(auth: AuthService) {
  const router = Router();
  router.post('/register', async (req, res) => {
    const user = await auth.register(validate(registerSchema, req.body));
    res.status(201).json({ user });
  });
  router.post('/login', async (req, res) => {
    res.json(await auth.login(validate(loginSchema, req.body)));
  });
  return router;
}
