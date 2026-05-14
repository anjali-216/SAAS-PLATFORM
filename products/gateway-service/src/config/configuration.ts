export default () => ({
  port: parseInt(process.env.PORT, 10) || 3000,
  services: {
    user: process.env.USER_SERVICE_URL || 'http://localhost:3001',
    marketplace: process.env.MARKETPLACE_SERVICE_URL || 'http://localhost:3002',
    order: process.env.ORDER_SERVICE_URL || 'http://localhost:3003',
  },
});
