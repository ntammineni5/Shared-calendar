import { IsString, IsOptional, IsBoolean, IsInt, Min, Matches } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

export class UpsertNotificationPreferenceDto {
  @ApiPropertyOptional({ example: '09:00', description: 'Daily digest time in HH:MM 24-hour format' })
  @IsOptional()
  @IsString()
  @Matches(/^([01]\d|2[0-3]):([0-5]\d)$/, { message: 'digestTime must be in HH:MM format' })
  digestTime?: string;

  @ApiPropertyOptional({ example: 'America/New_York' })
  @IsOptional()
  @IsString()
  timezone?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  emailEnabled?: boolean;

  @ApiPropertyOptional({ example: 'alerts@myemail.com' })
  @IsOptional()
  @IsString()
  digestEmail?: string;

  @ApiPropertyOptional({ example: 'DAILY', enum: ['DAILY', 'WEEKDAYS', 'WEEKLY'] })
  @IsOptional()
  @IsString()
  frequency?: string;

  @ApiPropertyOptional({ example: 1, description: 'Minimum new jobs before sending digest' })
  @IsOptional()
  @IsInt()
  @Min(0)
  minNewJobs?: number;
}
