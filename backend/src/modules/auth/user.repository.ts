import { Db } from '../../db/connection';

export interface UserRow { id: number; name: string; email: string; password_hash: string; role: 'user' | 'admin' }

export class UserRepository {
  constructor(private readonly db: Db) {}

  findByEmail(email: string): UserRow | undefined {
    return this.db.prepare('SELECT * FROM users WHERE email = ?').get(email) as UserRow | undefined;
  }

  create(user: Omit<UserRow, 'id'>): UserRow {
    const { lastInsertRowid } = this.db
      .prepare('INSERT INTO users (name, email, password_hash, role) VALUES (@name, @email, @password_hash, @role)')
      .run(user);
    return { id: Number(lastInsertRowid), ...user };
  }
}
