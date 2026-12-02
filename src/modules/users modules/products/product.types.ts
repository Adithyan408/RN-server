import type { HydratedDocument, Types } from 'mongoose';

export interface IProductOffer {
  isOffer: boolean;
  discountValue: number;
  startDate: Date | null;
  endDate: Date | null;
}

export interface IProduct {
  productName: string;
  author?: string;
  description?: string;
  category: string;
  language?: string;
  regularPrice: number;
  productImage: string[];
  stock: number;
  isListed: boolean;
  offer: IProductOffer;
  createdAt?: Date;
  updatedAt?: Date;
}

export type ProductDocument = HydratedDocument<IProduct>;

export type ProductLean = IProduct & {
  _id: Types.ObjectId;
};

export interface ProcessedProduct extends ProductLean {
  offerPrice: number | null;
  effectivePrice: number;
}

export interface ProductDetailsView extends ProductLean {
  offerPrice: number | null;
  bestDiscount?: number;
}

export interface HomeQuery {
  category?: string;
  min?: string | string[];
  max?: string | string[];
  sort?: string;
  languages?: string | string[];
  page?: string;
}

export interface ProductDetailsQuery {
  id?: string;
  page?: string;
  [key: string]: string | undefined;
}

export interface LiveSearchQuery {
  q?: string;
}
