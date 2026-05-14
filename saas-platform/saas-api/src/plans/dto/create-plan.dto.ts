import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsEnum,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Min,
  ValidateNested,
} from 'class-validator';

export class PlanFeatureDto {
  @ApiProperty({ example: 'storage' })
  @IsString()
  @IsNotEmpty()
  feature_name!: string;

  @ApiProperty({ example: '10GB' })
  @IsString()
  @IsNotEmpty()
  feature_value!: string;
}

export class CreatePlanDto {
  @ApiProperty({ example: 'Starter' })
  @IsString()
  @IsNotEmpty()
  name!: string;

  @ApiPropertyOptional({ example: 'For growing teams' })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiProperty({ example: 29 })
  @IsNumber()
  @Min(0)
  price!: number;

  @ApiProperty({ enum: ['MONTHLY', 'YEARLY', 'ONE_TIME'], default: 'MONTHLY' })
  @IsEnum(['MONTHLY', 'YEARLY', 'ONE_TIME'])
  billing_cycle!: 'MONTHLY' | 'YEARLY' | 'ONE_TIME';

  @ApiPropertyOptional({ type: [PlanFeatureDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => PlanFeatureDto)
  features?: PlanFeatureDto[];
}
