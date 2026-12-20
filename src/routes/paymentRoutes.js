import { Router } from 'express';
import {
  cancelPayment,
  confirmPayment,
  createCheckout,
  getMyPayments,
} from '../controllers/paymentController.js';
import { authMiddleware } from '../middlewares/authMiddleware.js';
import { forbidAdminForJournal } from '../middlewares/roleMiddleware.js';
import { validate } from '../middlewares/validate.js';
import {
  createPaymentSchema,
  paymentOrderParamsSchema,
} from '../validators/paymentValidator.js';

const router = Router();

router.use(authMiddleware, forbidAdminForJournal);

router.get('/me', getMyPayments);
router.post('/checkout', validate({ body: createPaymentSchema }), createCheckout);
router.post(
  '/:orderCode/confirm',
  validate({ params: paymentOrderParamsSchema }),
  confirmPayment,
);
router.post(
  '/:orderCode/cancel',
  validate({ params: paymentOrderParamsSchema }),
  cancelPayment,
);

export default router;