import type { Types } from 'mongoose';
import Blog from './blog.model.js';
import BlogComment from './blogComment.model.js';
import BlogLike from './blogLike.model.js';
import Notification from './blogNotification.model.js';
import type {
  BlogCommentDocument,
  BlogDocument,
  BlogLean,
  BlogLikeDocument,
  NotificationDocument,
  NotificationType,
} from './blog.types.js';

interface AggregateCount {
  _id: Types.ObjectId;
  count: number;
}

export const blogRepository = {
  async findPublicBlogsLean(): Promise<BlogLean[]> {
    return Blog.find({ isBlocked: false })
      .populate('author', 'name')
      .sort({ createdAt: -1 })
      .lean<BlogLean[]>()
      .exec();
  },

  async findByAuthorLean(authorId: Types.ObjectId | string): Promise<BlogLean[]> {
    return Blog.find({ author: authorId })
      .populate('author', 'name')
      .sort({ createdAt: -1 })
      .lean<BlogLean[]>()
      .exec();
  },

  async findIdsByAuthor(authorId: Types.ObjectId | string): Promise<Array<{ _id: Types.ObjectId }>> {
    return Blog.find({ author: authorId }, { _id: 1 })
      .lean<Array<{ _id: Types.ObjectId }>>()
      .exec();
  },

  async findById(blogId: Types.ObjectId | string): Promise<BlogDocument | null> {
    return Blog.findById(blogId);
  },

  async findByIdWithAuthorLean(blogId: Types.ObjectId | string): Promise<BlogLean | null> {
    return Blog.findById(blogId)
      .populate('author', 'name email')
      .lean<BlogLean>()
      .exec();
  },

  async createBlog(data: {
    title: string;
    content: string;
    author: Types.ObjectId | string;
  }): Promise<BlogDocument> {
    return Blog.create(data);
  },

  async updateById(
    blogId: Types.ObjectId | string,
    data: { title: string; content: string },
  ): Promise<BlogDocument | null> {
    return Blog.findByIdAndUpdate(blogId, data);
  },

  async deleteById(blogId: Types.ObjectId | string): Promise<void> {
    await Blog.findByIdAndDelete(blogId);
    await BlogComment.deleteMany({ blog: blogId });
  },

  async countRecentPosts(authorId: Types.ObjectId | string, fromDate: Date): Promise<number> {
    return Blog.countDocuments({ author: authorId, createdAt: { $gte: fromDate } });
  },

  async searchPublicBlogs(query: string): Promise<BlogLean[]> {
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
          isBlocked: false,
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

  async aggregateLikeCounts(blogIds: Types.ObjectId[]): Promise<Record<string, number>> {
    const rows = await BlogLike.aggregate<AggregateCount>([
      { $match: { blog: { $in: blogIds } } },
      { $group: { _id: '$blog', count: { $sum: 1 } } },
    ]);
    const map: Record<string, number> = {};
    rows.forEach((row) => {
      map[row._id.toString()] = row.count;
    });
    return map;
  },

  async aggregateCommentCounts(blogIds: Types.ObjectId[]): Promise<Record<string, number>> {
    const rows = await BlogComment.aggregate<AggregateCount>([
      { $match: { blog: { $in: blogIds } } },
      { $group: { _id: '$blog', count: { $sum: 1 } } },
    ]);
    const map: Record<string, number> = {};
    rows.forEach((row) => {
      map[row._id.toString()] = row.count;
    });
    return map;
  },

  async findUserLikes(
    userId: Types.ObjectId | string,
    blogIds: Types.ObjectId[],
  ): Promise<Array<{ blog: Types.ObjectId }>> {
    return BlogLike.find({ user: userId, blog: { $in: blogIds } })
      .lean<Array<{ blog: Types.ObjectId }>>()
      .exec();
  },

  async countLikes(blogId: Types.ObjectId | string): Promise<number> {
    return BlogLike.countDocuments({ blog: blogId });
  },

  async hasUserLiked(
    blogId: Types.ObjectId | string,
    userId: Types.ObjectId | string,
  ): Promise<boolean> {
    const exists = await BlogLike.exists({ blog: blogId, user: userId });
    return Boolean(exists);
  },

  async findLike(
    blogId: Types.ObjectId | string,
    userId: Types.ObjectId | string,
  ): Promise<BlogLikeDocument | null> {
    return BlogLike.findOne({ blog: blogId, user: userId });
  },

  async createLike(
    blogId: Types.ObjectId | string,
    userId: Types.ObjectId | string,
  ): Promise<BlogLikeDocument> {
    return BlogLike.create({ blog: blogId, user: userId });
  },

  async deleteLikeById(likeId: Types.ObjectId): Promise<void> {
    await BlogLike.deleteOne({ _id: likeId });
  },

  async countLikesReceived(blogIds: Types.ObjectId[], fromDate: Date): Promise<number> {
    return BlogLike.countDocuments({ blog: { $in: blogIds }, createdAt: { $gte: fromDate } });
  },

  async countLikesMade(userId: Types.ObjectId | string, fromDate: Date): Promise<number> {
    return BlogLike.countDocuments({ user: userId, createdAt: { $gte: fromDate } });
  },

  async findCommentsByBlogLean(blogId: Types.ObjectId | string): Promise<unknown[]> {
    return BlogComment.find({ blog: blogId })
      .populate('user', 'name')
      .sort({ createdAt: -1 })
      .lean()
      .exec();
  },

  async createComment(data: {
    blog: Types.ObjectId | string;
    user: Types.ObjectId | string;
    comment: string;
  }): Promise<BlogCommentDocument> {
    const doc = await BlogComment.create(data);
    await doc.populate('user', 'name');
    return doc;
  },

  async findCommentById(commentId: string): Promise<BlogCommentDocument | null> {
    return BlogComment.findById(commentId);
  },

  async deleteCommentById(commentId: string): Promise<void> {
    await BlogComment.findByIdAndDelete(commentId);
  },

  async updateCommentByOwner(
    commentId: string,
    userId: Types.ObjectId | string,
    comment: string,
  ): Promise<BlogCommentDocument | null> {
    return BlogComment.findOneAndUpdate(
      { _id: commentId, user: userId },
      { comment },
      { new: true },
    );
  },

  async countCommentsReceived(blogIds: Types.ObjectId[], fromDate: Date): Promise<number> {
    return BlogComment.countDocuments({ blog: { $in: blogIds }, createdAt: { $gte: fromDate } });
  },

  async countCommentsMade(userId: Types.ObjectId | string, fromDate: Date): Promise<number> {
    return BlogComment.countDocuments({ user: userId, createdAt: { $gte: fromDate } });
  },

  async createNotification(data: {
    recipient: Types.ObjectId;
    sender: Types.ObjectId | string;
    blog: Types.ObjectId | string;
    type: NotificationType;
  }): Promise<NotificationDocument> {
    return Notification.create(data);
  },

  async countUnreadNotifications(recipient: Types.ObjectId | string): Promise<number> {
    return Notification.countDocuments({ recipient, isRead: false });
  },

  async findUnreadNotifications(
    recipient: Types.ObjectId | string,
    limit = 30,
  ): Promise<NotificationDocument[]> {
    return Notification.find({ recipient, isRead: false })
      .populate('sender', 'name')
      .populate('blog', 'title')
      .sort({ createdAt: -1 })
      .limit(limit);
  },

  async markAllNotificationsRead(recipient: Types.ObjectId | string): Promise<void> {
    await Notification.updateMany({ recipient }, { isRead: true });
  },
};
