import { Injectable } from '@nestjs/common';
import { RowDataPacket } from 'mysql2/promise';
import { DatabaseService } from '../database/database.service';
import { Role } from '../common/enums/role.enum';

export interface User {
  id: number;
  email: string;
  password: string;
  first_name: string;
  last_name: string;
  role: Role;
  is_active: number;
  created_at: Date;
  updated_at: Date;
}

export type SafeUser = Omit<User, 'password'>;

export interface CreateUserData {
  email: string;
  password: string;
  firstName?: string;
  lastName?: string;
  role?: Role;
}

export interface UpdateUserData {
  first_name?: string;
  last_name?: string;
  is_active?: number;
}

export interface UserFilters {
  role?: Role;
  isActive?: boolean;
  limit?: number;
  offset?: number;
}

@Injectable()
export class UsersRepository {
  constructor(private readonly db: DatabaseService) {}

  async findById(id: number): Promise<SafeUser | null> {
    const [rows] = await this.db.query<RowDataPacket[]>(
      'SELECT id, email, first_name, last_name, role, is_active, created_at, updated_at FROM users WHERE id = ? LIMIT 1',
      [id],
    );

    if (rows.length === 0) return null;
    return rows[0] as SafeUser;
  }

  async findByEmail(email: string): Promise<User | null> {
    const [rows] = await this.db.query<RowDataPacket[]>(
      'SELECT id, email, password, first_name, last_name, role, is_active, created_at, updated_at FROM users WHERE email = ? LIMIT 1',
      [email],
    );

    if (rows.length === 0) return null;
    return rows[0] as User;
  }

  async create(data: CreateUserData): Promise<SafeUser> {
    const result = await this.db.executeInsert(
      `INSERT INTO users (email, password, first_name, last_name, role)
       VALUES (?, ?, ?, ?, ?)`,
      [
        data.email,
        data.password,
        data.firstName ?? '',
        data.lastName ?? '',
        data.role ?? Role.TENANT,
      ],
    );

    const user = await this.findById(result.insertId);
    if (!user) {
      throw new Error('Failed to retrieve created user');
    }
    return user;
  }

  async update(id: number, data: UpdateUserData): Promise<SafeUser | null> {
    const fields: string[] = [];
    const values: unknown[] = [];

    if (data.first_name !== undefined) {
      fields.push('first_name = ?');
      values.push(data.first_name);
    }
    if (data.last_name !== undefined) {
      fields.push('last_name = ?');
      values.push(data.last_name);
    }
    if (data.is_active !== undefined) {
      fields.push('is_active = ?');
      values.push(data.is_active);
    }

    if (fields.length === 0) {
      return this.findById(id);
    }

    values.push(id);
    await this.db.execute(
      `UPDATE users SET ${fields.join(', ')} WHERE id = ?`,
      values,
    );

    return this.findById(id);
  }

  async findAll(filters?: UserFilters): Promise<SafeUser[]> {
    let sql =
      'SELECT id, email, first_name, last_name, role, is_active, created_at, updated_at FROM users';
    const params: unknown[] = [];
    const conditions: string[] = [];

    if (filters?.role !== undefined) {
      conditions.push('role = ?');
      params.push(filters.role);
    }

    if (filters?.isActive !== undefined) {
      conditions.push('is_active = ?');
      params.push(filters.isActive ? 1 : 0);
    }

    if (conditions.length > 0) {
      sql += ` WHERE ${conditions.join(' AND ')}`;
    }

    sql += ' ORDER BY created_at DESC';

    if (filters?.limit !== undefined) {
      sql += ' LIMIT ?';
      params.push(filters.limit);
    }

    if (filters?.offset !== undefined) {
      sql += ' OFFSET ?';
      params.push(filters.offset);
    }

    const [rows] = await this.db.query<RowDataPacket[]>(sql, params);
    return rows as SafeUser[];
  }
}
