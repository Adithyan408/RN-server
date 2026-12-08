import type { Request, Response } from 'express';
import { Types } from 'mongoose';
import sanitizeHtml from 'sanitize-html';
import { HttpStatus } from '../../../shared/constants/httpStatus.js';
import { sendApiRedirect, sendApiResponse } from '../../../shared/utils/apiResponse.js';
import { getParam } from '../../../shared/utils/request.js';
import { extractSessionUserId } from '../../../shared/utils/session.js';
import { userRepository } from '../user/user.repository.js';
import { blogRepository } from './blog.repository.js';
import type {
  AddCommentBody,
  BlogLean,
  BlogSearchQuery,
  BlogWithStats,
  CreateBlogBody,
  EditCommentBody,
  ToggleBlogLikeBody,
} from './blog.types.js';

const enrichBlogsWithStats = async (
  blogs: BlogLean[],
  userId?: Types.ObjectId | string,
): Promise<BlogWithStats[]> => {
  const blogIds = blogs.map((b) => b._id);

  const [likeMap, commentMap, userLikes, userSavedDoc] = await Promise.all([
    blogRepository.aggregateLikeCounts(blogIds),
    blogRepository.aggregateCommentCounts(blogIds),
    userId ? blogRepository.findUserLikes(userId, blogIds) : Promise.resolve([]),
    userId ? userRepository.findById(userId) : Promise.resolve(null),
  ]);

  const likedBlogIds = new Set(userLikes.map((like) => like.blog.toString()));
  const savedSet = new Set((userSavedDoc?.savedBlogs ?? []).map((id) => id.toString()));

  return blogs.map((blog) => {
    const idStr = blog._id.toString();
    return {
      ...blog,
      likeCount: likeMap[idStr] ?? 0,
      commentCount: commentMap[idStr] ?? 0,
      userLiked: likedBlogIds.has(idStr),
      ...(userId ? { isSaved: savedSet.has(idStr) } : {}),
    };
  });
};

export const listBlog = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = extractSessionUserId(req.session.user);
    const rawBlogs = await blogRepository.findPublicBlogsLean();
    const blogs = await enrichBlogsWithStats(rawBlogs, userId);
    const user = userId ? await userRepository.findById(userId) : null;

    sendApiResponse(res, 'blog', {
      blogs,
      user,
      baseUrl: `${req.protocol}://${req.get('host')}`,
    });
  } catch (error) {
    console.error(error);
    res.status(HttpStatus.INTERNAL_SERVER_ERROR).json({ success: false, message: 'Failed to load blogs' });
  }
};

export const singleBlog = async (req: Request, res: Response): Promise<void> => {
  try {
    const blogId = getParam(req.params.id);
    const userId = extractSessionUserId(req.session.user);

    if (!blogId) {
      res.status(HttpStatus.NOT_FOUND).send('error');
      return;
    }

    const blog = await blogRepository.findByIdWithAuthorLean(blogId);

    if (!blog) {
      res.status(HttpStatus.NOT_FOUND).send('error');
      return;
    }

    const [likeCount, userLiked, comments, user] = await Promise.all([
      blogRepository.countLikes(blogId),
      userId ? blogRepository.hasUserLiked(blogId, userId) : Promise.resolve(false),
      blogRepository.findCommentsByBlogLean(blogId),
      userId ? userRepository.findById(userId) : Promise.resolve(null),
    ]);

    const blogUrl = `${req.protocol}://${req.get('host')}${req.originalUrl}`;
    sendApiResponse(res, 'blog-details', {
      blog,
      likeCount,
      userLiked,
      comments,
      user,
      blogUrl,
    });
  } catch (error) {
    console.error(error);
    sendApiResponse(
      res,
      'error',
      { message: 'Failed to load blog' },
      HttpStatus.INTERNAL_SERVER_ERROR,
    );
  }
};

export const loadCreateBlog = async (_req: Request, res: Response): Promise<void> => {
  try {
    sendApiResponse(res, 'createBlog');
  } catch (error) {
    console.error(error);
    res.status(HttpStatus.INTERNAL_SERVER_ERROR).json({ success: false, message: 'Failed to load page' });
  }
};

