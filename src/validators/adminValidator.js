import { z } from 'zod';

const emptyToUndefined = (val) =>
  typeof val === 'string' && val.trim() === '' ? undefined : val;

export const adminUserIdParamsSchema = z.object({
  id: z.coerce
    .number({ error: 'ID pengguna tidak valid.' })
    .int('ID pengguna harus berupa bilangan bulat.')
    .positive('ID pengguna tidak valid.'),
});

export const listAdminUsersQuerySchema = z.object({
  page: z.preprocess(emptyToUndefined, z.coerce.number().int().min(1).default(1)),
  limit: z.preprocess(emptyToUndefined, z.coerce.number().int().min(1).max(100).default(10)),
  search: z.preprocess(emptyToUndefined, z.string().trim().max(100).optional()),
  role: z.preprocess(emptyToUndefined, z.enum(['FREE', 'PREMIUM', 'ADMIN']).optional()),
});

export const updateUserRoleSchema = z.object({
  role: z.enum(['FREE', 'PREMIUM'], {
    error: 'Role target hanya boleh FREE atau PREMIUM.',
  }),
});

export const renameUserSchema = z.object({
  name: z
    .string({ error: 'Nama baru wajib diisi.' })
    .trim()
    .min(2, 'Nama minimal 2 karakter.')
    .max(100, 'Nama maksimal 100 karakter.'),
});

export const resetUserPasswordSchema = z.object({
  newPassword: z
    .string({ error: 'Password baru wajib diisi.' })
    .min(6, 'Password baru minimal 6 karakter.')
    .max(72, 'Password baru maksimal 72 karakter.'),
});