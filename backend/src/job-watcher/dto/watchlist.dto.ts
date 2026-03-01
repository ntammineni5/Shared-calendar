import {
  IsString,
  IsOptional,
  IsBoolean,
  IsArray,
  IsEnum,
  IsInt,
  Min,
  Max,
  ArrayMinSize,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { JobBoardSource } from '@prisma/client';

export class CreateWatchlistDto {
  @ApiProperty({ example: 'Senior Backend Engineer' })
  @IsString()
  name: string;

  @ApiPropertyOptional({ example: 'Looking for senior backend roles at startups' })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiProperty({ example: ['backend engineer', 'software engineer', 'node.js developer'] })
  @IsArray()
  @IsString({ each: true })
  @ArrayMinSize(1)
  keywords: string[];

  @ApiPropertyOptional({ enum: JobBoardSource, isArray: true })
  @IsOptional()
  @IsArray()
  @IsEnum(JobBoardSource, { each: true })
  sources?: JobBoardSource[];

  @ApiPropertyOptional({ example: true })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class UpdateWatchlistDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  name?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  keywords?: string[];

  @ApiPropertyOptional({ enum: JobBoardSource, isArray: true })
  @IsOptional()
  @IsArray()
  @IsEnum(JobBoardSource, { each: true })
  sources?: JobBoardSource[];

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
