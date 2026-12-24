import {
  IsArray,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Length,
  Matches,
  Min,
  ValidateNested,
  ArrayMinSize,
  ArrayMaxSize,
  IsNotEmpty,
  IsBoolean,
} from 'class-validator';
import { Type } from 'class-transformer';

export class BulkBatchRowDto {
  @IsString()
  @Matches(/^[A-Za-z0-9-]{1,64}$/, { message: 'Invalid row id' })
  rowId!: string;

  @IsString()
  @IsNotEmpty()
  recipient!: string;

  @IsOptional()
  @IsString()
  network?: string;

  @IsOptional()
  @IsString()
  planId?: string;

  @IsOptional()
  @IsString()
  bundle?: string;

  @IsInt()
  @Min(0)
  amountKobo!: number;

  @IsOptional()
  @IsInt()
  sourceRow?: number;
}

export class CreateBulkBatchDto {
  @IsString()
  @Matches(/^[A-Za-z0-9-]{4,40}$/, { message: 'Invalid batch id' })
  batchId!: string;

  @IsIn(['data', 'airtime'])
  serviceType!: 'data' | 'airtime';

  /** Re-run a past batch with the same batch id and row ids. */
  @IsOptional()
  @IsBoolean()
  repeat?: boolean;

  @IsString()
  @Length(4, 4, { message: 'PIN must be 4 digits' })
  @Matches(/^\d{4}$/)
  pin!: string;

  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(1000)
  @ValidateNested({ each: true })
  @Type(() => BulkBatchRowDto)
  rows!: BulkBatchRowDto[];
}

export class RetryBulkBatchDto {
  @IsString()
  @Length(4, 4, { message: 'PIN must be 4 digits' })
  @Matches(/^\d{4}$/)
  pin!: string;
}
