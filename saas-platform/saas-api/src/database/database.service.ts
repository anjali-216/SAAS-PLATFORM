import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcrypt';
import {
  type ExecuteValues,
  Pool,
  PoolConnection,
  QueryResult,
  ResultSetHeader,
  RowDataPacket,
  createPool,
} from 'mysql2/promise';
import { AppConfig } from '../config/configuration';

@Injectable()
export class DatabaseService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(DatabaseService.name);
  private pool!: Pool;

  constructor(private readonly configService: ConfigService<AppConfig, true>) {}

  async onModuleInit(): Promise<void> {
    const dbConfig = this.configService.get('database', { infer: true });

    this.pool = createPool({
      host: dbConfig.host,
      port: dbConfig.port,
      user: dbConfig.user,
      password: dbConfig.password,
      database: dbConfig.name,
      waitForConnections: true,
      connectionLimit: 10,
      queueLimit: 0,
      enableKeepAlive: true,
      keepAliveInitialDelay: 0,
    });

    await this.testConnection();
    await this.initSchema();
    await this.bootstrapAdmin();
    await this.bootstrapPlans();
  }

  async onModuleDestroy(): Promise<void> {
    if (this.pool) {
      await this.pool.end();
      this.logger.log('Database pool closed');
    }
  }

  private async testConnection(): Promise<void> {
    let connection: PoolConnection | undefined;
    try {
      connection = await this.pool.getConnection();
      await connection.ping();
      this.logger.log('Database connection established successfully');
    } catch (error) {
      this.logger.error('Failed to connect to database', error);
      throw error;
    } finally {
      connection?.release();
    }
  }

  private async initSchema(): Promise<void> {
    const usersTable = `
      CREATE TABLE IF NOT EXISTS users (
        id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
        email VARCHAR(255) NOT NULL UNIQUE,
        password VARCHAR(255) NOT NULL,
        first_name VARCHAR(100) NOT NULL DEFAULT '',
        last_name VARCHAR(100) NOT NULL DEFAULT '',
        role ENUM('ADMIN','TENANT') NOT NULL DEFAULT 'TENANT',
        is_active TINYINT(1) NOT NULL DEFAULT 1,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        INDEX idx_email (email),
        INDEX idx_role (role)
      )
    `;

    const refreshTokensTable = `
      CREATE TABLE IF NOT EXISTS refresh_tokens (
        id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
        user_id INT UNSIGNED NOT NULL,
        token_hash VARCHAR(255) NOT NULL,
        expires_at TIMESTAMP NOT NULL,
        revoked TINYINT(1) NOT NULL DEFAULT 0,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
        INDEX idx_token_hash (token_hash),
        INDEX idx_user_id (user_id)
      )
    `;

    const plansTable = `
      CREATE TABLE IF NOT EXISTS plans (
        id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
        name VARCHAR(100) NOT NULL,
        description TEXT,
        price DECIMAL(10,2) NOT NULL DEFAULT 0.00,
        billing_cycle ENUM('MONTHLY','YEARLY','ONE_TIME') NOT NULL DEFAULT 'MONTHLY',
        is_active TINYINT(1) NOT NULL DEFAULT 1,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        INDEX idx_is_active (is_active)
      )
    `;

    const planFeaturesTable = `
      CREATE TABLE IF NOT EXISTS plan_features (
        id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
        plan_id INT UNSIGNED NOT NULL,
        feature_name VARCHAR(100) NOT NULL,
        feature_value VARCHAR(255) NOT NULL,
        FOREIGN KEY (plan_id) REFERENCES plans(id) ON DELETE CASCADE,
        INDEX idx_plan_id (plan_id)
      )
    `;

    const planServicesTable = `
      CREATE TABLE IF NOT EXISTS plan_services (
        id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
        plan_id INT UNSIGNED NOT NULL,
        service_name VARCHAR(100) NOT NULL,
        docker_image VARCHAR(500) NOT NULL,
        git_tag VARCHAR(100) NOT NULL DEFAULT 'latest',
        internal_port SMALLINT UNSIGNED NOT NULL,
        grpc_port SMALLINT UNSIGNED NULL,
        is_required TINYINT(1) NOT NULL DEFAULT 1,
        environment_schema JSON,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (plan_id) REFERENCES plans(id) ON DELETE CASCADE,
        UNIQUE KEY uq_plan_service (plan_id, service_name),
        INDEX idx_plan_id (plan_id)
      )
    `;

    const instancesTable = `
      CREATE TABLE IF NOT EXISTS instances (
        id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
        tenant_id INT UNSIGNED NOT NULL,
        plan_id INT UNSIGNED NOT NULL,
        status ENUM('PENDING','ACTIVE','REJECTED','SUSPENDED','TERMINATED') NOT NULL DEFAULT 'PENDING',
        subdomain VARCHAR(100),
        region VARCHAR(50),
        deployment_url VARCHAR(500),
        deployment_config JSON,
        rejection_reason TEXT,
        requested_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        approved_at TIMESTAMP NULL,
        rejected_at TIMESTAMP NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        FOREIGN KEY (tenant_id) REFERENCES users(id) ON DELETE CASCADE,
        FOREIGN KEY (plan_id) REFERENCES plans(id),
        INDEX idx_tenant_id (tenant_id),
        INDEX idx_status (status),
        INDEX idx_subdomain (subdomain)
      )
    `;

    const instanceServicesTable = `
      CREATE TABLE IF NOT EXISTS instance_services (
        id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
        instance_id INT UNSIGNED NOT NULL,
        service_name VARCHAR(100) NOT NULL,
        docker_image VARCHAR(500) NOT NULL,
        git_tag VARCHAR(100) NOT NULL DEFAULT 'latest',
        host_port INT UNSIGNED NOT NULL,
        grpc_host_port INT UNSIGNED NULL,
        internal_port SMALLINT UNSIGNED NOT NULL DEFAULT 3000,
        grpc_internal_port SMALLINT UNSIGNED NULL,
        status ENUM('PENDING','PROVISIONING','STARTING','RUNNING','UNHEALTHY','STOPPED','FAILED','TERMINATED') NOT NULL DEFAULT 'PENDING',
        deployment_path VARCHAR(500) NULL,
        service_url VARCHAR(500) NULL,
        container_name VARCHAR(100) NULL,
        health_status VARCHAR(50) NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        FOREIGN KEY (instance_id) REFERENCES instances(id) ON DELETE CASCADE,
        UNIQUE KEY uq_instance_service (instance_id, service_name),
        UNIQUE KEY uq_host_port (host_port),
        INDEX idx_instance_id (instance_id),
        INDEX idx_status (status)
      )
    `;

    await this.pool.execute(usersTable);
    await this.pool.execute(refreshTokensTable);
    await this.pool.execute(plansTable);
    await this.pool.execute(planFeaturesTable);
    await this.pool.execute(planServicesTable);
    await this.pool.execute(instancesTable);
    await this.pool.execute(instanceServicesTable);
    await this.migrateInstanceServicesSchema();
    this.logger.log('Database schema initialized');
  }

  // Adds columns/enum values introduced after the initial schema release.
  // Each statement is idempotent — safe to run on every startup.
  private async migrateInstanceServicesSchema(): Promise<void> {
    const addColumn = async (sql: string): Promise<void> => {
      try {
        await this.pool.execute(sql);
      } catch (e: unknown) {
        if ((e as { code?: string }).code === 'ER_DUP_FIELDNAME') return;
        throw e;
      }
    };

    await addColumn(
      'ALTER TABLE instance_services ADD COLUMN internal_port SMALLINT UNSIGNED NOT NULL DEFAULT 3000',
    );
    await addColumn(
      'ALTER TABLE instance_services ADD COLUMN grpc_internal_port SMALLINT UNSIGNED NULL',
    );
    // Extend status enum to include STARTING — MODIFY COLUMN is idempotent in MySQL 8
    await this.pool.execute(
      `ALTER TABLE instance_services
       MODIFY COLUMN status
         ENUM('PENDING','PROVISIONING','STARTING','RUNNING','UNHEALTHY','STOPPED','FAILED','TERMINATED')
         NOT NULL DEFAULT 'PENDING'`,
    );
  }

  private async bootstrapAdmin(): Promise<void> {
    const adminConfig = this.configService.get('admin', { infer: true });

    const [rows] = await this.pool.query<RowDataPacket[]>(
      "SELECT id FROM users WHERE role = 'ADMIN' LIMIT 1",
    );

    if (rows.length > 0) {
      this.logger.log('Admin user already exists, skipping bootstrap');
      return;
    }

    const hashedPassword = await bcrypt.hash(adminConfig.password, 12);

    await this.pool.execute(
      `INSERT INTO users (email, password, first_name, last_name, role, is_active)
       VALUES (?, ?, ?, ?, 'ADMIN', 1)`,
      [adminConfig.email, hashedPassword, 'System', 'Admin'],
    );

    this.logger.log(`Admin user bootstrapped: ${adminConfig.email}`);
  }

  private async bootstrapPlans(): Promise<void> {
    const [rows] = await this.pool.query<RowDataPacket[]>(
      'SELECT id FROM plans LIMIT 1',
    );

    if (rows.length > 0) {
      this.logger.log('Plans already seeded, skipping');
      return;
    }

    const plans: Array<{
      name: string;
      description: string;
      price: number;
      cycle: string;
      features: Array<{ name: string; value: string }>;
    }> = [
      {
        name: 'Free', description: 'Get started at no cost', price: 0, cycle: 'MONTHLY',
        features: [
          { name: 'services', value: '1' },
          { name: 'storage', value: '1GB' },
          { name: 'support', value: 'Community' },
          { name: 'deployments_per_month', value: '5' },
        ],
      },
      {
        name: 'Starter', description: 'For growing teams', price: 29, cycle: 'MONTHLY',
        features: [
          { name: 'services', value: '3' },
          { name: 'storage', value: '10GB' },
          { name: 'support', value: 'Email' },
          { name: 'deployments_per_month', value: '50' },
          { name: 'custom_domain', value: 'true' },
        ],
      },
      {
        name: 'Pro', description: 'For scaling businesses', price: 99, cycle: 'MONTHLY',
        features: [
          { name: 'services', value: '10' },
          { name: 'storage', value: '50GB' },
          { name: 'support', value: 'Priority' },
          { name: 'deployments_per_month', value: 'unlimited' },
          { name: 'custom_domain', value: 'true' },
          { name: 'sla', value: '99.9%' },
        ],
      },
      {
        name: 'Enterprise', description: 'Tailored for large organizations', price: 299, cycle: 'MONTHLY',
        features: [
          { name: 'services', value: 'unlimited' },
          { name: 'storage', value: '500GB' },
          { name: 'support', value: 'Dedicated' },
          { name: 'deployments_per_month', value: 'unlimited' },
          { name: 'custom_domain', value: 'true' },
          { name: 'sla', value: '99.99%' },
          { name: 'sso', value: 'true' },
          { name: 'audit_logs', value: 'true' },
        ],
      },
    ];

    for (const plan of plans) {
      const [result] = await this.pool.execute<ResultSetHeader>(
        'INSERT INTO plans (name, description, price, billing_cycle) VALUES (?, ?, ?, ?)',
        [plan.name, plan.description, plan.price, plan.cycle],
      );
      const planId = result.insertId;

      for (const feature of plan.features) {
        await this.pool.execute(
          'INSERT INTO plan_features (plan_id, feature_name, feature_value) VALUES (?, ?, ?)',
          [planId, feature.name, feature.value],
        );
      }
    }

    this.logger.log('Plans seeded: Free ($0), Starter ($29), Pro ($99), Enterprise ($299)');
  }

  async query<T extends RowDataPacket[]>(
    sql: string,
    params?: unknown[],
  ): Promise<[T, unknown]> {
    return this.pool.query<T>(sql, params);
  }

  async execute<T extends QueryResult>(
    sql: string,
    params?: unknown[],
  ): Promise<[T, unknown]> {
    return this.pool.execute<T>(sql, params as ExecuteValues) as Promise<[T, unknown]>;
  }

  async executeInsert(sql: string, params?: unknown[]): Promise<ResultSetHeader> {
    const [result] = await this.pool.execute<ResultSetHeader>(sql, params as ExecuteValues);
    return result;
  }
}
