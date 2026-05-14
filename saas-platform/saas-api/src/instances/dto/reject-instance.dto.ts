import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';

export class RejectInstanceDto {
  @ApiProperty({ example: 'Requested subdomain is already reserved by another tenant' })
  @IsString()
  @IsNotEmpty()
  reason!: string;
}
