import type { Request, Response } from 'express';
import {
  addComment,
  blogDelete,
  commentDelete,
  createBlog,
  editBlogGet,
  editBlogPost,
  getInsights,
  getNotifications,
  getSavedBlog,
  getStories,
  getUnreadNotificationCount,
  listBlog,
  loadCreateBlog,
  markAllNotificationsRead,
  putEditBlog,
  putEditComment,
  searchBlogs,
  singleBlog,
  toggelSaveBlog,
  toggleBlogLike,
} from './blog.service.js';

export const blogList = async (req: Request, res: Response): Promise<void> => {
  await listBlog(req, res);
};

export const loadAddBlog = async (req: Request, res: Response): Promise<void> => {
  await loadCreateBlog(req, res);
};

export const postCreateBlog = async (req: Request, res: Response): Promise<void> => {
  await createBlog(req, res);
};

export const getSingleBlog = async (req: Request, res: Response): Promise<void> => {
  await singleBlog(req, res);
};

export const blogLike = async (req: Request, res: Response): Promise<void> => {
  await toggleBlogLike(req, res);
};

export const blogComment = async (req: Request, res: Response): Promise<void> => {
  await addComment(req, res);
};

export const savedBlog = async (req: Request, res: Response): Promise<void> => {
  await getSavedBlog(req, res);
};

export const saveToggleBlog = async (req: Request, res: Response): Promise<void> => {
  await toggelSaveBlog(req, res);
};

export const stories = async (req: Request, res: Response): Promise<void> => {
  await getStories(req, res);
};

export const deleteBlog = async (req: Request, res: Response): Promise<void> => {
  await blogDelete(req, res);
};

export const getEditBlog = async (req: Request, res: Response): Promise<void> => {
  await editBlogGet(req, res);
};

export const postEditBlog = async (req: Request, res: Response): Promise<void> => {
  await editBlogPost(req, res);
};

export const deleteComment = async (req: Request, res: Response): Promise<void> => {
  await commentDelete(req, res);
};

export const editBlog = async (req: Request, res: Response): Promise<void> => {
  await putEditBlog(req, res);
};

export const editComment = async (req: Request, res: Response): Promise<void> => {
  await putEditComment(req, res);
};

export const blogSearch = async (req: Request, res: Response): Promise<void> => {
  await searchBlogs(req, res);
};

export const unReadNotification = async (req: Request, res: Response): Promise<void> => {
  await getUnreadNotificationCount(req, res);
};

export const notificationGet = async (req: Request, res: Response): Promise<void> => {
  await getNotifications(req, res);
};

export const readNotification = async (req: Request, res: Response): Promise<void> => {
  await markAllNotificationsRead(req, res);
};

export const blogInsights = async (req: Request, res: Response): Promise<void> => {
  await getInsights(req, res);
};
