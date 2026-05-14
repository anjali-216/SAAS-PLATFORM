import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../database/database.service';

@Injectable()
export class UsersRepository {
  constructor(private db: DatabaseService) {}

  async findById(id: number) {
    return this.db.queryOne<any>(
      'SELECT id, email, first_name, last_name, role, is_active, created_at, updated_at FROM users WHERE id = ?',
      [id],
    );
  }

  async findByEmail(email: string) {
    return this.db.queryOne<any>('SELECT * FROM users WHERE email = ?', [email]);
  }

  async create(data: { email: string; password: string; firstName?: string; lastName?: string; role?: string }) {
    const result = await this.db.execute(
      'INSERT INTO users (email, password, first_name, last_name, role) VALUES (?, ?, ?, ?, ?)',
      [data.email, data.password, data.firstName || null, data.lastName || null, data.role || 'USER'],
    );
    return this.findById(result.insertId);
  }

  async update(id: number, data: { firstName?: string; lastName?: string }) {
    const fields: string[] = [];
    const values: any[] = [];
    if (data.firstName !== undefined) { fields.push('first_name = ?'); values.push(data.firstName); }
    if (data.lastName !== undefined) { fields.push('last_name = ?'); values.push(data.lastName); }
    if (!fields.length) return this.findById(id);
    values.push(id);
    await this.db.execute(`UPDATE users SET ${fields.join(', ')} WHERE id = ?`, values);
    return this.findById(id);
  }

  async storeRefreshToken(userId: number, token: string, expiresAt: Date) {
    await this.db.execute(
      'INSERT INTO refresh_tokens (user_id, token, expires_at) VALUES (?, ?, ?)',
      [userId, token, expiresAt],
    );
  }

  async findRefreshToken(token: string) {
    return this.db.queryOne<any>(
      'SELECT * FROM refresh_tokens WHERE token = ? AND is_revoked = FALSE AND expires_at > NOW()',
      [token],
    );
  }

  async revokeRefreshToken(token: string) {
    await this.db.execute('UPDATE refresh_tokens SET is_revoked = TRUE WHERE token = ?', [token]);
  }
}
