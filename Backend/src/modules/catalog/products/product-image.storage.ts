import { randomUUID } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { extname, resolve } from 'node:path';
import { diskStorage } from 'multer';
import type { Request } from 'express';
import type { AuthUser } from '../../../common/interfaces/auth-user.interface.js';

export const PRODUCT_IMAGE_DIRECTORY = resolve(
  process.env.PRODUCT_IMAGE_DIR ?? 'uploads/product-images',
);
mkdirSync(PRODUCT_IMAGE_DIRECTORY, { recursive: true, mode: 0o700 });

const extensions: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

export const productImageUpload = {
  storage: diskStorage({
    destination: (
      request: Request,
      _file: Express.Multer.File,
      callback: (error: Error | null, destination: string) => void,
    ) => {
      const businessId = (request.user as unknown as AuthUser | undefined)
        ?.businessId;
      if (!businessId)
        return callback(new Error('Business context is required'), '');
      const directory = resolve(PRODUCT_IMAGE_DIRECTORY, businessId);
      mkdirSync(directory, { recursive: true, mode: 0o700 });
      callback(null, directory);
    },
    filename: (
      _request: Request,
      file: Express.Multer.File,
      callback: (error: Error | null, filename: string) => void,
    ) =>
      callback(
        null,
        `${randomUUID()}${extensions[file.mimetype] ?? extname(file.originalname).toLowerCase()}`,
      ),
  }),
  limits: { fileSize: 4 * 1024 * 1024, files: 1 },
  fileFilter: (
    _request: Request,
    file: Express.Multer.File,
    callback: (error: Error | null, accept: boolean) => void,
  ) => {
    const accepted = Object.hasOwn(extensions, file.mimetype);
    callback(
      accepted
        ? null
        : new Error('Only JPG, PNG and WebP product images are accepted'),
      accepted,
    );
  },
};

export type ProductImageFile = {
  path: string;
  mimetype: string;
  size: number;
  filename: string;
};
