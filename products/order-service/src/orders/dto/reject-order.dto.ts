import { IsString, IsOptional, MaxLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class RejectOrderDto {
  @ApiProperty({ required: false, example: 'Item out of stock' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  reason?: string;
}
