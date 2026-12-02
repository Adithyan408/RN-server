import type { HydratedDocument, Types } from 'mongoose';

export interface ICategoryOffer {
  isOffer: boolean;
  discountValue: number;
  startDate: Date | null;
  endDate: Date | null;
}

export interface ICategory {
  categoryName: string;
  normalizedName: string;
  isListed: boolean;
  offer: ICategoryOffer;
  createdAt?: Date;
  updatedAt?: Date;
}

export type CategoryDocument = HydratedDocument<ICategory>;

export type CategoryLean = ICategory & {
  _id: Types.ObjectId;
};
