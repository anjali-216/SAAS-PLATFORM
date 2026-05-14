import { IsNumber, IsString, IsOptional, Min } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';

export class AddToCartDto {
  @ApiProperty({ example: 1 })
  @IsNumber()
  @Type(() => Number)
  productId: number;

  @ApiProperty({ example: 5, description: 'Seller (owner) of the product' })
  @IsNumber()
  @Type(() => Number)
  sellerId: number;

  @ApiProperty({ example: 'iPhone 15 Pro' })
  @IsString()
  productName: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  productImage?: string;

  @ApiProperty({ example: 999.99 })
  @IsNumber()
  @Min(0)
  @Type(() => Number)
  price: number;

  @ApiProperty({ example: 1, default: 1 })
  @IsOptional()
  @IsNumber()
  @Min(1)
  @Type(() => Number)
  quantity?: number = 1;
}
