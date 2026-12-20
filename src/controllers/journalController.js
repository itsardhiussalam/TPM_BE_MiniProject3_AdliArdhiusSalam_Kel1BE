import { env } from '../config/env.js';
import { ERROR_CODES } from '../constants/errorCodes.js';
import { getUserJournalAnalytics } from '../services/analyticsService.js';
import { AppError } from '../utils/AppError.js';
import { prisma } from '../utils/prismaClient.js';
import { sendSuccess } from '../utils/responseHelper.js';

const JOURNAL_INCLUDE = {
  category: {
    select: { id: true, name: true },
  },
};

function buildJournalWhereClause(userId, filters = {}) {
  const where = { userId };

  if (filters.categoryId) {
    where.categoryId = filters.categoryId;
  }
  if (filters.positionType) {
    where.positionType = filters.positionType;
  }
  if (filters.search) {
    where.OR = [
      { ticker: { contains: filters.search } },
      { strategyNote: { contains: filters.search } },
    ];
  }

  return where;
}

function escapeCsvCell(value, { isText = false } = {}) {
  if (value === null || value === undefined) return '';
  let str = String(value);

  // Cegah formula injection saat dibuka di Excel / spreadsheet
  if (isText && /^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }

  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export async function getBasicStats(req, res, next) {
  try {
    const grouped = await prisma.journalEntry.groupBy({
      by: ['positionType'],
      where: { userId: req.user.id },
      _count: { _all: true },
    });

    let spotBuyCount = 0;
    let longCount = 0;
    let shortCount = 0;

    for (const row of grouped) {
      if (row.positionType === 'SPOT_BUY') spotBuyCount = row._count._all;
      else if (row.positionType === 'LONG') longCount = row._count._all;
      else if (row.positionType === 'SHORT') shortCount = row._count._all;
    }

    const total = spotBuyCount + longCount + shortCount;
    const limit = req.user.role === 'FREE' ? env.freeJournalLimit : null;

    return sendSuccess(res, {
      statusCode: 200,
      message: 'Statistik dasar jurnal berhasil dimuat.',
      data: {
        total,
        spotBuyCount,
        longCount,
        shortCount,
        limit,
      },
    });
  } catch (error) {
    return next(error);
  }
}

export async function getAnalytics(req, res, next) {
  try {
    const analytics = await getUserJournalAnalytics(req.user.id);

    return sendSuccess(res, {
      statusCode: 200,
      message: 'Summary analytics berhasil dimuat.',
      data: analytics,
    });
  } catch (error) {
    return next(error);
  }
}

export async function exportJournalsCsv(req, res, next) {
  try {
    const { sortBy, order, ...filters } = req.validated.query;
    const where = buildJournalWhereClause(req.user.id, filters);

    const journals = await prisma.journalEntry.findMany({
      where,
      include: JOURNAL_INCLUDE,
      orderBy: [{ [sortBy]: order }, { id: 'desc' }],
    });

    const header = [
      'ID',
      'Ticker',
      'Category',
      'Position Type',
      'Entry Price (USD)',
      'Confidence Score (%)',
      'Strategy Note',
      'Created At',
      'Updated At',
    ].join(',');

    const rows = journals.map((entry) =>
      [
        escapeCsvCell(entry.id),
        escapeCsvCell(entry.ticker, { isText: true }),
        escapeCsvCell(entry.category?.name || '', { isText: true }),
        escapeCsvCell(entry.positionType, { isText: true }),
        escapeCsvCell(entry.entryPrice),
        escapeCsvCell(entry.confidenceScore),
        escapeCsvCell(entry.strategyNote || '', { isText: true }),
        escapeCsvCell(entry.createdAt.toISOString(), { isText: true }),
        escapeCsvCell(entry.updatedAt.toISOString(), { isText: true }),
      ].join(','),
    );

    const csvContent = `\uFEFF${[header, ...rows].join('\r\n')}`;
    const dateStamp = new Date().toISOString().slice(0, 10);
    const filename = `asset-tracker-journals-${dateStamp}.csv`;

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    return res.status(200).send(csvContent);
  } catch (error) {
    return next(error);
  }
}

export async function listJournals(req, res, next) {
  try {
    const { page, limit, sortBy, order, ...filters } = req.validated.query;
    const where = buildJournalWhereClause(req.user.id, filters);
    const skip = (page - 1) * limit;

    const [total, journals] = await Promise.all([
      prisma.journalEntry.count({ where }),
      prisma.journalEntry.findMany({
        where,
        include: JOURNAL_INCLUDE,
        orderBy: [{ [sortBy]: order }, { id: 'desc' }],
        skip,
        take: limit,
      }),
    ]);

    const totalPages = Math.max(1, Math.ceil(total / limit));

    return sendSuccess(res, {
      statusCode: 200,
      message: 'Daftar jurnal berhasil dimuat.',
      data: {
        journals,
        pagination: {
          total,
          page,
          limit,
          totalPages,
        },
      },
    });
  } catch (error) {
    return next(error);
  }
}

export async function getJournalById(req, res, next) {
  try {
    const { id } = req.validated.params;
    const journal = await prisma.journalEntry.findUnique({
      where: { id },
      include: JOURNAL_INCLUDE,
    });

    if (!journal) {
      throw AppError.fromCode(ERROR_CODES.RESOURCE_NOT_FOUND, 'Jurnal tidak ditemukan.');
    }
    if (journal.userId !== req.user.id) {
      throw AppError.fromCode(ERROR_CODES.OWNERSHIP_FORBIDDEN);
    }

    return sendSuccess(res, {
      statusCode: 200,
      message: 'Detail jurnal berhasil dimuat.',
      data: { journal },
    });
  } catch (error) {
    return next(error);
  }
}

export async function createJournal(req, res, next) {
  try {
    const {
      ticker,
      positionType,
      entryPrice,
      confidenceScore,
      categoryId,
      strategyNote,
    } = req.validated.body;

    const category = await prisma.assetCategory.findUnique({
      where: { id: categoryId },
      select: { id: true },
    });
    if (!category) {
      throw AppError.fromCode(
        ERROR_CODES.RESOURCE_NOT_FOUND,
        'Kategori aset tidak ditemukan.',
      );
    }

    const journal = await prisma.$transaction(async (tx) => {
      if (req.user.role === 'FREE') {
        const currentCount = await tx.journalEntry.count({
          where: { userId: req.user.id },
        });
        if (currentCount >= env.freeJournalLimit) {
          throw AppError.fromCode(
            ERROR_CODES.FREE_QUOTA_EXCEEDED,
            `Kuota jurnal akun FREE sudah penuh (${currentCount}/${env.freeJournalLimit}). Upgrade ke PREMIUM untuk jurnal tanpa batas.`,
          );
        }
      }

      return tx.journalEntry.create({
        data: {
          userId: req.user.id,
          categoryId,
          ticker,
          positionType,
          entryPrice,
          confidenceScore,
          strategyNote,
        },
        include: JOURNAL_INCLUDE,
      });
    });

    return sendSuccess(res, {
      statusCode: 201,
      message: 'Jurnal berhasil ditambahkan.',
      data: { journal },
    });
  } catch (error) {
    return next(error);
  }
}

export async function updateJournal(req, res, next) {
  try {
    const { id } = req.validated.params;
    const payload = req.validated.body;

    const existing = await prisma.journalEntry.findUnique({
      where: { id },
      include: JOURNAL_INCLUDE,
    });
    if (!existing) {
      throw AppError.fromCode(ERROR_CODES.RESOURCE_NOT_FOUND, 'Jurnal tidak ditemukan.');
    }
    if (existing.userId !== req.user.id) {
      throw AppError.fromCode(ERROR_CODES.OWNERSHIP_FORBIDDEN);
    }

    // Hanya update field yang dikirim dan nilainya benar-benar berubah
    const updateData = {};
    const fields = [
      'ticker',
      'positionType',
      'entryPrice',
      'confidenceScore',
      'categoryId',
      'strategyNote',
    ];

    for (const field of fields) {
      if (payload[field] !== undefined && payload[field] !== existing[field]) {
        updateData[field] = payload[field];
      }
    }

    if (Object.keys(updateData).length === 0) {
      return sendSuccess(res, {
        statusCode: 200,
        message: 'Tidak ada perubahan pada jurnal.',
        data: { journal: existing, changed: false },
      });
    }

    if (updateData.categoryId !== undefined) {
      const category = await prisma.assetCategory.findUnique({
        where: { id: updateData.categoryId },
        select: { id: true },
      });
      if (!category) {
        throw AppError.fromCode(
          ERROR_CODES.RESOURCE_NOT_FOUND,
          'Kategori aset tidak ditemukan.',
        );
      }
    }

    const journal = await prisma.journalEntry.update({
      where: { id },
      data: updateData,
      include: JOURNAL_INCLUDE,
    });

    return sendSuccess(res, {
      statusCode: 200,
      message: 'Jurnal berhasil diperbarui.',
      data: { journal, changed: true },
    });
  } catch (error) {
    return next(error);
  }
}

export async function deleteJournal(req, res, next) {
  try {
    const { id } = req.validated.params;

    const existing = await prisma.journalEntry.findUnique({
      where: { id },
      select: { id: true, userId: true },
    });
    if (!existing) {
      throw AppError.fromCode(ERROR_CODES.RESOURCE_NOT_FOUND, 'Jurnal tidak ditemukan.');
    }
    if (existing.userId !== req.user.id) {
      throw AppError.fromCode(ERROR_CODES.OWNERSHIP_FORBIDDEN);
    }

    await prisma.journalEntry.delete({ where: { id } });

    return sendSuccess(res, {
      statusCode: 200,
      message: 'Jurnal berhasil dihapus.',
      data: { deletedId: id },
    });
  } catch (error) {
    return next(error);
  }
}