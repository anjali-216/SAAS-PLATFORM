import { Injectable } from '@nestjs/common';
import { RowDataPacket } from 'mysql2/promise';
import { DatabaseService } from '../database/database.service';

export type InstanceStatus = 'PENDING' | 'ACTIVE' | 'REJECTED' | 'SUSPENDED' | 'TERMINATED';

export type InstanceServiceStatus =
  | 'PENDING'
  | 'PROVISIONING'
  | 'STARTING'
  | 'RUNNING'
  | 'UNHEALTHY'
  | 'STOPPED'
  | 'FAILED'
  | 'TERMINATED';

export interface InstanceService {
  id: number;
  instance_id: number;
  service_name: string;
  docker_image: string;
  git_tag: string;
  host_port: number;
  grpc_host_port: number | null;
  internal_port: number;
  grpc_internal_port: number | null;
  status: InstanceServiceStatus;
  deployment_path: string | null;
  service_url: string | null;
  container_name: string | null;
  health_status: string | null;
  created_at: Date;
  updated_at: Date;
}

export interface Instance {
  id: number;
  tenant_id: number;
  plan_id: number;
  status: InstanceStatus;
  subdomain: string | null;
  region: string | null;
  deployment_url: string | null;
  deployment_config: Record<string, unknown> | null;
  rejection_reason: string | null;
  requested_at: Date;
  approved_at: Date | null;
  rejected_at: Date | null;
  created_at: Date;
  updated_at: Date;
}

export interface InstanceWithDetails extends Instance {
  tenant_email: string;
  tenant_first_name: string;
  tenant_last_name: string;
  plan_name: string;
  plan_price: number;
  plan_billing_cycle: string;
}

@Injectable()
export class InstancesRepository {
  constructor(private readonly db: DatabaseService) {}

  private readonly baseSelect = `
    SELECT i.*,
           u.email AS tenant_email,
           u.first_name AS tenant_first_name,
           u.last_name AS tenant_last_name,
           p.name AS plan_name,
           p.price AS plan_price,
           p.billing_cycle AS plan_billing_cycle
    FROM instances i
    JOIN users u ON u.id = i.tenant_id
    JOIN plans p ON p.id = i.plan_id
  `;

  async findAll(): Promise<InstanceWithDetails[]> {
    const [rows] = await this.db.query<RowDataPacket[]>(
      `${this.baseSelect} ORDER BY i.created_at DESC`,
    );
    return rows as InstanceWithDetails[];
  }

  async findByTenant(tenantId: number): Promise<InstanceWithDetails[]> {
    const [rows] = await this.db.query<RowDataPacket[]>(
      `${this.baseSelect} WHERE i.tenant_id = ? ORDER BY i.created_at DESC`,
      [tenantId],
    );
    return rows as InstanceWithDetails[];
  }

  async findById(id: number): Promise<InstanceWithDetails | null> {
    const [rows] = await this.db.query<RowDataPacket[]>(
      `${this.baseSelect} WHERE i.id = ? LIMIT 1`,
      [id],
    );
    if (rows.length === 0) return null;
    return rows[0] as InstanceWithDetails;
  }

  // Only checks active subdomains — rejected/terminated instances free up their subdomain
  async findActiveBySubdomain(subdomain: string): Promise<Instance | null> {
    const [rows] = await this.db.query<RowDataPacket[]>(
      `SELECT * FROM instances
       WHERE subdomain = ? AND status NOT IN ('REJECTED', 'TERMINATED') LIMIT 1`,
      [subdomain],
    );
    if (rows.length === 0) return null;
    return rows[0] as Instance;
  }

  async create(data: {
    tenant_id: number;
    plan_id: number;
    subdomain: string;
    region?: string;
    deployment_config?: Record<string, unknown>;
  }): Promise<number> {
    const result = await this.db.executeInsert(
      'INSERT INTO instances (tenant_id, plan_id, subdomain, region, deployment_config) VALUES (?, ?, ?, ?, ?)',
      [
        data.tenant_id,
        data.plan_id,
        data.subdomain,
        data.region ?? null,
        data.deployment_config ? JSON.stringify(data.deployment_config) : null,
      ],
    );
    return result.insertId;
  }

  async updateStatus(
    id: number,
    status: InstanceStatus,
    extra?: {
      approved_at?: Date;
      rejected_at?: Date;
      rejection_reason?: string;
      deployment_url?: string;
      deployment_config?: Record<string, unknown>;
    },
  ): Promise<void> {
    const fields = ['status = ?'];
    const values: unknown[] = [status];

    if (extra?.approved_at) { fields.push('approved_at = ?'); values.push(extra.approved_at); }
    if (extra?.rejected_at) { fields.push('rejected_at = ?'); values.push(extra.rejected_at); }
    if (extra?.rejection_reason !== undefined) { fields.push('rejection_reason = ?'); values.push(extra.rejection_reason); }
    if (extra?.deployment_url !== undefined) { fields.push('deployment_url = ?'); values.push(extra.deployment_url); }
    if (extra?.deployment_config !== undefined) { fields.push('deployment_config = ?'); values.push(JSON.stringify(extra.deployment_config)); }

    values.push(id);
    await this.db.execute(`UPDATE instances SET ${fields.join(', ')} WHERE id = ?`, values);
  }