export const createBlog = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = extractSessionUserId(req.session.user);
    if (!userId) {
      sendApiRedirect(req, res, '/login', HttpStatus.UNAUTHORIZED);
      return;
    }

    const { title, content } = req.body as Partial<CreateBlogBody>;

    if (!title || !content) {
      res.status(HttpStatus.BAD_REQUEST).json({ success: false, message: 'All fields are required' });
      return;
    }

    const cleanContent = sanitizeHtml(content, {
      allowedTags: sanitizeHtml.defaults.allowedTags.concat(['img', 'h1', 'h2', 'h3']),
      allowedAttributes: {
        '*': ['style'],
        img: ['src', 'alt'],
      },
    });

    await blogRepository.createBlog({
      title,
      content: cleanContent,
      author: userId,
    });

    sendApiRedirect(req, res, '/blog');
  } catch (error) {
    console.error(error);
    res.status(HttpStatus.INTERNAL_SERVER_ERROR).json({ success: false, message: 'Failed to create blog' });
  }
};

export const toggleBlogLike = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = extractSessionUserId(req.session.user);
    const { blogId } = req.body as Partial<ToggleBlogLikeBody>;

    if (!userId) {
      res.status(HttpStatus.UNAUTHORIZED).json({ success: false });
      return;
    }
    if (!blogId) {
      res.status(HttpStatus.BAD_REQUEST).json({ success: false });
      return;
    }

    const existingLike = await blogRepository.findLike(blogId, userId);
    if (existingLike) {
      await blogRepository.deleteLikeById(existingLike._id);
      res.json({ liked: false });
      return;
    }

    await blogRepository.createLike(blogId, userId);

    const blog = await blogRepository.findById(blogId);

    if (blog && blog.author.toString() !== userId.toString()) {
      await blogRepository.createNotification({
        recipient: blog.author,
        sender: userId,
        blog: new Types.ObjectId(blogId),
        type: 'like',
      });
    }

    res.json({ liked: true });
  } catch {
    res.status(HttpStatus.INTERNAL_SERVER_ERROR).json({ success: false });
  }
};

export const addComment = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = extractSessionUserId(req.session.user);
    const { blogId, comment } = req.body as Partial<AddCommentBody>;

    if (!userId) {
      res.status(HttpStatus.UNAUTHORIZED).json({ success: false });
      return;
    }

    if (!blogId || !comment || !comment.trim()) {
      res.status(HttpStatus.BAD_REQUEST).json({ success: false });
      return;
    }

    const newComment = await blogRepository.createComment({
      blog: blogId,
      user: userId,
      comment,
    });

    const blog = await blogRepository.findById(blogId);

    if (blog && blog.author.toString() !== userId.toString()) {
      await blogRepository.createNotification({
        recipient: blog.author,
        sender: userId,
        blog: new Types.ObjectId(blogId),
        type: 'comment',
      });
    }

    res.json({ success: true, comment: newComment });
  } catch (error) {
    console.error(error);
    res.status(HttpStatus.INTERNAL_SERVER_ERROR).json({ success: false });
  }
};

export const toggelSaveBlog = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = extractSessionUserId(req.session.user);
    const { blogId } = req.body as Partial<ToggleBlogLikeBody>;

    if (!userId || !blogId) {
      res.status(HttpStatus.BAD_REQUEST).json({ success: false });
      return;
    }

    const user = await userRepository.findById(userId);
    if (!user) {
      res.status(HttpStatus.NOT_FOUND).json({ success: false });
      return;
    }

    const blogObjectId = new Types.ObjectId(blogId);
    const alreadySaved = user.savedBlogs.some((id) => id.toString() === blogId);

    if (alreadySaved) {
      user.savedBlogs = user.savedBlogs.filter((id) => id.toString() !== blogId);
    } else {
      user.savedBlogs.push(blogObjectId);
    }

    await user.save();
    res.json({ success: true, saved: !alreadySaved });
  } catch {
    res.status(HttpStatus.INTERNAL_SERVER_ERROR).json({ success: false });
  }
};

