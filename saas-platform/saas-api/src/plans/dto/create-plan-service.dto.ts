import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsInt,
  IsNotEmpty,
  IsObject,
  IsOptional,
  IsString,
  Max,
  Min,
} from 'class-validator';

export class CreatePlanServiceDto {
  @ApiProperty({ example: 'user-service', description: 'Unique service name within the plan' })
  @IsString()
  @IsNotEmpty()
  service_name!: string;

  @ApiProperty({ example: 'ghcr.io/my-org/user-service', description: 'Docker image (registry/image)' })
  @IsString()
  @IsNotEmpty()
  docker_image!: string;

  @ApiProperty({ example: 'v1.2.0', default: 'latest', description: 'Image tag / git tag' })
  @IsString()
  @IsNotEmpty()
  git_tag!: string;

  @ApiProperty({ example: 3001, description: 'Port the service listens on inside its container' })
  @IsInt()
  @Min(1024)
  @Max(65535)
  internal_port!: number;

  @ApiPropertyOptional({ example: 50051, description: 'gRPC port inside container (nullable)' })
  @IsOptional()
  @IsInt()
  @Min(1024)
  @Max(65535)
  grpc_port?: number;

  @ApiProperty({ example: true, description: 'Whether this service must always be deployed' })
  @IsBoolean()
  is_required!: boolean;

  @ApiPropertyOptional({
    description: 'JSON schema of env vars this service accepts. Each key is a var name.',
    example: {
      SMTP_HOST:       { type: 'string',  required: false, description: 'SMTP server hostname' },
      OAUTH_CLIENT_ID: { type: 'string',  required: false },
      MAX_WORKERS:     { type: 'number',  required: false, default: '4' },
    },
  })
  @IsOptional()
  @IsObject()
  environment_schema?: Record<string, unknown>;
}
