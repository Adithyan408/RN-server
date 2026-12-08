import crypto from 'crypto';
import type { Request } from 'express';
import multer from 'multer';
import { CloudinaryStorage } from 'multer-storage-cloudinary';
import path from 'path';
import cloudinary from '../config/cloudinary.js';
import { HttpStatus } from '../shared/constants/httpStatus.js';
import {
  ALLOWED_IMAGE_FORMATS,
  ALLOWED_IMAGE_REGEX,
  CLOUDINARY_UPLOAD_FOLDER,
} from '../shared/constants/upload.js';
import { AppError } from '../shared/errors/AppError.js';

const sanitizeFileBase = (filename: string): string => {
  const parsed = path.parse(filename).name.replace(/[^a-zA-Z0-9_-]/g, '_');
  return parsed.slice(0, 60) || 'image';
};

const storage = new CloudinaryStorage({
  cloudinary,
  params: async (_req: Request, file: Express.Multer.File) => ({
    folder: CLOUDINARY_UPLOAD_FOLDER,
    allowed_formats: [...ALLOWED_IMAGE_FORMATS],
    public_id: `${Date.now()}-${crypto.randomUUID().slice(0, 8)}-${sanitizeFileBase(file.originalname)}`,
  }),
});

const fileFilter = (
  _req: Request,
  file: Express.Multer.File,
  cb: multer.FileFilterCallback,
): void => {
  const mime = ALLOWED_IMAGE_REGEX.test(file.mimetype.toLowerCase());
  const extRaw = path.extname(file.originalname).toLowerCase();
  const extValid = !extRaw || ALLOWED_IMAGE_REGEX.test(extRaw);

  if (mime && extValid) {
    cb(null, true);
  } else {
    cb(new AppError('Only image files (jpeg, jpg, png, webp) are allowed', HttpStatus.BAD_REQUEST));
  }
};

const upload = multer({ storage, fileFilter });

export default upload;
