import { Transform, Type } from 'class-transformer';
import {
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsDivisibleBy,
  IsEmail,
  IsIn,
  IsInt,
  IsISO8601,
  IsNotEmpty,
  IsOptional,
  IsString,
  Max,
  Matches,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { SPECIALITIES } from '../common/specialities.js';
import { NormalizeEmail, Trim } from '../common/transforms.js';

export class DoctorsQuery {
  @IsOptional()
  @IsString()
  speciality?: string;
}

// Arrives as multipart form data, so numbers start out as strings.
class DoctorFields {
  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name: string;

  @NormalizeEmail()
  @IsEmail({}, { message: 'Please enter a valid email' })
  email: string;

  @IsIn(SPECIALITIES)
  speciality: string;

  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  degree: string;

  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  experience: string;

  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(3000)
  about: string;

  @Type(() => Number)
  @IsInt({ message: 'Fees must be a whole number' })
  @Min(1)
  @Max(1_000_000)
  fees: number;

  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  addressLine1: string;

  @Trim()
  @IsString()
  @MaxLength(200)
  addressLine2: string = '';
}

export class CreateDoctorDto extends DoctorFields {
  @IsString()
  @MinLength(8, { message: 'Password must be at least 8 characters' })
  @MaxLength(72)
  password: string;
}

export class UpdateDoctorDto extends DoctorFields {
  /** Left empty in the form to keep the current one */
  @Transform(({ value }: { value: unknown }) => value || undefined)
  @IsOptional()
  @IsString()
  @MinLength(8, { message: 'Password must be at least 8 characters' })
  @MaxLength(72)
  password?: string;
}

export class DayOffDto {
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  @IsISO8601({ strict: true })
  date: string;
}

export class AvailabilityDto {
  @IsBoolean()
  available: boolean;
}

export class UpdateDoctorProfileDto {
  @IsBoolean()
  available: boolean;

  @IsInt({ message: 'Fees must be a whole number' })
  @Min(1)
  @Max(1_000_000)
  fees: number;

  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(3000)
  about: string;

  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  addressLine1: string;

  @Trim()
  @IsString()
  @MaxLength(200)
  addressLine2: string;

  @IsInt()
  @Min(0)
  @Max(24 * 60)
  @IsDivisibleBy(30)
  opensAt: number;

  @IsInt()
  @Min(0)
  @Max(24 * 60)
  @IsDivisibleBy(30)
  closesAt: number;

  @IsArray()
  @ArrayUnique()
  @IsInt({ each: true })
  @Min(0, { each: true })
  @Max(6, { each: true })
  workDays: number[];
}
