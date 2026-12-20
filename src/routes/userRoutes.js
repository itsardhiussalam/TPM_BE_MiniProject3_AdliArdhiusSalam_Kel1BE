import { Router } from 'express';
import {
  deleteMyAvatar,
  getMe,
  updateMe,
  uploadMyAvatar,
} from '../controllers/userController.js';
import { authMiddleware } from '../middlewares/authMiddleware.js';
import { uploadAvatarMiddleware } from '../middlewares/upload.js';
import { validate } from '../middlewares/validate.js';
import { updateProfileSchema } from '../validators/userValidator.js';

const router = Router();

router.use(authMiddleware);

router.get('/me', getMe);
router.patch('/me', validate({ body: updateProfileSchema }), updateMe);
router.put('/me/avatar', uploadAvatarMiddleware, uploadMyAvatar);
router.delete('/me/avatar', deleteMyAvatar);

export default router;