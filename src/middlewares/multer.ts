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

const storage = new CloudinaryStorage({
  cloudinary,
  params: async (_req: Request, file: Express.Multer.File) => ({
    folder: CLOUDINARY_UPLOAD_FOLDER,
    allowed_formats: [...ALLOWED_IMAGE_FORMATS],
    public_id: `${Date.now()}-${path.parse(file.originalname).name}`,
  }),
});

const fileFilter = (
  _req: Request,
  file: Express.Multer.File,
  cb: multer.FileFilterCallback,
): void => {
  const mime = ALLOWED_IMAGE_REGEX.test(file.mimetype);
  const ext = ALLOWED_IMAGE_REGEX.test(
    path.extname(file.originalname).toLowerCase(),
  );

  if (mime && ext) {
    cb(null, true);
  } else {
    cb(new AppError('Only image files allowed', HttpStatus.BAD_REQUEST));
  }
};

const upload = multer({ storage, fileFilter });

export default upload;
