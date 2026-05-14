export interface AgentConfig {
  port: number;
  saasApiUrl: string;
  adminEmail: string;
  adminPassword: string;
  pollIntervalMs: number;
  deployBasePath: string;
  platformMasterJwtSecret: string;
  dockerComposeCommand: string;
}

export default (): AgentConfig => ({
  port: parseInt(process.env.PORT ?? '3200', 10),
  saasApiUrl: process.env.SAAS_API_URL ?? 'http://saas-api:3000',
  adminEmail: process.env.ADMIN_EMAIL ?? 'admin@saas.local',
  adminPassword: process.env.ADMIN_PASSWORD ?? 'Admin@1234',
  pollIntervalMs: parseInt(process.env.POLL_INTERVAL_MS ?? '10000', 10),
  deployBasePath: process.env.DEPLOY_BASE_PATH ?? '/opt/saas-instances',
  platformMasterJwtSecret: process.env.PLATFORM_MASTER_JWT_SECRET ?? 'saas_master',
  dockerComposeCommand: process.env.DOCKER_COMPOSE_COMMAND ?? 'docker compose',
});
