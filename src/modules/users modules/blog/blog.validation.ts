import { z } from 'zod';

export const createBlogSchema = z.object({
  title: z.string().trim().min(3, 'Title must be at least 3 characters').max(200),
  content: z.string().trim().min(1, 'Content is required'),
});

export const editBlogSchema = z.object({
  title: z.string().trim().min(3, 'Title must be at least 3 characters').max(200),
  content: z.string().trim().min(1, 'Content is required'),
});

export const blogIdBodySchema = z.object({
  blogId: z.string().trim().min(1, 'Blog ID is required'),
});

export const addCommentSchema = z.object({
  blogId: z.string().trim().min(1, 'Blog ID is required'),
  comment: z.string().trim().min(1, 'Comment is required').max(500),
});

export const editCommentSchema = z.object({
  comment: z.string().trim().min(1, 'Comment is required').max(500),
});

export const blogIdParamSchema = z.object({
  id: z.string().trim().min(1, 'ID is required'),
});

export const blogSearchQuerySchema = z.object({
  q: z.string().optional(),
});

export type CreateBlogInput = z.infer<typeof createBlogSchema>;
export type EditBlogInput = z.infer<typeof editBlogSchema>;
export type BlogIdBodyInput = z.infer<typeof blogIdBodySchema>;
export type AddCommentInput = z.infer<typeof addCommentSchema>;
export type EditCommentInput = z.infer<typeof editCommentSchema>;
export type BlogSearchQueryInput = z.infer<typeof blogSearchQuerySchema>;
