export default () => ({
  port: parseInt(process.env.PORT, 10) || 3003,
  database: {
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT, 10) || 3306,
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    name: process.env.DB_NAME || 'order_service_db',
  },
  jwt: { secret: process.env.JWT_SECRET || 'secret' },
  marketplace: { dbName: process.env.MARKETPLACE_DB_NAME || 'marketplace_db' },
});