export const getSavedBlog = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = extractSessionUserId(req.session.user);
    if (!userId) {
      sendApiRedirect(req, res, '/login', HttpStatus.UNAUTHORIZED);
      return;
    }

    const userWithBlogs = (await (await userRepository.findById(userId))?.populate({
      path: 'savedBlogs',
      populate: { path: 'author', select: 'name' },
    }))?.toObject();

    const savedList = (userWithBlogs?.savedBlogs ?? []) as unknown as Array<
      BlogLean & { createdAt?: Date }
    >;

    const blogs = savedList
      .map((blog) => ({
        ...blog,
        isSaved: true,
      }))
      .sort(
        (a, b) =>
          new Date(b.createdAt ?? 0).getTime() - new Date(a.createdAt ?? 0).getTime(),
      );

    const users = await userRepository.findById(userId);
    sendApiResponse(res, 'savedBlogs', {
      users,
      blogs,
      user: req.session.user,
    });
  } catch (error) {
    console.error(error);
    res.status(HttpStatus.INTERNAL_SERVER_ERROR).json({ success: false });
  }
};

export const getStories = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = extractSessionUserId(req.session.user);
    if (!userId) {
      sendApiRedirect(req, res, '/login', HttpStatus.UNAUTHORIZED);
      return;
    }

    const rawBlogs = await blogRepository.findByAuthorLean(userId);
    const blogs = await enrichBlogsWithStats(rawBlogs, userId);
    const user = await userRepository.findById(userId);

    sendApiResponse(res, 'myStories', {
      blogs,
      user,
    });
  } catch (error) {
    console.error(error);
    res.status(HttpStatus.INTERNAL_SERVER_ERROR).json({ success: false });
  }
};

export const blogDelete = async (req: Request, res: Response): Promise<void> => {
  try {
    const blogId = getParam(req.params.id);
    const userId = extractSessionUserId(req.session.user);

    if (!blogId || !userId) {
      res.status(HttpStatus.BAD_REQUEST).json({ success: false });
      return;
    }

    const blog = await blogRepository.findById(blogId);
    if (!blog) {
      res.status(HttpStatus.NOT_FOUND).json({ success: false });
      return;
    }

    if (blog.author.toString() !== userId.toString()) {
      res.status(HttpStatus.FORBIDDEN).json({ success: false });
      return;
    }

    await blogRepository.deleteById(blogId);
    res.json({ success: true, message: 'Blog deleted successfully' });
  } catch {
    res.status(HttpStatus.INTERNAL_SERVER_ERROR).json({ success: false });
  }
};

export const editBlogGet = async (req: Request, res: Response): Promise<void> => {
  try {
    const blogId = getParam(req.params.id);
    const userId = extractSessionUserId(req.session.user);

    if (!blogId || !userId) {
      res.status(HttpStatus.BAD_REQUEST).json({ success: false });
      return;
    }

    const blog = await blogRepository.findById(blogId);
    if (!blog) {
      res.status(HttpStatus.NOT_FOUND).json({ success: false });
      return;
    }

    if (blog.author.toString() !== userId.toString()) {
      res.status(HttpStatus.FORBIDDEN).json({ success: false });
      return;
    }

    sendApiResponse(res, 'edit-blog', { blog });
  } catch {
    res.status(HttpStatus.INTERNAL_SERVER_ERROR).json({ success: false });
  }
};

export const editBlogPost = async (req: Request, res: Response): Promise<void> => {
  try {
    const { title, content } = req.body as Partial<CreateBlogBody>;
    const blogId = getParam(req.params.id);

    if (!blogId || !title || !content) {
      sendApiRedirect(req, res, '/notfound', HttpStatus.BAD_REQUEST);
      return;
    }

    await blogRepository.updateById(blogId, { title, content });
    sendApiRedirect(req, res, `/blogs/${blogId}`);
  } catch {
    sendApiRedirect(req, res, '/notfound', HttpStatus.INTERNAL_SERVER_ERROR);
  }
};

export const commentDelete = async (req: Request, res: Response): Promise<void> => {
  try {
    const commentId = getParam(req.params.id);
    if (!commentId) {
      res.status(HttpStatus.NOT_FOUND).json({ success: false });
      return;
    }

    const comment = await blogRepository.findCommentById(commentId);
    if (!comment) {
      res.status(HttpStatus.NOT_FOUND).json({ success: false });
      return;
    }

    await blogRepository.deleteCommentById(commentId);
    res.json({ success: true });
  } catch {
    res.status(HttpStatus.INTERNAL_SERVER_ERROR).json({ success: false });
  }
};

