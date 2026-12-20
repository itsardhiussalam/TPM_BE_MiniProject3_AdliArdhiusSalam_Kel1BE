import { Router } from 'express';
import {
  createJournal,
  deleteJournal,
  exportJournalsCsv,
  getAnalytics,
  getBasicStats,
  getJournalById,
  listJournals,
  updateJournal,
} from '../controllers/journalController.js';
import { authMiddleware } from '../middlewares/authMiddleware.js';
import {
  forbidAdminForJournal,
  requireRole,
} from '../middlewares/roleMiddleware.js';
import { validate } from '../middlewares/validate.js';
import {
  createJournalSchema,
  exportJournalQuerySchema,
  journalIdParamsSchema,
  listJournalQuerySchema,
  updateJournalSchema,
} from '../validators/journalValidator.js';

const router = Router();

router.use(authMiddleware, forbidAdminForJournal);

// Rute statis wajib didaftarkan sebelum /:id
router.get('/stats/basic', getBasicStats);
router.get('/stats/analytics', requireRole('PREMIUM'), getAnalytics);
router.get(
  '/export',
  requireRole('PREMIUM'),
  validate({ query: exportJournalQuerySchema }),
  exportJournalsCsv,
);

router.get('/', validate({ query: listJournalQuerySchema }), listJournals);
router.post('/', validate({ body: createJournalSchema }), createJournal);
router.get('/:id', validate({ params: journalIdParamsSchema }), getJournalById);
router.put(
  '/:id',
  validate({ params: journalIdParamsSchema, body: updateJournalSchema }),
  updateJournal,
);
router.delete('/:id', validate({ params: journalIdParamsSchema }), deleteJournal);

export default router;