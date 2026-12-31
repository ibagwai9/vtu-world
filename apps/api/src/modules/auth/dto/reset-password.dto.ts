import { IsString, Matches, MinLength, MaxLength, IsOptional, IsEmail } from 'class-validator';

const NIGERIAN_PHONE = /^(\+?234|0)[789][01]\d{8}$/;

export class ResetPasswordDto {
  @IsOptional()
  @IsString()
  @Matches(NIGERIAN_PHONE, { message: 'Enter a valid Nigerian phone number' })
  phone?: string;

  @IsOptional()
  @IsString()
  @IsEmail({}, { message: 'Enter a valid email address' })
  email?: string;

  @IsString()
  resetToken!: string;

  @IsString()
  @MinLength(8, { message: 'Password must be at least 8 characters' })
  @MaxLength(72)
  password!: string;
}
