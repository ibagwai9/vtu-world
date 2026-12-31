import { IsString, Length, Matches, IsOptional, IsIn } from 'class-validator';

export class SetPinDto {
  @IsString()
  @Length(4, 4, { message: 'PIN must be exactly 4 digits' })
  @Matches(/^\d{4}$/, { message: 'PIN must be numeric' })
  pin!: string;
}

export class ChangePinDto {
  @IsString()
  @Length(4, 4)
  @Matches(/^\d{4}$/)
  currentPin!: string;

  @IsString()
  @Length(4, 4, { message: 'New PIN must be exactly 4 digits' })
  @Matches(/^\d{4}$/, { message: 'PIN must be numeric' })
  newPin!: string;
}

export class VerifyPinDto {
  @IsString()
  @Length(4, 4, { message: 'PIN must be exactly 4 digits' })
  @Matches(/^\d{4}$/, { message: 'PIN must be numeric' })
  pin!: string;
}

export class RequestPinResetDto {
  @IsOptional()
  @IsIn(['sms', 'email'], { message: 'Channel must be sms or email' })
  channel?: 'sms' | 'email';
}

export class VerifyPinResetDto {
  @IsString()
  @Length(6, 6, { message: 'OTP must be 6 digits' })
  @Matches(/^\d{6}$/, { message: 'OTP must be numeric' })
  code!: string;
}

export class ResetPinDto {
  @IsString()
  pinResetToken!: string;

  @IsString()
  @Length(4, 4, { message: 'PIN must be exactly 4 digits' })
  @Matches(/^\d{4}$/, { message: 'PIN must be numeric' })
  pin!: string;
}
