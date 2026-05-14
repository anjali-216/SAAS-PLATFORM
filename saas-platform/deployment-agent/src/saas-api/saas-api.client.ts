import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AgentConfig } from '../config/configuration';

export interface QueuedInstance {
  id: number;
  tenant_id: number;
  subdomain: string;
  region: string | null;
  plan_id: number;
  plan_name: string;
  plan_billing_cycle: string;
  tenant_email: string;
  tenant_first_name: string;
  tenant_last_name: string;
  approved_at: string;
  deployment_config: Record<string, unknown> | null;
}

export interface InstanceServiceRecord {
  id: number;
  instance_id: number;
  service_name: string;
  docker_image: string;
  git_tag: string;
  host_port: number;
  grpc_host_port: number | null;
  internal_port: number;
  grpc_internal_port: number | null;
  status: string;
  deployment_path: string | null;
  service_url: string | null;
  container_name: string | null;
  health_status: string | null;
}

export interface UpdateInstanceServicePayload {
  status?: string;
  deployment_path?: string;
  service_url?: string;
  container_name?: string;
  health_status?: string;
}

interface ApiResponse<T> {
  success: boolean;
  data: T;
  message: string;
}

@Injectable()
export class SaasApiClient implements OnModuleInit {
  private readonly logger = new Logger(SaasApiClient.name);
  private readonly baseUrl: string;
  private readonly adminEmail: string;
  private readonly adminPassword: string;
  private token: string | null = null;

  constructor(private readonly config: ConfigService<AgentConfig, true>) {
    this.baseUrl = this.config.get('saasApiUrl', { infer: true });
    this.adminEmail = this.config.get('adminEmail', { infer: true });
    this.adminPassword = this.config.get('adminPassword', { infer: true });
  }

  async onModuleInit(): Promise<void> {
    try {
      await this.authenticate();
      this.logger.log(`Authenticated with saas-api at ${this.baseUrl}`);
    } catch {
      this.logger.warn('Initial authentication failed — will retry on first poll');
    }
  }

  private async authenticate(): Promise<void> {
    const res = await fetch(`${this.baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: this.adminEmail, password: this.adminPassword }),
    });

    if (!res.ok) throw new Error(`Auth failed: ${res.status}`);

    const body = (await res.json()) as ApiResponse<{ accessToken: string }>;
    this.token = body.data.accessToken;
  }

  async getQueued(): Promise<QueuedInstance[]> {
    const body = await this.get<QueuedInstance[]>('/api/instances/queued');
    return body.data;
  }

  async getInstanceServices(instanceId: number): Promise<InstanceServiceRecord[]> {
    const body = await this.get<InstanceServiceRecord[]>(`/api/instances/${instanceId}/services`);
    return body.data;
  }

  async updateDeployment(
    id: number,
    payload: {
      deployment_url?: string;
      deployment_config?: Record<string, unknown>;
      region?: string;
    },
  ): Promise<void> {
    await this.patch(`/api/instances/${id}/deployment`, payload);
  }

  async updateInstanceService(
    instanceId: number,
    serviceId: number,
    payload: UpdateInstanceServicePayload,
  ): Promise<void> {
    await this.patch(`/api/instances/${instanceId}/services/${serviceId}`, payload);
  }

  private async get<T>(path: string): Promise<ApiResponse<T>> {
    return this.request<T>('GET', path);
  }

  private async patch<T>(path: string, body: unknown): Promise<ApiResponse<T>> {
    return this.request<T>('PATCH', path, body);
  }

  private async request<T>(
    method: string,
    path: string,
    body?: unknown,
    isRetry = false,
  ): Promise<ApiResponse<T>> {
    if (!this.token) await this.authenticate();

    const res = await fetch(`${this.baseUrl}${path}`, {
      method,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${this.token ?? ''}`,
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });

    if (res.status === 401 && !isRetry) {
      this.token = null;
      await this.authenticate();
      return this.request<T>(method, path, body, true);
    }

    if (!res.ok) {
      const text = await res.text();
      throw new Error(`${method} ${path} → ${res.status}: ${text}`);
    }

    return res.json() as Promise<ApiResponse<T>>;
  }
}
