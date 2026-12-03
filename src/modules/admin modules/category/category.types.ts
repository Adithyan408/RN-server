export type {
  CategoryDocument,
  CategoryLean,
  ICategory,
  ICategoryOffer,
} from '../../users modules/categories/category.types.js';

export interface AdminCategoryListQuery {
  page?: string;
  search?: string;
}

export interface AdminCategoryIdQuery {
  id?: string;
  page?: string;
}

export interface AdminCategoryBody {
  categoryName: string;
  isOffer?: string;
  discountValue?: string | number;
  startDate?: string;
  endDate?: string;
}
