import { Injectable } from '@nestjs/common';
import { RowDataPacket } from 'mysql2/promise';
import { DatabaseService } from '../database/database.service';

export interface Plan {
  id: number;
  name: string;
  description: string | null;
  price: number;
  billing_cycle: 'MONTHLY' | 'YEARLY' | 'ONE_TIME';
  is_active: number;
  created_at: Date;
  updated_at: Date;
}

export interface PlanFeature {
  id: number;
  plan_id: number;
  feature_name: string;
  feature_value: string;
}

export interface PlanWithFeatures extends Plan {
  features: PlanFeature[];
}

export interface PlanService {
  id: number;
  plan_id: number;
  service_name: string;
  docker_image: string;
  git_tag: string;
  internal_port: number;
  grpc_port: number | null;
  is_required: number;
  environment_schema: Record<string, unknown> | null;
  created_at: Date;
}

@Injectable()
export class PlansRepository {
  constructor(private readonly db: DatabaseService) {}

  async findAll(includeInactive = false): Promise<Plan[]> {
    const where = includeInactive ? '' : 'WHERE is_active = 1';
    const [rows] = await this.db.query<RowDataPacket[]>(
      `SELECT id, name, description, price, billing_cycle, is_active, created_at, updated_at
       FROM plans ${where} ORDER BY price ASC`,
    );
    return rows as Plan[];
  }

  async findById(id: number): Promise<PlanWithFeatures | null> {
    const [rows] = await this.db.query<RowDataPacket[]>(
      `SELECT id, name, description, price, billing_cycle, is_active, created_at, updated_at
       FROM plans WHERE id = ? LIMIT 1`,
      [id],
    );
    if (rows.length === 0) return null;
    const plan = rows[0] as Plan;
    const features = await this.findFeaturesByPlan(id);
    return { ...plan, features };
  }

  async findFeaturesByPlan(planId: number): Promise<PlanFeature[]> {
    const [rows] = await this.db.query<RowDataPacket[]>(
      'SELECT id, plan_id, feature_name, feature_value FROM plan_features WHERE plan_id = ?',
      [planId],
    );
    return rows as PlanFeature[];
  }

  async create(data: {
    name: string;
    description?: string;
    price: number;
    billing_cycle: string;
  }): Promise<number> {
    const result = await this.db.executeInsert(
      'INSERT INTO plans (name, description, price, billing_cycle) VALUES (?, ?, ?, ?)',
      [data.name, data.description ?? null, data.price, data.billing_cycle],
    );
    return result.insertId;
  }

  async addFeature(planId: number, name: string, value: string): Promise<number> {
    const result = await this.db.executeInsert(
      'INSERT INTO plan_features (plan_id, feature_name, feature_value) VALUES (?, ?, ?)',
      [planId, name, value],
    );
    return result.insertId;
  }

  async removeFeature(featureId: number): Promise<void> {
    await this.db.execute('DELETE FROM plan_features WHERE id = ?', [featureId]);
  }

  async update(
    id: number,
    data: {
      name?: string;
      description?: string;
      price?: number;
      billing_cycle?: string;
      is_active?: number;
    },
  ): Promise<void> {
    const fields: string[] = [];
    const values: unknown[] = [];

    if (data.name !== undefined) { fields.push('name = ?'); values.push(data.name); }
    if (data.description !== undefined) { fields.push('description = ?'); values.push(data.description); }
    if (data.price !== undefined) { fields.push('price = ?'); values.push(data.price); }
    if (data.billing_cycle !== undefined) { fields.push('billing_cycle = ?'); values.push(data.billing_cycle); }
    if (data.is_active !== undefined) { fields.push('is_active = ?'); values.push(data.is_active); }

    if (fields.length === 0) return;
    values.push(id);
    await this.db.execute(`UPDATE plans SET ${fields.join(', ')} WHERE id = ?`, values);
  }

  // ── plan_services ────────────────────────────────────────────────────────────

  async findServicesByPlan(planId: number): Promise<PlanService[]> {
    const [rows] = await this.db.query<RowDataPacket[]>(
      `SELECT id, plan_id, service_name, docker_image, git_tag, internal_port,
              grpc_port, is_required, environment_schema, created_at
       FROM plan_services WHERE plan_id = ? ORDER BY id ASC`,
      [planId],
    );
    return rows as PlanService[];
  }

  async findServiceById(id: number): Promise<PlanService | null> {
    const [rows] = await this.db.query<RowDataPacket[]>(
      `SELECT id, plan_id, service_name, docker_image, git_tag, internal_port,
              grpc_port, is_required, environment_schema, created_at
       FROM plan_services WHERE id = ? LIMIT 1`,
      [id],
    );
    if (rows.length === 0) return null;
    return rows[0] as PlanService;
  }

  async createService(
    planId: number,
    data: {
      service_name: string;
      docker_image: string;
      git_tag: string;
      internal_port: number;
      grpc_port?: number;
      is_required: boolean;
      environment_schema?: Record<string, unknown>;
    },
  ): Promise<number> {
    const result = await this.db.executeInsert(
      `INSERT INTO plan_services
         (plan_id, service_name, docker_image, git_tag, internal_port, grpc_port, is_required, environment_schema)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        planId,
        data.service_name,
        data.docker_image,
        data.git_tag,
        data.internal_port,
        data.grpc_port ?? null,
        data.is_required ? 1 : 0,
        data.environment_schema ? JSON.stringify(data.environment_schema) : null,
      ],
    );
    return result.insertId;
  }

  async updateService(
    id: number,
    data: {
      docker_image?: string;
      git_tag?: string;
      internal_port?: number;
      grpc_port?: number;
      is_required?: boolean;
      environment_schema?: Record<string, unknown>;
    },
  ): Promise<void> {
    const fields: string[] = [];
    const values: unknown[] = [];

    if (data.docker_image !== undefined)    { fields.push('docker_image = ?');    values.push(data.docker_image); }
    if (data.git_tag !== undefined)         { fields.push('git_tag = ?');         values.push(data.git_tag); }
    if (data.internal_port !== undefined)   { fields.push('internal_port = ?');   values.push(data.internal_port); }
    if (data.grpc_port !== undefined)       { fields.push('grpc_port = ?');       values.push(data.grpc_port); }
    if (data.is_required !== undefined)     { fields.push('is_required = ?');     values.push(data.is_required ? 1 : 0); }
    if (data.environment_schema !== undefined) {
      fields.push('environment_schema = ?');
      values.push(JSON.stringify(data.environment_schema));
    }

    if (fields.length === 0) return;
    values.push(id);
    await this.db.execute(`UPDATE plan_services SET ${fields.join(', ')} WHERE id = ?`, values);
  }

  async deleteService(id: number): Promise<void> {
    await this.db.execute('DELETE FROM plan_services WHERE id = ?', [id]);
  }
}
