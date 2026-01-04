import { IsEnum, IsString, MinLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { Weekday } from '@prisma/client';

export class CreateAvailabilityRuleDto {
  @ApiProperty({ enum: Weekday, example: Weekday.MONDAY })
  @IsEnum(Weekday)
  weekday: Weekday;

  @ApiProperty({ example: '09:00' })
  @IsString()
  @MinLength(5)
  startTime: string; // HH:MM

  @ApiProperty({ example: '17:00' })
  @IsString()
  @MinLength(5)
  endTime: string; // HH:MM
}