  // Returns ACTIVE instances approved but not yet provisioned.
  // Excludes instances where any service has moved past PENDING — prevents re-processing
  // after the deployment-agent marks services as PROVISIONING.
  async findQueued(): Promise<InstanceWithDetails[]> {
    const [rows] = await this.db.query<RowDataPacket[]>(
      `${this.baseSelect}
       WHERE i.status = 'ACTIVE' AND i.deployment_url IS NULL
       AND NOT EXISTS (
         SELECT 1 FROM instance_services s
         WHERE s.instance_id = i.id AND s.status != 'PENDING'
       )
       ORDER BY i.approved_at ASC`,
    );
    return rows as InstanceWithDetails[];
  }

  async updateDeployment(
    id: number,
    data: {
      deployment_url?: string;
      deployment_config?: Record<string, unknown>;
      region?: string;
    },
  ): Promise<void> {
    const fields: string[] = [];
    const values: unknown[] = [];

    if (data.deployment_url !== undefined) { fields.push('deployment_url = ?'); values.push(data.deployment_url); }
    if (data.deployment_config !== undefined) { fields.push('deployment_config = ?'); values.push(JSON.stringify(data.deployment_config)); }
    if (data.region !== undefined) { fields.push('region = ?'); values.push(data.region); }

    if (fields.length === 0) return;
    values.push(id);
    await this.db.execute(`UPDATE instances SET ${fields.join(', ')} WHERE id = ?`, values);
  }

  // ── instance_services ────────────────────────────────────────────────────────

  async findServicesByInstance(instanceId: number): Promise<InstanceService[]> {
    const [rows] = await this.db.query<RowDataPacket[]>(
      `SELECT id, instance_id, service_name, docker_image, git_tag, host_port,
              grpc_host_port, internal_port, grpc_internal_port, status,
              deployment_path, service_url, container_name, health_status,
              created_at, updated_at
       FROM instance_services WHERE instance_id = ? ORDER BY id ASC`,
      [instanceId],
    );
    return rows as InstanceService[];
  }

  async findInstanceServiceById(id: number): Promise<InstanceService | null> {
    const [rows] = await this.db.query<RowDataPacket[]>(
      `SELECT id, instance_id, service_name, docker_image, git_tag, host_port,
              grpc_host_port, internal_port, grpc_internal_port, status,
              deployment_path, service_url, container_name, health_status,
              created_at, updated_at
       FROM instance_services WHERE id = ? LIMIT 1`,
      [id],
    );
    if (rows.length === 0) return null;
    return rows[0] as InstanceService;
  }

  async createInstanceService(data: {
    instance_id: number;
    service_name: string;
    docker_image: string;
    git_tag: string;
    host_port: number;
    grpc_host_port: number | null;
    internal_port: number;
    grpc_internal_port: number | null;
  }): Promise<number> {
    const result = await this.db.executeInsert(
      `INSERT INTO instance_services
         (instance_id, service_name, docker_image, git_tag, host_port, grpc_host_port,
          internal_port, grpc_internal_port)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        data.instance_id,
        data.service_name,
        data.docker_image,
        data.git_tag,
        data.host_port,
        data.grpc_host_port,
        data.internal_port,
        data.grpc_internal_port,
      ],
    );
    return result.insertId;
  }

  async updateInstanceServiceStatus(
    id: number,
    status: InstanceServiceStatus,
    extra?: {
      deployment_path?: string;
      service_url?: string;
      container_name?: string;
      health_status?: string;
    },
  ): Promise<void> {
    const fields = ['status = ?'];
    const values: unknown[] = [status];

    if (extra?.deployment_path !== undefined) { fields.push('deployment_path = ?'); values.push(extra.deployment_path); }
    if (extra?.service_url !== undefined)     { fields.push('service_url = ?');     values.push(extra.service_url); }
    if (extra?.container_name !== undefined)  { fields.push('container_name = ?');  values.push(extra.container_name); }
    if (extra?.health_status !== undefined)   { fields.push('health_status = ?');   values.push(extra.health_status); }

    values.push(id);
    await this.db.execute(
      `UPDATE instance_services SET ${fields.join(', ')} WHERE id = ?`,
      values,
    );
  }
}
