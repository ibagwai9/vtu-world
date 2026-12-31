import { IsString, Matches, IsIn, Length, IsOptional, IsEmail } from 'class-validator';

const NIGERIAN_PHONE = /^(\+?234|0)[789][01]\d{8}$/;

export class OtpRequestDto {
  @IsOptional()
  @IsString()
  @Matches(NIGERIAN_PHONE, { message: 'Enter a valid Nigerian phone number' })
  phone?: string;

  @IsOptional()
  @IsString()
  @IsEmail({}, { message: 'Enter a valid email address' })
  email?: string;

  @IsIn(['register', 'login', 'reset_password'])
  purpose!: 'register' | 'login' | 'reset_password';
}

export class OtpVerifyDto {
  @IsOptional()
  @IsString()
  @Matches(NIGERIAN_PHONE, { message: 'Enter a valid Nigerian phone number' })
  phone?: string;

  @IsOptional()
  @IsString()
  @IsEmail({}, { message: 'Enter a valid email address' })
  email?: string;

  @IsString()
  @Length(6, 6, { message: 'OTP must be 6 digits' })
  @Matches(/^\d{6}$/, { message: 'OTP must be numeric' })
  code!: string;

  @IsIn(['register', 'login', 'reset_password'])
  purpose!: 'register' | 'login' | 'reset_password';
}
