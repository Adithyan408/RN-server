import type { Types } from 'mongoose';
import Blog from '../../users modules/blog/blog.model.js';
import type {
  BlogCommentDocument,
  BlogDocument,
  BlogLean,
} from '../../users modules/blog/blog.types.js';
import BlogComment from '../../users modules/blog/blogComment.model.js';
import BlogLike from '../../users modules/blog/blogLike.model.js';
import User from '../../users modules/user/user.model.js';
import type { UserLean } from '../../users modules/user/user.types.js';
import type { AggregateBlogCount } from './blog.types.js';

export const adminBlogRepository = {
  async findAllLean(): Promise<BlogLean[]> {
    return Blog.find()
      .populate('author', 'name')
      .sort({ createdAt: -1 })
      .lean<BlogLean[]>()
      .exec();
  },

  async findById(id: string | Types.ObjectId): Promise<BlogDocument | null> {
    return Blog.findById(id);
  },

  async findByIdWithAuthorLean(id: string | Types.ObjectId): Promise<BlogLean | null> {
    return Blog.findById(id)
      .populate('author', 'name')
      .lean<BlogLean>()
      .exec();
  },

  async aggregateLikes(blogIds: Types.ObjectId[]): Promise<Record<string, number>> {
    const rows = await BlogLike.aggregate<AggregateBlogCount>([
      { $match: { blog: { $in: blogIds } } },
      { $group: { _id: '$blog', count: { $sum: 1 } } },
    ]);
    const map: Record<string, number> = {};
    rows.forEach((row) => {
      map[row._id.toString()] = row.count;
    });
    return map;
  },

  async aggregateComments(blogIds: Types.ObjectId[]): Promise<Record<string, number>> {
    const rows = await BlogComment.aggregate<AggregateBlogCount>([
      { $match: { blog: { $in: blogIds } } },
      { $group: { _id: '$blog', count: { $sum: 1 } } },
    ]);
    const map: Record<string, number> = {};
    rows.forEach((row) => {
      map[row._id.toString()] = row.count;
    });
    return map;
  },

  async countLikes(blogId: string | Types.ObjectId): Promise<number> {
    return BlogLike.countDocuments({ blog: blogId });
  },

  async findCommentsByBlogLean(blogId: string | Types.ObjectId): Promise<unknown[]> {
    return BlogComment.find({ blog: blogId })
      .populate('user', 'name')
      .sort({ createdAt: -1 })
      .lean()
      .exec();
  },

  async deleteCommentById(commentId: string): Promise<BlogCommentDocument | null> {
    return BlogComment.findByIdAndDelete(commentId);
  },

  async findAllUsers(): Promise<Pick<UserLean, '_id' | 'name' | 'email' | 'isAdmin' | 'isBlocked'>[]> {
    return User.find()
      .select('_id name email isAdmin isBlocked')
      .lean<Pick<UserLean, '_id' | 'name' | 'email' | 'isAdmin' | 'isBlocked'>[]>()
      .exec();
  },

  async searchBlogs(query: string): Promise<BlogLean[]> {
    return Blog.aggregate<BlogLean>([
      {
        $lookup: {
          from: 'users',
          localField: 'author',
          foreignField: '_id',
          as: 'author',
        },
      },
      { $unwind: '$author' },
      {
        $match: {
          $or: [
            { title: { $regex: query, $options: 'i' } },
            { content: { $regex: query, $options: 'i' } },
            { 'author.name': { $regex: query, $options: 'i' } },
          ],
        },
      },
      { $sort: { createdAt: -1 } },
    ]);
  },
};
