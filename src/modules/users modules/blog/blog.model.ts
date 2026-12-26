import mongoose, { Schema } from 'mongoose';
import type { IBlog } from './blog.types.js';

const blogSchema = new Schema<IBlog>(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      minlength: 3,
      maxlength: 200,
    },
    content: {
      type: String,
      required: true,
    },
    author: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    isBlocked: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  },
);

blogSchema.index({ isBlocked: 1, createdAt: -1 });
blogSchema.index({ author: 1, createdAt: -1 });

const Blog = mongoose.model<IBlog>('Blog', blogSchema);

export default Blog;
