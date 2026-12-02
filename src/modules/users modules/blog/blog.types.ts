import type { HydratedDocument, Types } from 'mongoose';

export type NotificationType = 'like' | 'comment';

export interface IBlog {
  title: string;
  content: string;
  author: Types.ObjectId;
  isBlocked: boolean;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface IBlogComment {
  blog: Types.ObjectId;
  user: Types.ObjectId;
  comment: string;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface IBlogLike {
  blog: Types.ObjectId;
  user: Types.ObjectId;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface INotification {
  recipient: Types.ObjectId;
  sender: Types.ObjectId;
  blog: Types.ObjectId;
  type: NotificationType;
  isRead: boolean;
  createdAt?: Date;
  updatedAt?: Date;
}

export type BlogDocument = HydratedDocument<IBlog>;
export type BlogCommentDocument = HydratedDocument<IBlogComment>;
export type BlogLikeDocument = HydratedDocument<IBlogLike>;
export type NotificationDocument = HydratedDocument<INotification>;

export type BlogLean = Omit<IBlog, 'author'> & {
  _id: Types.ObjectId;
  author: Types.ObjectId | { _id: Types.ObjectId; name: string; email?: string };
};

export interface BlogWithStats extends BlogLean {
  likeCount: number;
  commentCount: number;
  userLiked: boolean;
  isSaved?: boolean;
}

export interface CreateBlogBody {
  title: string;
  content: string;
}

export interface ToggleBlogLikeBody {
  blogId: string;
}

export interface AddCommentBody {
  blogId: string;
  comment: string;
}

export interface EditCommentBody {
  comment: string;
}

export interface BlogSearchQuery {
  q?: string;
}
