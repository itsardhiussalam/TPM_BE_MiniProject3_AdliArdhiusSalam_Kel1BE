import { z } from 'zod';

export const createPaymentSchema = z.object({
  method: z
    .string({ error: 'Metode pembayaran wajib dipilih.' })
    .trim()
    .min(2, 'Metode pembayaran minimal 2 karakter.')
    .max(50, 'Metode pembayaran maksimal 50 karakter.'),
});

export const paymentOrderParamsSchema = z.object({
  orderCode: z
    .string({ error: 'Kode order wajib diisi.' })
    .trim()
    .min(4, 'Kode order tidak valid.')
    .max(50, 'Kode order maksimal 50 karakter.'),
});