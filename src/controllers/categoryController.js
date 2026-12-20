import { prisma } from '../utils/prismaClient.js';
import { sendSuccess } from '../utils/responseHelper.js';

export async function listCategories(_req, res, next) {
  try {
    const categories = await prisma.assetCategory.findMany({
      orderBy: { id: 'asc' },
      select: {
        id: true,
        name: true,
        description: true,
        createdAt: true,
      },
    });

    return sendSuccess(res, {
      statusCode: 200,
      message: 'Daftar kategori aset berhasil dimuat.',
      data: { categories },
    });
  } catch (error) {
    return next(error);
  }
}