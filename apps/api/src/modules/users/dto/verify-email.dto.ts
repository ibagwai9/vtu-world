import { IsString, Length, Matches } from 'class-validator';

export class VerifyEmailChangeDto {
  @IsString()
  @Length(6, 6, { message: 'OTP must be 6 digits' })
  @Matches(/^\d{6}$/, { message: 'OTP must be numeric' })
  code!: string;
}
