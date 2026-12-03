export type {
  IProduct,
  IProductOffer,
  ProductDocument,
  ProductLean,
} from '../../users modules/products/product.types.js';

export interface AdminProductIdQuery {
  id?: string;
  page?: string;
  search?: string;
  category?: string;
}

export interface AdminProductFilterQuery {
  search?: string;
  category?: string;
  offer?: string;
  sort?: string;
  page?: string;
}

export interface AdminProductFormBody {
  productName: string;
  productNumber?: string | number;
  language: string;
  description: string;
  author: string;
  authorDescription?: string;
  publisher?: string;
  yearOfPublishing?: string | number;
  pages?: string | number;
  regularPrice: string | number;
  salePrice?: string | number;
  stock: string | number;
  isbnNumber?: string;
  category: string;
  isOffer?: string;
  discountValue?: string | number;
  startDate?: string;
  endDate?: string;
  oldImages?: string | string[];
}

export interface AdminProductValidationErrors {
  productName?: string;
  description?: string;
  author?: string;
  category?: string;
  language?: string;
  regularPrice?: string;
  stock?: string;
  imageUrls?: string;
  yearOfPublishing?: string;
  discountValue?: string;
}
