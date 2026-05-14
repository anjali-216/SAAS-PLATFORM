import { IsOptional, IsString, IsNumber, Min } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { Type, Transform } from 'class-transformer';

export class QueryProductDto {
  @ApiProperty({ required: false }) @IsOptional() @IsString() search?: string;
  @ApiProperty({ required: false }) @IsOptional() @IsNumber() @Type(() => Number) categoryId?: number;
  @ApiProperty({ required: false }) @IsOptional() @IsNumber() @Min(0) @Type(() => Number) minPrice?: number;
  @ApiProperty({ required: false }) @IsOptional() @IsNumber() @Min(0) @Type(() => Number) maxPrice?: number;
  @ApiProperty({ required: false }) @IsOptional() @Transform(({ value }) => value === 'true' || value === true) isFeatured?: boolean;
  @ApiProperty({ required: false, default: 1 }) @IsOptional() @IsNumber() @Min(1) @Type(() => Number) page?: number = 1;
  @ApiProperty({ required: false, default: 20 }) @IsOptional() @IsNumber() @Min(1) @Type(() => Number) limit?: number = 20;
  @ApiProperty({ required: false, enum: ['price_asc', 'price_desc', 'newest'] }) @IsOptional() @IsString() sortBy?: string;
  @ApiProperty({ required: false }) @IsOptional() @IsNumber() @Type(() => Number) sellerId?: number;
  @ApiProperty({ required: false }) @IsOptional() @Transform(({ value }) => value === 'true' || value === true) showAll?: boolean;
}
