import { Router } from 'express';
import { login, register } from '../controllers/authController.js';
import {
  loginRateLimiter,
  registerRateLimiter,
} from '../middlewares/rateLimiter.js';
import { validate } from '../middlewares/validate.js';
import { loginSchema, registerSchema } from '../validators/authValidator.js';

const router = Router();

router.post('/register', registerRateLimiter, validate({ body: registerSchema }), register);
router.post('/login', loginRateLimiter, validate({ body: loginSchema }), login);

export default router;