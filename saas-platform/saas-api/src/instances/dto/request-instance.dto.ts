import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsNotEmpty, IsNumber, IsObject, IsOptional, IsString, Matches } from 'class-validator';

export class RequestInstanceDto {
  @ApiProperty({ example: 1, description: 'ID of the plan to subscribe to' })
  @IsNumber()
  plan_id!: number;

  @ApiProperty({
    example: 'my-company',
    description: 'Desired subdomain — lowercase alphanumeric and hyphens only',
  })
  @IsString()
  @IsNotEmpty()
  @Matches(/^[a-z0-9-]+$/, { message: 'subdomain must be lowercase alphanumeric and hyphens only' })
  subdomain!: string;

  @ApiPropertyOptional({ example: 'us-east-1' })
  @IsOptional()
  @IsString()
  region?: string;

  @ApiPropertyOptional({
    description: 'Tenant-supplied env vars (stored under env key). Protected platform keys are stripped at deploy time.',
    example: { env: { SMTP_HOST: 'smtp.gmail.com', MAX_WORKERS: '4' } },
  })
  @IsOptional()
  @IsObject()
  deployment_config?: Record<string, unknown>;
}
