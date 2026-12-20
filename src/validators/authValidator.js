import { z } from 'zod';

const emailSchema = z
  .string({ error: 'Email wajib diisi.' })
  .trim()
  .toLowerCase()
  .min(1, 'Email wajib diisi.')
  .max(150, 'Email maksimal 150 karakter.')
  .pipe(z.email('Format email tidak valid.'));

export const registerSchema = z.object({
  name: z
    .string({ error: 'Nama wajib diisi.' })
    .trim()
    .min(2, 'Nama minimal 2 karakter.')
    .max(100, 'Nama maksimal 100 karakter.'),
  email: emailSchema,
  password: z
    .string({ error: 'Password wajib diisi.' })
    .min(6, 'Password minimal 6 karakter.')
    .max(72, 'Password maksimal 72 karakter.'),
});

export const loginSchema = z.object({
  email: emailSchema,
  password: z
    .string({ error: 'Password wajib diisi.' })
    .min(1, 'Password wajib diisi.')
    .max(72, 'Password maksimal 72 karakter.'),
});