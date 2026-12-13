import { AuthService } from '../modules/auth/auth.service';
import { UserRepository } from '../modules/auth/user.repository';
import { createDb, Db } from './connection';

/** Admins can't self-register; they are created here from trusted config. */
export function createAdmin(db: Db, email: string, password: string) {
  return new AuthService(new UserRepository(db), 'unused').register({ name: 'Admin', email, password }, 'admin');
}

if (require.main === module) {
  const db = createDb(process.env.DB_FILE ?? 'data.db');
  createAdmin(db, process.env.ADMIN_EMAIL ?? 'admin@example.com', process.env.ADMIN_PASSWORD ?? 'admin123')
    .then(() => console.log('Admin created'))
    .catch((e) => console.error(e.message));
}
