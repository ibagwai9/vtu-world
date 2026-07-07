import { IsString, IsNotEmpty, Matches, IsIn, Length } from 'class-validator';

const NIGERIAN_PHONE = /^(\+?234|0)[789][01]\d{8}$/;

export class OtpRequestDto {
  @IsString()
  @Matches(NIGERIAN_PHONE, { message: 'Enter a valid Nigerian phone number' })
  phone!: string;

  @IsIn(['register', 'login', 'reset_password'])
  purpose!: 'register' | 'login' | 'reset_password';
}

export class OtpVerifyDto {
  @IsString()
  @Matches(NIGERIAN_PHONE, { message: 'Enter a valid Nigerian phone number' })
  phone!: string;

  @IsString()
  @Length(6, 6, { message: 'OTP must be 6 digits' })
  @Matches(/^\d{6}$/, { message: 'OTP must be numeric' })
  code!: string;

  @IsIn(['register', 'login', 'reset_password'])
  purpose!: 'register' | 'login' | 'reset_password';
}
