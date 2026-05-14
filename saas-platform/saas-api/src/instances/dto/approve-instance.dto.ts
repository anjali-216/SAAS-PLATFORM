import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsObject, IsOptional, IsString } from 'class-validator';

export class ApproveInstanceDto {
  @ApiPropertyOptional({ example: 'https://my-company.saas.local' })
  @IsOptional()
  @IsString()
  deployment_url?: string;

  @ApiPropertyOptional({ example: { cpu: '2', memory: '4Gi' } })
  @IsOptional()
  @IsObject()
  deployment_config?: Record<string, unknown>;
}
