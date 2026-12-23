import {
  IsEmail,
  IsIn,
  IsNotEmpty,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';
import { NormalizeEmail, Trim } from '../common/transforms.js';

export class LoginDto {
  @NormalizeEmail()
  @IsEmail({}, { message: 'Please enter a valid email' })
  email: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(72)
  password: string;
}

export class RegisterDto {
  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name: string;

  @NormalizeEmail()
  @IsEmail({}, { message: 'Please enter a valid email' })
  email: string;

  // bcrypt ignores everything after 72 bytes
  @IsString()
  @MinLength(8, { message: 'Password must be at least 8 characters' })
  @MaxLength(72)
  password: string;
}

export class ForgotPasswordDto {
  @NormalizeEmail()
  @IsEmail({}, { message: 'Please enter a valid email' })
  email: string;

  @IsIn(['patient', 'doctor'])
  account: 'patient' | 'doctor';
}

export class EmailTokenDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  token: string;
}

export class ResetPasswordDto extends EmailTokenDto {
  @IsString()
  @MinLength(8, { message: 'Password must be at least 8 characters' })
  @MaxLength(72)
  password: string;
}

export class StaffLoginDto extends LoginDto {
  @IsIn(['admin', 'doctor'])
  role: 'admin' | 'doctor';
}
