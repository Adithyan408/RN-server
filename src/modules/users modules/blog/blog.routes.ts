import express from 'express';
import { userAuth } from '../../../middlewares/auth.js';
import {
  blogComment,
  blogInsights,
  blogLike,
  blogList,
  blogSearch,
  deleteBlog,
  deleteComment,
  editBlog,
  editComment,
  getEditBlog,
  getSingleBlog,
  loadAddBlog,
  notificationGet,
  postCreateBlog,
  postEditBlog,
  readNotification,
  savedBlog,
  saveToggleBlog,
  stories,
  unReadNotification,
} from './blog.controller.js';

export const router = express.Router();

router.get('/blog', userAuth, blogList);
router.get('/blog/addBlog', userAuth, loadAddBlog);
router.post('/blog/addBlog', userAuth, postCreateBlog);
router.get('/blogs/:id', userAuth, getSingleBlog);
router.post('/blog/like', userAuth, blogLike);
router.post('/blog/comment', userAuth, blogComment);
router.get('/blog/library', userAuth, savedBlog);
router.post('/blogs/save', userAuth, saveToggleBlog);
router.get('/blog/stories', userAuth, stories);
router.delete('/blog/delete/:id', userAuth, deleteBlog);
router.get('/blog/edit/:id', userAuth, getEditBlog);
router.post('/blog/edit/:id', userAuth, postEditBlog);
router.delete('/blog/comment/:id', userAuth, deleteComment);
router.put('/blog/edit/:id', userAuth, editBlog);
router.put('/blog/comment/:id', userAuth, editComment);
router.get('/blog/search', userAuth, blogSearch);
router.get('/notifications', userAuth, notificationGet);
router.get('/notifications/unread-count', userAuth, unReadNotification);
router.post('/notifications/mark-all-read', userAuth, readNotification);
router.get('/insights', userAuth, blogInsights);

export default router;
