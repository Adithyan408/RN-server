import express from 'express';
import { listCategories } from './category.controller.js';

export const router = express.Router();

router.get('/categories', listCategories);

export default router;
