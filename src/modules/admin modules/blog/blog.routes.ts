import express from 'express';
import { adminAuth } from '../../../middlewares/auth.js';
import {
  blogSearchAdmin,
  blogsGet,
  commentDelete,
  detailedBlog,
  unblockBlockBlog,
} from './blog.controller.js';

export const router = express.Router();

router.get('/blogs', adminAuth, blogsGet);
router.get('/blogs/search', adminAuth, blogSearchAdmin);
router.get('/blogs/:id', adminAuth, detailedBlog);
router.patch('/blogs/block/:id', adminAuth, unblockBlockBlog);
router.delete('/blogs/comment/:id', adminAuth, commentDelete);

export default router;
