import {
  IsString,
  IsNotEmpty,
  IsInt,
  Min,
  IsIn,
  IsOptional,
  Length,
  Matches,
} from 'class-validator';

export class ValidateRecipientDto {
  @IsIn(['airtime', 'data', 'cable', 'electricity', 'education'])
  serviceType!: 'airtime' | 'data' | 'cable' | 'electricity' | 'education';

  @IsString()
  @IsNotEmpty()
  identifier!: string;

  @IsOptional()
  @IsString()
  network?: string;
}

export class PurchaseDto {
  @IsIn(['airtime', 'data', 'cable', 'electricity', 'education'])
  serviceType!: 'airtime' | 'data' | 'cable' | 'electricity' | 'education';

  @IsString()
  @IsNotEmpty()
  recipient!: string;

  @IsInt()
  @Min(5000, { message: 'Minimum purchase is ₦50' })
  amountKobo!: number;

  @IsOptional()
  @IsString()
  network?: string;

  @IsOptional()
  @IsString()
  planId?: string;

  @IsString()
  @Length(4, 4, { message: 'PIN must be 4 digits' })
  @Matches(/^\d{4}$/)
  pin!: string;
}
