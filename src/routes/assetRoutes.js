import { Router } from 'express';
import { listAssetPrices } from '../controllers/assetController.js';
import { authMiddleware } from '../middlewares/authMiddleware.js';

const router = Router();

router.get('/', authMiddleware, listAssetPrices);

export default router;