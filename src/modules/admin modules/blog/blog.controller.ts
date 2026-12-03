import type { Request, Response } from 'express';
import {
  adminBlogSearch,
  blockUnblockBlog,
  deleteCommentAdmin,
  getBlogDetails,
  getBlogs,
} from './blog.service.js';

export const blogsGet = async (req: Request, res: Response): Promise<void> => {
  await getBlogs(req, res);
};

export const detailedBlog = async (req: Request, res: Response): Promise<void> => {
  await getBlogDetails(req, res);
};

export const unblockBlockBlog = async (req: Request, res: Response): Promise<void> => {
  await blockUnblockBlog(req, res);
};

export const commentDelete = async (req: Request, res: Response): Promise<void> => {
  await deleteCommentAdmin(req, res);
};

export const blogSearchAdmin = async (req: Request, res: Response): Promise<void> => {
  await adminBlogSearch(req, res);
};
