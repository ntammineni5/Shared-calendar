import { IsString, IsEmail, IsDateString, IsOptional, IsObject } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CreateBookingDto {
  @ApiProperty()
  @IsString()
  bookingPageId: string;

  @ApiProperty()
  @IsDateString()
  startDateTime: string;

  @ApiProperty()
  @IsDateString()
  endDateTime: string;

  @ApiProperty()
  @IsString()
  guestName: string;

  @ApiProperty()
  @IsEmail()
  guestEmail: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  guestPhone?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  guestNotes?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  guestTimezone?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  idempotencyKey?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsObject()
  metadata?: any;
}
