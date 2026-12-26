import type { ClientSession, QueryFilter, Types } from 'mongoose';
import Product from './product.model.js';
import type { IProduct, ProductDocument, ProductLean } from './product.types.js';

export const productRepository = {
  async findById(id: string | Types.ObjectId): Promise<ProductDocument | null> {
    return Product.findById(id);
  },

  async findByIdLean(id: string | Types.ObjectId): Promise<ProductLean | null> {
    return Product.findById(id).lean<ProductLean>().exec();
  },

  async findByIdsLean(ids: Array<string | Types.ObjectId>): Promise<ProductLean[]> {
    return Product.find({ _id: { $in: ids } }).lean<ProductLean[]>().exec();
  },

  async findListedLean(filter: QueryFilter<IProduct>): Promise<ProductLean[]> {
    return Product.find(filter).lean<ProductLean[]>().exec();
  },

  async findHomeCardProductsLean(filter: QueryFilter<IProduct>): Promise<ProductLean[]> {
    return Product.find(filter)
      .select(
        '_id productName author category language regularPrice salePrice productImage stock isListed rating offer createdAt',
      )
      .lean<ProductLean[]>()
      .exec();
  },

  async findStatusById(id: string | Types.ObjectId): Promise<ProductDocument | null> {
    return Product.findById(id).select('isListed stock category');
  },

  async findCategoryByIdLean(
    id: string | Types.ObjectId,
  ): Promise<Pick<ProductLean, '_id' | 'category'> | null> {
    return Product.findById(id)
      .select('category')
      .lean<Pick<ProductLean, '_id' | 'category'>>()
      .exec();
  },

  async findSimilar(
    category: string,
    excludeId: string | Types.ObjectId,
    limit = 4,
  ): Promise<ProductDocument[]> {
    return Product.find({
      category,
      _id: { $ne: excludeId },
      isListed: true,
    }).limit(limit);
  },

  async findSimilarLean(
    category: string,
    excludeId: string | Types.ObjectId,
    limit = 4,
  ): Promise<ProductLean[]> {
    return Product.find({
      category,
      _id: { $ne: excludeId },
      isListed: true,
    })
      .select(
        '_id productName author category regularPrice salePrice productImage stock isListed rating offer',
      )
      .limit(limit)
      .lean<ProductLean[]>()
      .exec();
  },

  async findDistinctListedLanguages(): Promise<string[]> {
    const languages = await Product.distinct('language', { isListed: true });
    return languages.filter((lang): lang is string => typeof lang === 'string' && lang.trim() !== '');
  },

  async searchListed(regex: RegExp, limit = 8): Promise<Partial<ProductLean>[]> {
    return Product.find({
      isListed: true,
      stock: { $gt: 0 },
      $or: [{ productName: regex }, { author: regex }, { category: regex }],
    })
      .select('_id productName author productImage')
      .sort({ createdAt: -1 })
      .limit(limit)
      .lean()
      .exec();
  },

  async decrementStockIfAvailable(
    productId: string | Types.ObjectId,
    quantity: number,
    session?: ClientSession,
  ): Promise<ProductDocument | null> {
    return Product.findOneAndUpdate(
      { _id: productId, stock: { $gte: quantity } },
      { $inc: { stock: -quantity } },
      { new: true, ...(session ? { session } : {}) },
    );
  },

  async incrementStock(
    productId: string | Types.ObjectId,
    quantity: number,
  ): Promise<void> {
    await Product.updateOne({ _id: productId }, { $inc: { stock: quantity } });
  },
};
