import mongoose, { Schema } from 'mongoose';
import type { IBlogLike } from './blog.types.js';

const blogLikeSchema = new Schema<IBlogLike>(
  {
    blog: {
      type: Schema.Types.ObjectId,
      ref: 'Blog',
      required: true,
      index: true,
    },
    user: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
  },
  { timestamps: true },
);

blogLikeSchema.index({ blog: 1, user: 1 }, { unique: true });

const BlogLike = mongoose.model<IBlogLike>('BlogLike', blogLikeSchema);

export default BlogLike;
