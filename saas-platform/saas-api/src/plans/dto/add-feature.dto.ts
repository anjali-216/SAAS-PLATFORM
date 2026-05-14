import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';

export class AddFeatureDto {
  @ApiProperty({ example: 'custom_domain' })
  @IsString()
  @IsNotEmpty()
  feature_name!: string;

  @ApiProperty({ example: 'true' })
  @IsString()
  @IsNotEmpty()
  feature_value!: string;
}

