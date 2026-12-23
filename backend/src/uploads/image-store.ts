import {
  BadRequestException,
  Inject,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { v2 as cloudinary } from 'cloudinary';
import type { AppConfig } from '../config/env.js';

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

const startsWith = (file: Buffer, text: string, at = 0) =>
  file.toString('latin1', at, at + text.length) === text;

/** Looks at the bytes; the name and type sent by the browser can be anything. */
export const isImage = (file: Buffer) =>
  startsWith(file, '\x89PNG\r\n\x1a\n') ||
  startsWith(file, '\xff\xd8\xff') ||
  (startsWith(file, 'RIFF') && startsWith(file, 'WEBP', 8));

@Injectable()
export class ImageStore {
  private readonly logger = new Logger(ImageStore.name);

  constructor(@Inject(ConfigService) private readonly config: AppConfig) {}

  async save(file: Buffer): Promise<string> {
    if (!isImage(file)) {
      throw new BadRequestException('Picture must be a JPG, PNG or WebP file');
    }
    const credentials = {
      cloud_name: this.config.get('CLOUDINARY_NAME', { infer: true }),
      api_key: this.config.get('CLOUDINARY_API_KEY', { infer: true }),
      api_secret: this.config.get('CLOUDINARY_SECRET_KEY', { infer: true }),
    };
    if (!Object.values(credentials).every(Boolean)) {
      throw new ServiceUnavailableException('Picture upload is not set up yet');
    }

    return new Promise((resolve, reject) => {
      cloudinary.uploader
        .upload_stream(
          { ...credentials, folder: 'prescripto', resource_type: 'image' },
          (error, result) => {
            if (result) return resolve(result.secure_url);
            this.logger.error(`Cloudinary upload failed: ${error?.message}`);
            reject(
              new ServiceUnavailableException('Could not upload the picture'),
            );
          },
        )
        .end(file);
    });
  }
}
