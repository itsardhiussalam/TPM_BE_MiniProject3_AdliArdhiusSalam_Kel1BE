import { Router } from 'express';
import {
  deleteUser,
  listUsers,
  renameUser,
  resetUserPassword,
  updateUserRole,
} from '../controllers/adminController.js';
import { authMiddleware } from '../middlewares/authMiddleware.js';
import { requireRole } from '../middlewares/roleMiddleware.js';
import { validate } from '../middlewares/validate.js';
import {
  adminUserIdParamsSchema,
  listAdminUsersQuerySchema,
  renameUserSchema,
  resetUserPasswordSchema,
  updateUserRoleSchema,
} from '../validators/adminValidator.js';

const router = Router();

router.use(authMiddleware, requireRole('ADMIN'));

router.get('/users', validate({ query: listAdminUsersQuerySchema }), listUsers);
router.patch(
  '/users/:id/name',
  validate({ params: adminUserIdParamsSchema, body: renameUserSchema }),
  renameUser,
);
router.patch(
  '/users/:id/password',
  validate({ params: adminUserIdParamsSchema, body: resetUserPasswordSchema }),
  resetUserPassword,
);
router.patch(
  '/users/:id/role',
  validate({ params: adminUserIdParamsSchema, body: updateUserRoleSchema }),
  updateUserRole,
);
router.delete(
  '/users/:id',
  validate({ params: adminUserIdParamsSchema }),
  deleteUser,
);

export default router;