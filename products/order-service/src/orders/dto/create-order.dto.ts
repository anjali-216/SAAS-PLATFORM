import { IsString, IsOptional, ValidateNested, IsNumber, Min } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';

export class ShippingAddressDto {
  @ApiProperty({ example: '123 Main St' }) @IsString() street: string;
  @ApiProperty({ example: 'Mumbai' }) @IsString() city: string;
  @ApiProperty({ example: 'Maharashtra' }) @IsString() state: string;
  @ApiProperty({ example: '400001' }) @IsString() postalCode: string;
  @ApiProperty({ example: 'India' }) @IsString() country: string;
}

export class CreateOrderDto {
  @ApiProperty({ type: ShippingAddressDto })
  @ValidateNested()
  @Type(() => ShippingAddressDto)
  shippingAddress: ShippingAddressDto;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  notes?: string;

  @ApiProperty({ required: false, default: 0 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Type(() => Number)
  shippingFee?: number;
}
