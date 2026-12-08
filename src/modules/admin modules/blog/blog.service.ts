import type { Request, Response } from 'express';
import { HttpStatus } from '../../../shared/constants/httpStatus.js';
import { sendApiResponse } from '../../../shared/utils/apiResponse.js';
import { getParam } from '../../../shared/utils/request.js';
import { adminBlogRepository } from './blog.repository.js';
import type { AdminBlogSearchQuery, AdminBlogWithStats } from './blog.types.js';

export const getBlogs = async (_req: Request, res: Response): Promise<void> => {
  try {
    const rawBlogs = await adminBlogRepository.findAllLean();
    const blogIds = rawBlogs.map((b) => b._id);

    const [likeMap, commentMap, user] = await Promise.all([
      adminBlogRepository.aggregateLikes(blogIds),
      adminBlogRepository.aggregateComments(blogIds),
      adminBlogRepository.findAllUsers(),
    ]);

    const blogs: AdminBlogWithStats[] = rawBlogs.map((blog) => ({
      ...blog,
      likeCount: likeMap[blog._id.toString()] ?? 0,
      commentCount: commentMap[blog._id.toString()] ?? 0,
    }));

    sendApiResponse(res, 'blogs', {
      blogs,
      user,
    });
  } catch (error) {
    console.error(error);
    res.status(HttpStatus.INTERNAL_SERVER_ERROR).json({ success: false, message: 'Failed to load blogs' });
  }
};

export const getBlogDetails = async (req: Request, res: Response): Promise<void> => {
  try {
    const blogId = getParam(req.params.id);
    const admin = req.session.admin;

    if (!blogId) {
      sendApiResponse(res, '404', { message: 'Blog not found' }, HttpStatus.NOT_FOUND);
      return;
    }

    const blog = await adminBlogRepository.findByIdWithAuthorLean(blogId);
    if (!blog) {
      sendApiResponse(res, '404', { message: 'Blog not found' }, HttpStatus.NOT_FOUND);
      return;
    }

    const [likeCount, comments] = await Promise.all([
      adminBlogRepository.countLikes(blogId),
      adminBlogRepository.findCommentsByBlogLean(blogId),
    ]);

    sendApiResponse(res, 'detailed-blog', {
      blog,
      comments,
      likeCount,
      admin,
    });
  } catch (error) {
    console.error('Admin blog detail error:', error);
    res
      .status(HttpStatus.INTERNAL_SERVER_ERROR)
      .json({ success: false, message: 'Failed to load blog details' });
  }
};

export const blockUnblockBlog = async (req: Request, res: Response): Promise<void> => {
  try {
    const blogId = getParam(req.params.id);
    if (!blogId) {
      res.status(HttpStatus.NOT_FOUND).json({ success: false, message: 'Blog not found' });
      return;
    }

    const blog = await adminBlogRepository.findById(blogId);
    if (!blog) {
      res.status(HttpStatus.NOT_FOUND).json({ success: false, message: 'Blog not found' });
      return;
    }

    blog.isBlocked = !blog.isBlocked;
    await blog.save();

    res.json({
      success: true,
      isBlocked: blog.isBlocked,
    });
  } catch (error) {
    console.error('Block blog error:', error);
    res.status(HttpStatus.INTERNAL_SERVER_ERROR).json({ success: false });
  }
};

export const deleteCommentAdmin = async (req: Request, res: Response): Promise<void> => {
  try {
    const commentId = getParam(req.params.id);
    if (!commentId) {
      res.status(HttpStatus.BAD_REQUEST).json({ success: false, message: 'Comment not found' });
      return;
    }

    const deleted = await adminBlogRepository.deleteCommentById(commentId);

    if (!deleted) {
      res.status(HttpStatus.BAD_REQUEST).json({ success: false, message: 'Comment not found' });
      return;
    }

    res.json({ success: true });
  } catch (error) {
    console.error('Admin delete comment error:', error);
    res.status(HttpStatus.INTERNAL_SERVER_ERROR).json({ success: false });
  }
};

export const adminBlogSearch = async (req: Request, res: Response): Promise<void> => {
  try {
    if (!req.session.admin) {
      res.status(HttpStatus.UNAUTHORIZED).json({ success: false, blogs: [] });
      return;
    }

    const { q } = req.query as AdminBlogSearchQuery;
    const query = typeof q === 'string' ? q.trim() : '';

    const blogs = query
      ? await adminBlogRepository.searchBlogs(query)
      : await adminBlogRepository.findAllLean();

    sendApiResponse(res, 'blogListAdmin', { blogs });
  } catch (error) {
    console.error('Search error:', error);
    res.status(HttpStatus.INTERNAL_SERVER_ERROR).json({ success: false, blogs: [] });
  }
};
