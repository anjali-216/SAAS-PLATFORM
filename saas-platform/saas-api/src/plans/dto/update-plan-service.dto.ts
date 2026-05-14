import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsInt, IsObject, IsOptional, IsString, Max, Min } from 'class-validator';

export class UpdatePlanServiceDto {
  @ApiPropertyOptional({ example: 'ghcr.io/my-org/user-service' })
  @IsOptional()
  @IsString()
  docker_image?: string;

  @ApiPropertyOptional({ example: 'v1.3.0' })
  @IsOptional()
  @IsString()
  git_tag?: string;

  @ApiPropertyOptional({ example: 3001 })
  @IsOptional()
  @IsInt()
  @Min(1024)
  @Max(65535)
  internal_port?: number;

  @ApiPropertyOptional({ example: 50051, nullable: true })
  @IsOptional()
  @IsInt()
  @Min(1024)
  @Max(65535)
  grpc_port?: number;

  @ApiPropertyOptional({ example: true })
  @IsOptional()
  @IsBoolean()
  is_required?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsObject()
  environment_schema?: Record<string, unknown>;
}
