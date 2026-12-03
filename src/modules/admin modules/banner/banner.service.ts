import type { Request, Response } from 'express';
import type { QueryFilter } from 'mongoose';
import { ERROR_MESSAGES } from '../../../shared/constants/errorMessages.js';
import { HttpStatus } from '../../../shared/constants/httpStatus.js';
import { bannerRepository } from './banner.repository.js';
import type {
  BannerFormBody,
  BannerIdQuery,
  BannerListQuery,
  BannerValidationErrors,
  IBanner,
} from './banner.types.js';

export const loadBanner = async (req: Request, res: Response): Promise<void> => {
  try {
    const query = req.query as BannerListQuery;
    const limit = 10;
    const page = Number.parseInt(query.page ?? '', 10) || 1;
    const skip = (page - 1) * limit;
    const search = typeof query.search === 'string' ? query.search.trim() : undefined;

    const filter: QueryFilter<IBanner> = {};
    if (search) {
      filter.title = { $regex: search, $options: 'i' };
    }

    const banners = await bannerRepository.findPaginatedLean(filter, skip, limit);
    const total = await bannerRepository.count(filter);
    const totalPages = Math.ceil(total / limit);

    res.render('banner', {
      data: banners,
      currentPage: page,
      totalPages,
      search,
    });
  } catch (error) {
    console.error('Banner Load Error:', error);
    res.status(HttpStatus.BAD_REQUEST).redirect('/pageerror');
  }
};

export const loadBannerAdd = async (_req: Request, res: Response): Promise<void> => {
  try {
    res.render('addBanner', { errors: {}, oldInput: {} });
  } catch {
    res.status(HttpStatus.NOT_FOUND).render('admin-error');
  }
};

export const postBannerAdd = async (req: Request, res: Response): Promise<void> => {
  try {
    const { title, startDate, endDate, status } = req.body as Partial<BannerFormBody>;
    const errors: BannerValidationErrors = {};

    if (!title || title.trim() === '') {
      errors.title = 'Banner title is required.';
    }

    if (!startDate) {
      errors.startDate = 'Start Date is required.';
    }

    if (!endDate) {
      errors.endDate = 'End Date is required.';
    }

    if (startDate && endDate && new Date(startDate) > new Date(endDate)) {
      errors.dateRange = 'Start Date cannot be after End Date.';
    }

    if (!status) {
      errors.status = 'Please select a banner status.';
    }

    if (!req.file) {
      errors.bannerImage = 'Banner image is required.';
    }

    if (Object.keys(errors).length > 0) {
      res.render('addBanner', {
        errors,
        oldInput: req.body,
      });
      return;
    }

    const imageUrl = req.file ? req.file.path : null;
    await bannerRepository.create({
      title: title!,
      bannerImage: imageUrl,
      startDate: new Date(startDate!),
      endDate: new Date(endDate!),
      status: status!,
    });

    res.redirect('/admin/banner?status=added');
  } catch {
    res.status(HttpStatus.INTERNAL_SERVER_ERROR).redirect('/pageerror');
  }
};

export const loadEditBanner = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.query as BannerIdQuery;
    const banner = id ? await bannerRepository.findById(id) : null;
    res.render('editBanner', { data: banner });
  } catch {
    res.redirect('/pageerror');
  }
};

export const postEditBanner = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.query as BannerIdQuery;
    if (!id) {
      res.redirect('/pageerror');
      return;
    }

    const { title, startDate, endDate, status, existingImage } =
      req.body as Partial<BannerFormBody>;

    const newImageUrl = req.file?.path ?? existingImage ?? null;

    const updateBanner = await bannerRepository.updateById(id, {
      ...(title !== undefined ? { title } : {}),
      ...(startDate ? { startDate: new Date(startDate) } : {}),
      ...(endDate ? { endDate: new Date(endDate) } : {}),
      ...(status !== undefined ? { status } : {}),
      bannerImage: newImageUrl,
    });

    if (updateBanner) {
      res.redirect('/admin/banner?status=updated');
    } else {
      res
        .status(HttpStatus.INTERNAL_SERVER_ERROR)
        .json({ message: ERROR_MESSAGES.SERVER.INTERNAL_ERROR });
    }
  } catch {
    res.redirect('/pageerror');
  }
};

export const bannerDelete = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.query as BannerIdQuery;

    if (!id) {
      res.status(HttpStatus.BAD_REQUEST).send('Category ID not provided');
      return;
    }

    const deletedBanner = await bannerRepository.deleteById(id);

    if (!deletedBanner) {
      res.status(HttpStatus.NOT_FOUND).send('Banner not found');
      return;
    }

    res.redirect('/admin/banner?deleted=true&status=deleted');
  } catch {
    res.status(HttpStatus.INTERNAL_SERVER_ERROR).redirect('/pageerror');
  }
};
