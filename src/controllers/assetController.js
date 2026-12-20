import { prisma } from '../utils/prismaClient.js';
import { sendSuccess } from '../utils/responseHelper.js';

export async function listAssetPrices(_req, res, next) {
  try {
    const assets = await prisma.assetPrice.findMany({
      orderBy: { ticker: 'asc' },
      select: {
        id: true,
        ticker: true,
        assetName: true,
        currentPrice: true,
        updatedAt: true,
      },
    });

    return sendSuccess(res, {
      statusCode: 200,
      message: 'Daftar harga dummy aset berhasil dimuat.',
      data: { assets },
    });
  } catch (error) {
    return next(error);
  }
}