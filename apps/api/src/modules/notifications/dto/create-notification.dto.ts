import { IsEnum, IsNotEmpty, IsOptional, IsString } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export type NotificationType = 'info' | 'success' | 'warning' | 'error';

export class CreateNotificationDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  title!: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  body!: string;

  @ApiProperty({ enum: ['info', 'success', 'warning', 'error'], default: 'info' })
  @IsEnum(['info', 'success', 'warning', 'error'])
  type!: NotificationType;

  @ApiPropertyOptional({ description: 'Arbitrary key/value metadata' })
  @IsOptional()
  metadata?: Record<string, unknown>;
}
