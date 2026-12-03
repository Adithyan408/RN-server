import type { QueryFilter, SortOrder } from 'mongoose';
import Category from '../../users modules/categories/category.model.js';
import type { CategoryDocument } from '../../users modules/categories/category.types.js';
import Product from '../../users modules/products/product.model.js';
import type { IProduct, ProductDocument } from './product.types.js';

export const adminProductRepository = {
  async findListedCategories(): Promise<CategoryDocument[]> {
    return Category.find({ isListed: true });
  },

  async findAllCategories(): Promise<CategoryDocument[]> {
    return Category.find();
  },

  async findById(id: string): Promise<ProductDocument | null> {
    return Product.findById(id);
  },

  async create(data: Partial<IProduct>): Promise<ProductDocument> {
    return Product.create(data);
  },

  async updateById(id: string, data: Partial<IProduct>): Promise<ProductDocument | null> {
    return Product.findByIdAndUpdate(id, data, {
      new: true,
      runValidators: true,
    });
  },

  async setListedStatus(id: string, isListed: boolean): Promise<void> {
    await Product.findByIdAndUpdate(id, { isListed });
  },

  async deleteById(id: string): Promise<ProductDocument | null> {
    return Product.findByIdAndDelete(id);
  },

  async findFilteredPaginated(
    query: QueryFilter<IProduct>,
    sortQuery: Record<string, SortOrder>,
    skip: number,
    limit: number,
  ): Promise<ProductDocument[]> {
    return Product.find(query).sort(sortQuery).skip(skip).limit(limit);
  },

  async count(query: QueryFilter<IProduct>): Promise<number> {
    return Product.countDocuments(query);
  },
};
