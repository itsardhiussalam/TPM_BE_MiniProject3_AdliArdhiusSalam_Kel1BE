import { z } from 'zod';

const emptyToUndefined = (val) =>
  typeof val === 'string' && val.trim() === '' ? undefined : val;

const tickerSchema = z
  .string({ error: 'Ticker aset wajib diisi.' })
  .trim()
  .toUpperCase()
  .min(1, 'Ticker aset wajib diisi.')
  .max(20, 'Ticker aset maksimal 20 karakter.')
  .regex(/^[A-Z0-9._/-]+$/, 'Ticker hanya boleh berisi huruf, angka, titik, _, /, atau -.');

const positionTypeSchema = z.enum(['SPOT_BUY', 'LONG', 'SHORT'], {
  error: 'positionType harus SPOT_BUY, LONG, atau SHORT.',
});

const entryPriceSchema = z.coerce
  .number({ error: 'Harga entry harus berupa angka.' })
  .finite('Harga entry tidak valid.')
  .positive('Harga entry harus lebih besar dari 0.');

const confidenceScoreSchema = z.coerce
  .number({ error: 'Confidence score harus berupa angka.' })
  .int('Confidence score harus berupa bilangan bulat.')
  .min(1, 'Confidence score minimal 1.')
  .max(100, 'Confidence score maksimal 100.');

const categoryIdSchema = z.coerce
  .number({ error: 'Kategori harus berupa ID angka valid.' })
  .int('ID kategori harus berupa bilangan bulat.')
  .positive('ID kategori tidak valid.');

export const journalIdParamsSchema = z.object({
  id: z.coerce
    .number({ error: 'ID jurnal tidak valid.' })
    .int('ID jurnal harus berupa bilangan bulat.')
    .positive('ID jurnal tidak valid.'),
});

export const createJournalSchema = z.object({
  ticker: tickerSchema,
  positionType: positionTypeSchema.default('SPOT_BUY'),
  entryPrice: entryPriceSchema,
  confidenceScore: confidenceScoreSchema,
  categoryId: categoryIdSchema,
  strategyNote: z.preprocess(
    (val) => {
      if (val === undefined || val === null) return null;
      if (typeof val === 'string') {
        const trimmed = val.trim();
        return trimmed === '' ? null : trimmed;
      }
      return val;
    },
    z.string().max(2000, 'Catatan strategi maksimal 2000 karakter.').nullable(),
  ),
});

export const updateJournalSchema = z
  .object({
    ticker: tickerSchema.optional(),
    positionType: positionTypeSchema.optional(),
    entryPrice: entryPriceSchema.optional(),
    confidenceScore: confidenceScoreSchema.optional(),
    categoryId: categoryIdSchema.optional(),
    strategyNote: z.preprocess(
      (val) => {
        if (val === undefined) return undefined;
        if (val === null) return null;
        if (typeof val === 'string') {
          const trimmed = val.trim();
          return trimmed === '' ? undefined : trimmed;
        }
        return val;
      },
      z.string().max(2000, 'Catatan strategi maksimal 2000 karakter.').nullable().optional(),
    ),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Minimal satu field harus dikirim untuk memperbarui jurnal.',
  });

export const listJournalQuerySchema = z.object({
  page: z.preprocess(emptyToUndefined, z.coerce.number().int().min(1).default(1)),
  limit: z.preprocess(emptyToUndefined, z.coerce.number().int().min(1).max(100).default(10)),
  search: z.preprocess(emptyToUndefined, z.string().trim().max(100).optional()),
  categoryId: z.preprocess(emptyToUndefined, categoryIdSchema.optional()),
  positionType: z.preprocess(emptyToUndefined, positionTypeSchema.optional()),
  sortBy: z.preprocess(
    emptyToUndefined,
    z.enum(['createdAt', 'updatedAt', 'entryPrice', 'confidenceScore', 'ticker']).default('createdAt'),
  ),
  order: z.preprocess(emptyToUndefined, z.enum(['asc', 'desc']).default('desc')),
});

export const exportJournalQuerySchema = listJournalQuerySchema.omit({
  page: true,
  limit: true,
});