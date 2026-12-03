import type { Types } from 'mongoose';
import type { BlogLean } from '../../users modules/blog/blog.types.js';

export interface AdminBlogWithStats extends BlogLean {
  likeCount: number;
  commentCount: number;
}

export interface AdminBlogSearchQuery {
  q?: string;
}

export interface AggregateBlogCount {
  _id: Types.ObjectId;
  count: number;
}
