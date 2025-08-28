import { ApiProperty } from '@nestjs/swagger';
import {
  IsNotEmpty,
  IsString,
  Min,
  IsNumber,
  IsOptional,
  IsBoolean,
} from 'class-validator';

export class CreateProductDto {
  @ApiProperty({ example: 'Camiseta' })
  @IsNotEmpty()
  @IsString()
  name: String;

  @ApiProperty({ example: 'La camiseta es grande, color azul y muy bonita' })
  @IsNotEmpty()
  @IsString()
  description: string;

  @ApiProperty({ example: 120.0 })
  @IsNumber()
  @Min(0.01, { message: 'El precio debe ser mayor a 0' })
  price: number;

  @ApiProperty({ example: 'MXN' })
  @IsOptional()
  @IsString()
  currency?: string = 'MXN';

  @ApiProperty({ example: 'Ropa' })
  @IsOptional()
  @IsString()
  category?: string;

  @ApiProperty({ example: true })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean = true;
}
