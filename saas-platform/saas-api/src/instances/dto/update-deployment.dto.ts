import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsObject, IsOptional, IsString } from 'class-validator';

export class UpdateDeploymentDto {
  @ApiPropertyOptional({ example: 'https://my-company.saas.local' })
  @IsOptional()
  @IsString()
  deployment_url?: string;

  @ApiPropertyOptional({ example: { cpu: '2', memory: '4Gi', version: '1.2.0' } })
  @IsOptional()
  @IsObject()
  deployment_config?: Record<string, unknown>;

  @ApiPropertyOptional({ example: 'eu-west-1' })
  @IsOptional()
  @IsString()
  region?: string;
}
