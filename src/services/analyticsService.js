import { prisma } from '../utils/prismaClient.js';

const POSITION_ORDER = ['SPOT_BUY', 'LONG', 'SHORT'];
const EPSILON = 0.0001;

function round(value, digits = 2) {
  if (!Number.isFinite(value)) return 0;
  const result = Number(value.toFixed(digits));
  return Object.is(result, -0) ? 0 : result;
}

function getDirectionGroup(positionType) {
  return positionType === 'SHORT' ? 'BEARISH' : 'BULLISH';
}

function getMonthKey(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

export async function getUserJournalAnalytics(userId) {
  const [entries, assetPrices] = await Promise.all([
    prisma.journalEntry.findMany({
      where: { userId },
      include: { category: { select: { id: true, name: true } } },
      orderBy: { createdAt: 'asc' },
    }),
    prisma.assetPrice.findMany({
      select: { ticker: true, currentPrice: true },
    }),
  ]);

  const priceMap = new Map(
    assetPrices.map((item) => [item.ticker.toUpperCase(), item.currentPrice]),
  );

  // 1. Grouping DCA per (ticker, directionGroup)
  const groupMap = new Map();
  const typeMap = new Map();
  const categoryMap = new Map();

  let confidenceSum = 0;

  let lowCount = 0; // < 60%
  let midCount = 0; // 60% - 79%
  let highCount = 0; // >= 80%

  const now = new Date();
  const monthBuckets = [];
  const monthCountMap = new Map();
  for (let i = 5; i >= 0; i -= 1) {
    // Selalu set tanggal ke 1 agar tidak melompati bulan pendek (mis. Feb)
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = getMonthKey(d);
    const label = d.toLocaleDateString('id-ID', { month: 'short', year: '2-digit' });
    monthBuckets.push({ key, label });
    monthCountMap.set(key, 0);
  }

  for (const entry of entries) {
    const ticker = entry.ticker.toUpperCase();
    const directionGroup = getDirectionGroup(entry.positionType);
    const groupKey = `${ticker}::${directionGroup}`;

    if (!groupMap.has(groupKey)) {
      groupMap.set(groupKey, {
        ticker,
        directionGroup,
        entryCount: 0,
        priceSum: 0,
      });
    }
    const group = groupMap.get(groupKey);
    group.entryCount += 1;
    group.priceSum += entry.entryPrice;

    // Statistik per positionType
    if (!typeMap.has(entry.positionType)) {
      typeMap.set(entry.positionType, {
        positionType: entry.positionType,
        count: 0,
        confidenceSum: 0,
      });
    }
    const t = typeMap.get(entry.positionType);
    t.count += 1;
    t.confidenceSum += entry.confidenceScore;

    // Statistik per kategori
    const catName = entry.category?.name || 'Lainnya';
    if (!categoryMap.has(entry.categoryId)) {
      categoryMap.set(entry.categoryId, {
        categoryId: entry.categoryId,
        categoryName: catName,
        count: 0,
        confidenceSum: 0,
      });
    }
    const c = categoryMap.get(entry.categoryId);
    c.count += 1;
    c.confidenceSum += entry.confidenceScore;

    // Confidence total & buckets
    confidenceSum += entry.confidenceScore;
    if (entry.confidenceScore >= 80) {
      highCount += 1;
    } else if (entry.confidenceScore >= 60) {
      midCount += 1;
    } else {
      lowCount += 1;
    }

    // Tren 6 bulan terakhir
    const createdAt =
      entry.createdAt instanceof Date ? entry.createdAt : new Date(entry.createdAt);
    const mKey = getMonthKey(createdAt);
    if (monthCountMap.has(mKey)) {
      monthCountMap.set(mKey, monthCountMap.get(mKey) + 1);
    }
  }

  const groups = Array.from(groupMap.values())
    .map((g) => {
      const avgEntryPrice = g.priceSum / g.entryCount;
      const marketPrice = priceMap.get(g.ticker);
      const hasMarketPrice = typeof marketPrice === 'number' && Number.isFinite(marketPrice);

      if (!hasMarketPrice) {
        return {
          ticker: g.ticker,
          directionGroup: g.directionGroup,
          entryCount: g.entryCount,
          avgEntryPrice: round(avgEntryPrice, 4),
          hasMarketPrice: false,
          currentPrice: null,
          nominalDiff: null,
          roiPercent: null,
          diffFromMarketPercent: null,
          status: null,
        };
      }

      const nominalDiff =
        g.directionGroup === 'BEARISH'
          ? avgEntryPrice - marketPrice
          : marketPrice - avgEntryPrice;

      const roiPercent = avgEntryPrice > 0 ? (nominalDiff / avgEntryPrice) * 100 : 0;
      const diffFromMarketPercent =
        marketPrice > 0 ? ((avgEntryPrice - marketPrice) / marketPrice) * 100 : 0;

      let status = 'BREAKEVEN';
      if (nominalDiff > EPSILON) status = 'GAIN';
      else if (nominalDiff < -EPSILON) status = 'LOSS';

      return {
        ticker: g.ticker,
        directionGroup: g.directionGroup,
        entryCount: g.entryCount,
        avgEntryPrice: round(avgEntryPrice, 4),
        hasMarketPrice: true,
        currentPrice: round(marketPrice, 4),
        nominalDiff: round(nominalDiff, 4),
        roiPercent: round(roiPercent, 2),
        diffFromMarketPercent: round(diffFromMarketPercent, 2),
        status,
      };
    })
    .sort((a, b) => {
      if (a.hasMarketPrice !== b.hasMarketPrice) return a.hasMarketPrice ? -1 : 1;
      if (a.hasMarketPrice && b.hasMarketPrice && a.roiPercent !== b.roiPercent) {
        return b.roiPercent - a.roiPercent;
      }
      return a.ticker.localeCompare(b.ticker);
    });

  const pricedGroups = groups.filter((g) => g.hasMarketPrice);
  const avgRoiPercent = pricedGroups.length
    ? round(
        pricedGroups.reduce((acc, g) => acc + g.roiPercent, 0) / pricedGroups.length,
        2,
      )
    : null;

  const gainCount = pricedGroups.filter((g) => g.status === 'GAIN').length;
  const lossCount = pricedGroups.filter((g) => g.status === 'LOSS').length;
  const breakevenCount = pricedGroups.filter((g) => g.status === 'BREAKEVEN').length;

  const bestPerformer = pricedGroups.length
    ? {
        ticker: pricedGroups[0].ticker,
        directionGroup: pricedGroups[0].directionGroup,
        roiPercent: pricedGroups[0].roiPercent,
      }
    : null;

  const worstItem = pricedGroups.length ? pricedGroups[pricedGroups.length - 1] : null;
  const worstPerformer = worstItem
    ? {
        ticker: worstItem.ticker,
        directionGroup: worstItem.directionGroup,
        roiPercent: worstItem.roiPercent,
      }
    : null;

  const overallAvgConfidence = entries.length
    ? round(confidenceSum / entries.length, 1)
    : 0;

  const byPositionType = POSITION_ORDER.filter((type) => typeMap.has(type)).map((type) => {
    const item = typeMap.get(type);
    return {
      positionType: item.positionType,
      count: item.count,
      avgConfidence: round(item.confidenceSum / item.count, 1),
    };
  });

  const byCategory = Array.from(categoryMap.values())
    .map((item) => ({
      categoryId: item.categoryId,
      categoryName: item.categoryName,
      count: item.count,
      avgConfidence: round(item.confidenceSum / item.count, 1),
    }))
    .sort((a, b) => b.count - a.count);

  const confidenceBuckets = [
    { label: 'Tinggi (>= 80%)', count: highCount },
    { label: 'Sedang (60–79%)', count: midCount },
    { label: 'Rendah (< 60%)', count: lowCount },
  ];

  const monthlyTrend = monthBuckets.map((m) => ({
    month: m.key,
    label: m.label,
    count: monthCountMap.get(m.key) || 0,
  }));

  return {
    overview: {
      avgRoiPercent,
      totalGroups: groups.length,
      gainCount,
      lossCount,
      breakevenCount,
      overallAvgConfidence,
      bestPerformer,
      worstPerformer,
    },
    groups,
    byPositionType,
    byCategory,
    confidenceBuckets,
    monthlyTrend,
  };
}