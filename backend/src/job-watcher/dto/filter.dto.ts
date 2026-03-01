import {
  IsString,
  IsOptional,
  IsBoolean,
  IsArray,
  IsEnum,
  IsInt,
  Min,
  Max,
} from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  WorkplaceType,
  VisaSponsorship,
  ExperienceLevel,
} from '@prisma/client';

export class UpsertFilterDto {
  @ApiPropertyOptional({ example: ['New York, NY', 'San Francisco, CA'] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  locations?: string[];

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  remoteOnly?: boolean;

  @ApiPropertyOptional({ enum: WorkplaceType })
  @IsOptional()
  @IsEnum(WorkplaceType)
  workplaceType?: WorkplaceType;

  @ApiPropertyOptional({ example: 80000 })
  @IsOptional()
  @IsInt()
  @Min(0)
  minSalary?: number;

  @ApiPropertyOptional({ example: 200000 })
  @IsOptional()
  @IsInt()
  @Min(0)
  maxSalary?: number;

  @ApiPropertyOptional({ example: 'USD' })
  @IsOptional()
  @IsString()
  currency?: string;

  @ApiPropertyOptional({ enum: ExperienceLevel })
  @IsOptional()
  @IsEnum(ExperienceLevel)
  experienceLevel?: ExperienceLevel;

  @ApiPropertyOptional({ enum: VisaSponsorship })
  @IsOptional()
  @IsEnum(VisaSponsorship)
  visaSponsorship?: VisaSponsorship;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  requireH1b?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isFullTime?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isPartTime?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isContract?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isInternship?: boolean;

  @ApiPropertyOptional({ example: ['Python', 'AWS', 'Kubernetes'] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  requiredSkills?: string[];

  @ApiPropertyOptional({ example: ['PHP', 'COBOL'] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  excludedSkills?: string[];

  @ApiPropertyOptional({ example: ['Bad Corp Inc'] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  excludedCompanies?: string[];

  @ApiPropertyOptional({ example: ['Google', 'Stripe', 'Airbnb'] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  targetCompanies?: string[];

  @ApiPropertyOptional({ example: 7, description: 'Only show jobs posted within N days (0 = any)' })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(90)
  postedWithinDays?: number;
}
