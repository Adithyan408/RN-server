import mongoose, { Schema } from 'mongoose';
import type { IBlogComment } from './blog.types.js';

const blogCommentSchema = new Schema<IBlogComment>(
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
    comment: {
      type: String,
      required: true,
      trim: true,
      maxLength: 500,
    },
  },
  { timestamps: true },
);

const BlogComment = mongoose.model<IBlogComment>('BlogComment', blogCommentSchema);

export default BlogComment;
