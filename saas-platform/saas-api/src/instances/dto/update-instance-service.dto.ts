import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional, IsString } from 'class-validator';

const VALID_STATUSES = [
  'PENDING', 'PROVISIONING', 'STARTING', 'RUNNING', 'UNHEALTHY', 'STOPPED', 'FAILED', 'TERMINATED',
] as const;

export class UpdateInstanceServiceDto {
  @ApiPropertyOptional({ enum: VALID_STATUSES })
  @IsOptional()
  @IsIn(VALID_STATUSES)
  status?: string;

  @ApiPropertyOptional({ example: '/opt/saas-instances/instance_4' })
  @IsOptional()
  @IsString()
  deployment_path?: string;

  @ApiPropertyOptional({ example: 'https://alice-starter.saas.internal' })
  @IsOptional()
  @IsString()
  service_url?: string;

  @ApiPropertyOptional({ example: 'inst4_api' })
  @IsOptional()
  @IsString()
  container_name?: string;

  @ApiPropertyOptional({ example: 'healthy' })
  @IsOptional()
  @IsString()
  health_status?: string;
}
