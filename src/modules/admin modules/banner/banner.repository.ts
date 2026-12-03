import type { QueryFilter, Types } from 'mongoose';
import Banner from './banner.model.js';
import type { BannerDocument, BannerLean, IBanner } from './banner.types.js';

export const bannerRepository = {
  async findPaginatedLean(
    filter: QueryFilter<IBanner>,
    skip: number,
    limit: number,
  ): Promise<BannerLean[]> {
    return Banner.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean<BannerLean[]>()
      .exec();
  },

  async count(filter: QueryFilter<IBanner>): Promise<number> {
    return Banner.countDocuments(filter);
  },

  async create(data: {
    title: string;
    bannerImage: string | null;
    startDate: Date;
    endDate: Date;
    status: string;
  }): Promise<BannerDocument> {
    return Banner.create(data);
  },

  async findById(id: string | Types.ObjectId): Promise<BannerDocument | null> {
    return Banner.findById(id);
  },

  async findByTitle(title: string): Promise<BannerDocument | null> {
    return Banner.findOne({ title });
  },

  async updateById(
    id: string | Types.ObjectId,
    data: {
      title?: string | undefined;
      startDate?: Date | undefined;
      endDate?: Date | undefined;
      status?: string | undefined;
      bannerImage?: string | null | undefined;
    },
  ): Promise<BannerDocument | null> {
    return Banner.findByIdAndUpdate(id, data, { new: true });
  },

  async deleteById(id: string | Types.ObjectId): Promise<BannerDocument | null> {
    return Banner.findByIdAndDelete(id);
  },
};
