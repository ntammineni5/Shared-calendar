import { IsString, IsOptional, IsDateString, IsEnum } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { BlockVisibility } from '@prisma/client';

export class CreateManualBlockDto {
  @ApiProperty()
  @IsString()
  title: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsDateString()
  startDateTime?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsDateString()
  endDateTime?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  recurrenceRule?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  timezone?: string;

  @ApiProperty({ enum: BlockVisibility, required: false })
  @IsOptional()
  @IsEnum(BlockVisibility)
  visibility?: BlockVisibility;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  category?: string;
}

export class UpdateManualBlockDto {
  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  title?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsDateString()
  startDateTime?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsDateString()
  endDateTime?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  recurrenceRule?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsEnum(BlockVisibility)
  visibility?: BlockVisibility;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  category?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  isActive?: boolean;
}
