import type { HydratedDocument, Types } from 'mongoose';

export interface IBanner {
  title: string;
  bannerImage: string | null;
  startDate: Date;
  endDate: Date;
  status: string;
  createdAt?: Date;
  updatedAt?: Date;
}

export type BannerDocument = HydratedDocument<IBanner>;

export type BannerLean = IBanner & {
  _id: Types.ObjectId;
};

export interface BannerListQuery {
  page?: string;
  search?: string;
}

export interface BannerFormBody {
  title: string;
  startDate: string;
  endDate: string;
  status: string;
  existingImage?: string;
}

export interface BannerIdQuery {
  id?: string;
}

export interface BannerValidationErrors {
  title?: string;
  startDate?: string;
  endDate?: string;
  dateRange?: string;
  status?: string;
  bannerImage?: string;
}
