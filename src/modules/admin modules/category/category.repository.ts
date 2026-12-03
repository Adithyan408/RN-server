import type { QueryFilter, Types } from 'mongoose';
import Category from '../../users modules/categories/category.model.js';
import type {
  CategoryDocument,
  ICategory,
  ICategoryOffer,
} from './category.types.js';

export const adminCategoryRepository = {
  async findPaginated(
    query: QueryFilter<ICategory>,
    skip: number,
    limit: number,
  ): Promise<CategoryDocument[]> {
    return Category.find(query).sort({ categoryName: 1 }).skip(skip).limit(limit);
  },

  async count(query: QueryFilter<ICategory> = {}): Promise<number> {
    return Category.countDocuments(query);
  },

  async findByNormalizedName(
    normalizedName: string,
    excludeId?: string,
  ): Promise<CategoryDocument | null> {
    return Category.findOne({
      normalizedName,
      ...(excludeId ? { _id: { $ne: excludeId } } : {}),
    });
  },

  async findById(id: string | Types.ObjectId): Promise<CategoryDocument | null> {
    return Category.findById(id);
  },

  async create(data: {
    categoryName: string;
    normalizedName: string;
    offer: ICategoryOffer;
  }): Promise<CategoryDocument> {
    return Category.create(data);
  },

  async setListedStatus(id: string, isListed: boolean): Promise<void> {
    await Category.findByIdAndUpdate(id, { isListed });
  },

  async updateById(
    id: string,
    data: {
      categoryName: string;
      normalizedName: string;
      offer: ICategoryOffer;
    },
  ): Promise<CategoryDocument | null> {
    return Category.findByIdAndUpdate(id, data, { new: true });
  },

  async deleteById(id: string): Promise<CategoryDocument | null> {
    return Category.findByIdAndDelete(id);
  },
};
