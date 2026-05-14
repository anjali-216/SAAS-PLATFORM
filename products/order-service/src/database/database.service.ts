import { Injectable, OnModuleInit, OnModuleDestroy, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as mysql from 'mysql2/promise';

@Injectable()
export class DatabaseService implements OnModuleInit, OnModuleDestroy {
  private pool: mysql.Pool;
  private readonly logger = new Logger(DatabaseService.name);

  constructor(private configService: ConfigService) {}

  async onModuleInit() {
    this.pool = mysql.createPool({
      host: this.configService.get('database.host'),
      port: this.configService.get('database.port'),
      user: this.configService.get('database.user'),
      password: this.configService.get('database.password'),
      database: this.configService.get('database.name'),
      waitForConnections: true,
      connectionLimit: 10,
      queueLimit: 0,
    });
    await this.initializeDatabase();
    this.logger.log('Database connected');
  }

  async onModuleDestroy() { await this.pool?.end(); }

  async query<T = any>(sql: string, params?: any[]): Promise<T[]> {
    const [rows] = await this.pool.query(sql, params);
    return rows as T[];
  }

  async queryOne<T = any>(sql: string, params?: any[]): Promise<T | null> {
    const rows = await this.query<T>(sql, params);
    return rows[0] || null;
  }

  async execute(sql: string, params?: any[]): Promise<mysql.ResultSetHeader> {
    const [result] = await this.pool.execute(sql, params);
    return result as mysql.ResultSetHeader;
  }

  private async colExists(table: string, col: string): Promise<boolean> {
    const rows = await this.query(
      `SELECT COLUMN_NAME FROM information_schema.COLUMNS
       WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?`,
      [table, col],
    );
    return rows.length > 0;
  }

  private async initializeDatabase() {
    await this.pool.query(`
      CREATE TABLE IF NOT EXISTS carts (
        id INT PRIMARY KEY AUTO_INCREMENT,
        user_id INT NOT NULL UNIQUE,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      )
    `);
    await this.pool.query(`
      CREATE TABLE IF NOT EXISTS cart_items (
        id INT PRIMARY KEY AUTO_INCREMENT,
        cart_id INT NOT NULL,
        product_id INT NOT NULL,
        seller_id INT NOT NULL DEFAULT 0,
        product_name VARCHAR(255) NOT NULL,
        product_image VARCHAR(500),
        price DECIMAL(10,2) NOT NULL,
        quantity INT NOT NULL DEFAULT 1,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        FOREIGN KEY (cart_id) REFERENCES carts(id) ON DELETE CASCADE,
        UNIQUE KEY unique_cart_product (cart_id, product_id)
      )
    `);
    if (!(await this.colExists('cart_items', 'seller_id'))) {
      await this.pool.query(`ALTER TABLE cart_items ADD COLUMN seller_id INT NOT NULL DEFAULT 0 AFTER product_id`);
    }

    await this.pool.query(`
      CREATE TABLE IF NOT EXISTS orders (
        id INT PRIMARY KEY AUTO_INCREMENT,
        user_id INT NOT NULL,
        seller_id INT NOT NULL DEFAULT 0,
        seller_name VARCHAR(255) NOT NULL DEFAULT '',
        order_number VARCHAR(50) UNIQUE NOT NULL,
        status VARCHAR(30) NOT NULL DEFAULT 'PENDING_APPROVAL',
        payment_status VARCHAR(20) NOT NULL DEFAULT 'authorized',
        rejection_reason TEXT NULL,
        status_history JSON,
        subtotal DECIMAL(10,2) NOT NULL DEFAULT 0,
        shipping_fee DECIMAL(10,2) NOT NULL DEFAULT 0,
        total DECIMAL(10,2) NOT NULL DEFAULT 0,
        shipping_address JSON,
        notes TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      )
    `);
    await this.pool.query(`
      CREATE TABLE IF NOT EXISTS order_items (
        id INT PRIMARY KEY AUTO_INCREMENT,
        order_id INT NOT NULL,
        product_id INT NOT NULL,
        product_name VARCHAR(255) NOT NULL,
        product_image VARCHAR(500),
        price DECIMAL(10,2) NOT NULL,
        quantity INT NOT NULL,
        subtotal DECIMAL(10,2) NOT NULL,
        FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE
      )
    `);

    // Runtime migrations for orders table
    const migrations: Array<[string, string]> = [
      ['seller_id',         'ALTER TABLE orders ADD COLUMN seller_id INT NOT NULL DEFAULT 0 AFTER user_id'],
      ['seller_name',       'ALTER TABLE orders ADD COLUMN seller_name VARCHAR(255) NOT NULL DEFAULT \'\' AFTER seller_id'],
      ['payment_status',    'ALTER TABLE orders ADD COLUMN payment_status VARCHAR(20) NOT NULL DEFAULT \'authorized\' AFTER status'],
      ['rejection_reason',  'ALTER TABLE orders ADD COLUMN rejection_reason TEXT NULL AFTER payment_status'],
      ['status_history',    'ALTER TABLE orders ADD COLUMN status_history JSON AFTER rejection_reason'],
    ];
    for (const [col, sql] of migrations) {
      if (!(await this.colExists('orders', col))) {
        await this.pool.query(sql);
      }
    }
    // Widen status column if it's still the old ENUM
    await this.pool.query(
      `ALTER TABLE orders MODIFY COLUMN status VARCHAR(30) NOT NULL DEFAULT 'PENDING_APPROVAL'`,
    ).catch(() => {});

    this.logger.log('Tables initialized');
  }
}
