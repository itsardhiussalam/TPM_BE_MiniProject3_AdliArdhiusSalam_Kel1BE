import { Router } from 'express';
import { listCategories } from '../controllers/categoryController.js';
import { authMiddleware } from '../middlewares/authMiddleware.js';

const router = Router();

router.get('/', authMiddleware, listCategories);

export default router;