export const putEditBlog = async (req: Request, res: Response): Promise<void> => {
  try {
    const { title, content } = req.body as Partial<CreateBlogBody>;
    const blogId = getParam(req.params.id);

    if (!blogId || !title || !content) {
      res.status(HttpStatus.BAD_REQUEST).json({ success: false, message: 'Invalid blog data' });
      return;
    }

    await blogRepository.updateById(blogId, { title, content });
    res.json({ success: true });
  } catch {
    res.status(HttpStatus.INTERNAL_SERVER_ERROR).json({ success: false, message: 'Update failed' });
  }
};

export const putEditComment = async (req: Request, res: Response): Promise<void> => {
  try {
    const { comment } = req.body as Partial<EditCommentBody>;
    const commentId = getParam(req.params.id);
    const userId = extractSessionUserId(req.session.user);

    if (!commentId || !userId || !comment) {
      res.status(HttpStatus.BAD_REQUEST).json({ success: false, message: 'Invalid data' });
      return;
    }

    const updated = await blogRepository.updateCommentByOwner(commentId, userId, comment);

    if (!updated) {
      res.status(HttpStatus.UNAUTHORIZED).json({ success: false, message: 'Unauthorized' });
      return;
    }

    res.json({ success: true });
  } catch {
    res.status(HttpStatus.INTERNAL_SERVER_ERROR).json({ success: false, message: 'Update failed' });
  }
};

export const searchBlogs = async (req: Request, res: Response): Promise<void> => {
  try {
    const { q } = req.query as BlogSearchQuery;
    const query = typeof q === 'string' ? q.trim() : '';

    const blogs = query
      ? await blogRepository.searchPublicBlogs(query)
      : await blogRepository.findPublicBlogsLean();

    sendApiResponse(res, 'blogList', { blogs });
  } catch (error) {
    console.error('Search error:', error);
    res.status(HttpStatus.INTERNAL_SERVER_ERROR).json({ success: false, blogs: [] });
  }
};

export const getUnreadNotificationCount = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = extractSessionUserId(req.session.user);
    if (!userId) {
      res.json({ count: 0 });
      return;
    }

    const count = await blogRepository.countUnreadNotifications(userId);
    res.json({ count });
  } catch {
    res.json({ count: 0 });
  }
};

export const getNotifications = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = extractSessionUserId(req.session.user);
    if (!userId) {
      res.json([]);
      return;
    }

    const notifications = await blogRepository.findUnreadNotifications(userId, 30);
    res.json(notifications);
  } catch {
    res.json([]);
  }
};

export const markAllNotificationsRead = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = extractSessionUserId(req.session.user);
    if (!userId) {
      res.json({ success: false });
      return;
    }

    await blogRepository.markAllNotificationsRead(userId);
    res.json({ success: true });
  } catch {
    res.json({ success: false });
  }
};

export const getInsights = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = extractSessionUserId(req.session.user);
    if (!userId) {
      sendApiRedirect(req, res, '/login', HttpStatus.UNAUTHORIZED);
      return;
    }

    const fromDate = new Date();
    fromDate.setDate(fromDate.getDate() - 30);

    const postsCount = await blogRepository.countRecentPosts(userId, fromDate);
    const userBlogs = await blogRepository.findIdsByAuthor(userId);
    const blogIds = userBlogs.map((b) => b._id);

    const [likesReceived, commentsReceived, likesMade, commentsMade, users] = await Promise.all([
      blogRepository.countLikesReceived(blogIds, fromDate),
      blogRepository.countCommentsReceived(blogIds, fromDate),
      blogRepository.countLikesMade(userId, fromDate),
      blogRepository.countCommentsMade(userId, fromDate),
      userRepository.findById(userId),
    ]);

    const interactions = likesMade + commentsMade;
    sendApiResponse(res, 'blogInsights', {
      likes: likesReceived,
      comments: commentsReceived,
      posts: postsCount,
      interactions,
      users,
    });
  } catch (error) {
    console.error('Insights error:', error);
    res.status(HttpStatus.INTERNAL_SERVER_ERROR).json({
      success: false,
      message: 'Failed to load insights',
    });
  }
};
