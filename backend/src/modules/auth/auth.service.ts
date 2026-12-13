import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { conflict, unauthorized } from '../../shared/errors';
import { UserRepository, UserRow } from './user.repository';

const toPublic = ({ password_hash: _hidden, ...user }: UserRow) => user;

export class AuthService {
  constructor(private readonly users: UserRepository, private readonly jwtSecret: string) {}

  /** Role is a parameter only for trusted callers (the seed); the HTTP route always passes 'user'. */
  async register(input: { name: string; email: string; password: string }, role: UserRow['role'] = 'user') {
    const email = input.email.toLowerCase();
    if (this.users.findByEmail(email)) throw conflict('An account with this email already exists');
    const password_hash = await bcrypt.hash(input.password, 10);
    return toPublic(this.users.create({ name: input.name, email, password_hash, role }));
  }

  async login(input: { email: string; password: string }) {
    const user = this.users.findByEmail(input.email.toLowerCase());
    // Same message for unknown email and wrong password, so attackers can't probe which emails exist.
    if (!user || !(await bcrypt.compare(input.password, user.password_hash))) {
      throw unauthorized('Invalid email or password');
    }
    const token = jwt.sign({ sub: String(user.id), role: user.role }, this.jwtSecret, { expiresIn: '1d' });
    return { token, user: toPublic(user) };
  }
}
