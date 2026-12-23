import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsEmail,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Max,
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
export class CreateDoctorDto {
  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name: string;

  @NormalizeEmail()
  @IsEmail({}, { message: 'Please enter a valid email' })
  email: string;

  @IsString()
  @MinLength(8, { message: 'Password must be at least 8 characters' })
  @MaxLength(72)
  password: string;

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
}
