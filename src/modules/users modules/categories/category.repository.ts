import type { Types } from 'mongoose';
import Category from './category.model.js';
import type { CategoryDocument, CategoryLean } from './category.types.js';

export const categoryRepository = {
  async findById(id: string | Types.ObjectId): Promise<CategoryDocument | null> {
    return Category.findById(id);
  },

  async findByName(categoryName: string): Promise<CategoryDocument | null> {
    return Category.findOne({ categoryName });
  },

  async findByNameLean(categoryName: string): Promise<CategoryLean | null> {
    return Category.findOne({ categoryName }).lean<CategoryLean>().exec();
  },

  async findListed(): Promise<CategoryDocument[]> {
    return Category.find({ isListed: true });
  },

  async findListedLean(): Promise<CategoryLean[]> {
    return Category.find({ isListed: true }).lean<CategoryLean[]>().exec();
  },

  async findAllForMapLean(): Promise<CategoryLean[]> {
    return Category.find()
      .select('_id categoryName normalizedName isListed offer')
      .lean<CategoryLean[]>()
      .exec();
  },
};
