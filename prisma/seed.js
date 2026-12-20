import 'dotenv/config';
import bcrypt from 'bcrypt';
import { PrismaMariaDb } from '@prisma/adapter-mariadb';
import { PrismaClient } from '../src/generated/prisma/index.js';

const connectionUrl = process.env.DATABASE_URL;
if (!connectionUrl) {
  throw new Error('DATABASE_URL belum diatur di file .env');
}

const adapter = new PrismaMariaDb(connectionUrl);
const prisma = new PrismaClient({ adapter });

const SALT_ROUNDS = 10;
const PREMIUM_DURATION_DAYS = Number(process.env.PREMIUM_DURATION_DAYS) || 30;

function daysFromNow(days) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return date;
}

function monthsAgo(months, dayOffset = 0) {
  const date = new Date();
  date.setMonth(date.getMonth() - months);
  date.setDate(Math.max(1, Math.min(28, date.getDate() + dayOffset)));
  return date;
}

const categoriesData = [
  { name: 'US Stock', description: 'Saham perusahaan Amerika Serikat (NASDAQ / NYSE)' },
  { name: 'Crypto', description: 'Aset kripto spot dan derivatif mayor' },
  { name: 'Commodity', description: 'Komoditas logam mulia dan energi' },
  { name: 'Forex', description: 'Pasangan mata uang asing utama' },
];

const assetPricesData = [
  // US Stock (8)
  { ticker: 'NVDA', assetName: 'NVIDIA Corporation', currentPrice: 100 },
  { ticker: 'AAPL', assetName: 'Apple Inc.', currentPrice: 145 },
  { ticker: 'MSFT', assetName: 'Microsoft Corporation', currentPrice: 180 },
  { ticker: 'TSLA', assetName: 'Tesla Inc.', currentPrice: 165 },
  { ticker: 'AMZN', assetName: 'Amazon.com Inc.', currentPrice: 155 },
  { ticker: 'META', assetName: 'Meta Platforms Inc.', currentPrice: 190 },
  { ticker: 'AMD', assetName: 'Advanced Micro Devices', currentPrice: 120 },
  { ticker: 'GOOGL', assetName: 'Alphabet Inc.', currentPrice: 140 },
  // Crypto (6)
  { ticker: 'BTCUSDT', assetName: 'Bitcoin / USDT', currentPrice: 195 },
  { ticker: 'ETHUSDT', assetName: 'Ethereum / USDT', currentPrice: 175 },
  { ticker: 'SOLUSDT', assetName: 'Solana / USDT', currentPrice: 130 },
  { ticker: 'AVAXUSDT', assetName: 'Avalanche / USDT', currentPrice: 115 },
  { ticker: 'LINKUSDT', assetName: 'Chainlink / USDT', currentPrice: 110 },
  { ticker: 'SUIUSDT', assetName: 'Sui / USDT', currentPrice: 105 },
  // Commodity (3)
  { ticker: 'XAUUSD', assetName: 'Gold / USD', currentPrice: 185 },
  { ticker: 'XAGUSD', assetName: 'Silver / USD', currentPrice: 125 },
  { ticker: 'USOIL', assetName: 'Crude Oil WTI', currentPrice: 135 },
  // Forex (3)
  { ticker: 'EURUSD', assetName: 'Euro / US Dollar', currentPrice: 108 },
  { ticker: 'USDJPY', assetName: 'US Dollar / Japanese Yen', currentPrice: 150 },
  { ticker: 'GBPUSD', assetName: 'British Pound / US Dollar', currentPrice: 118 },
];

const usersSeed = [
  { name: 'free1', email: 'free1@assettracker.local', plainPassword: 'free123', role: 'FREE' },
  { name: 'free2', email: 'free2@assettracker.local', plainPassword: 'free234', role: 'FREE' },
  { name: 'free3', email: 'free3@assettracker.local', plainPassword: 'free345', role: 'FREE' },
  { name: 'premium1', email: 'premium1@assettracker.local', plainPassword: 'premium123', role: 'PREMIUM' },
  { name: 'premium2', email: 'premium2@assettracker.local', plainPassword: 'premium234', role: 'PREMIUM' },
  { name: 'premium3', email: 'premium3@assettracker.local', plainPassword: 'premium345', role: 'PREMIUM' },
  { name: 'admin', email: 'admin@assettracker.local', plainPassword: 'admin123', role: 'ADMIN' },
];

async function main() {
  console.log('Memulai proses seeding Asset Tracker Journal (Mini Project 3)...');

  // 1. Seed AssetCategory (idempoten)
  const categoryMap = new Map();
  for (const cat of categoriesData) {
    const record = await prisma.assetCategory.upsert({
      where: { name: cat.name },
      update: { description: cat.description },
      create: cat,
    });
    categoryMap.set(record.name, record.id);
  }
  console.log(`✔ ${categoryMap.size} kategori aset siap.`);

  // 2. Seed AssetPrice (idempoten, rentang 100-200)
  for (const item of assetPricesData) {
    await prisma.assetPrice.upsert({
      where: { ticker: item.ticker },
      update: { assetName: item.assetName, currentPrice: item.currentPrice },
      create: item,
    });
  }
  console.log(`✔ ${assetPricesData.length} harga dummy AssetPrice siap.`);

  // 3. Seed Users (idempoten, bcrypt salt 10)
  const userMap = new Map();
  for (const u of usersSeed) {
    const hashedPassword = await bcrypt.hash(u.plainPassword, SALT_ROUNDS);
    const premiumExpiresAt = u.role === 'PREMIUM' ? daysFromNow(PREMIUM_DURATION_DAYS) : null;

    const user = await prisma.user.upsert({
      where: { email: u.email },
      update: {
        name: u.name,
        password: hashedPassword,
        role: u.role,
        premiumExpiresAt
      },
      create: {
        name: u.name,
        email: u.email,
        password: hashedPassword,
        role: u.role,
        premiumExpiresAt,
      },
    });
    userMap.set(u.name, user);
  }
  console.log(`✔ ${userMap.size} akun pengguna dummy siap.`);

  // 4. Seed JournalEntry (hanya jika tabel masih kosong agar idempoten)
  const existingJournalCount = await prisma.journalEntry.count();
  if (existingJournalCount > 0) {
    console.log(`ℹ Tabel JournalEntry sudah memiliki ${existingJournalCount} baris. Lewati seeding jurnal.`);
    return;
  }

  const usStockId = categoryMap.get('US Stock');
  const cryptoId = categoryMap.get('Crypto');
  const commodityId = categoryMap.get('Commodity');
  const forexId = categoryMap.get('Forex');

  const free1Id = userMap.get('free1').id;
  const free2Id = userMap.get('free2').id;
  const premium1Id = userMap.get('premium1').id;
  const premium2Id = userMap.get('premium2').id;
  const premium3Id = userMap.get('premium3').id;

  const journalsData = [
    // free1 (9 entri — sisa 1 slot dari limit 10)
    {
      userId: free1Id,
      categoryId: usStockId,
      ticker: 'NVDA',
      positionType: 'SPOT_BUY',
      entryPrice: 50,
      confidenceScore: 90,
      strategyNote: 'Akumulasi spot agresif saat koreksi tajam — ROI +100% vs dummy $100.',
      createdAt: monthsAgo(4, -2),
    },
    {
      userId: free1Id,
      categoryId: usStockId,
      ticker: 'AAPL',
      positionType: 'SPOT_BUY',
      entryPrice: 130,
      confidenceScore: 78,
      strategyNote: 'Breakout struktur mingguan dengan volume stabil.',
      createdAt: monthsAgo(3, 1),
    },
    {
      userId: free1Id,
      categoryId: usStockId,
      ticker: 'MSFT',
      positionType: 'LONG',
      entryPrice: 168,
      confidenceScore: 82,
      strategyNote: 'Retest EMA 50 pada timeframe daily.',
      createdAt: monthsAgo(3, 8),
    },
    {
      userId: free1Id,
      categoryId: cryptoId,
      ticker: 'BTCUSDT',
      positionType: 'SPOT_BUY',
      entryPrice: 170,
      confidenceScore: 85,
      strategyNote: 'DCA rutin fase konsolidasi.',
      createdAt: monthsAgo(2, -4),
    },
    {
      userId: free1Id,
      categoryId: cryptoId,
      ticker: 'ETHUSDT',
      positionType: 'LONG',
      entryPrice: 185,
      confidenceScore: 62,
      strategyNote: 'Entry momentum sebelum rilis katalis jaringan.',
      createdAt: monthsAgo(2, 5),
    },
    {
      userId: free1Id,
      categoryId: cryptoId,
      ticker: 'SOLUSDT',
      positionType: 'SHORT',
      entryPrice: 145,
      confidenceScore: 58,
      strategyNote: 'Rejection resistance mayor dengan divergence bearish.',
      createdAt: monthsAgo(1, -3),
    },
    {
      userId: free1Id,
      categoryId: commodityId,
      ticker: 'XAUUSD',
      positionType: 'LONG',
      entryPrice: 172,
      confidenceScore: 84,
      strategyNote: 'Safe haven flow menjelang data inflasi AS.',
      createdAt: monthsAgo(1, 6),
    },
    {
      userId: free1Id,
      categoryId: forexId,
      ticker: 'EURUSD',
      positionType: 'SHORT',
      entryPrice: 112,
      confidenceScore: 65,
      strategyNote: 'Pullback supply zone H4.',
      createdAt: monthsAgo(0, -10),
    },
    {
      userId: free1Id,
      categoryId: usStockId,
      ticker: 'AMD',
      positionType: 'SPOT_BUY',
      entryPrice: 110,
      confidenceScore: 74,
      strategyNote: 'Support kuat di area demand kuartalan.',
      createdAt: monthsAgo(0, -2),
    },

    // free2 (2 entri — uji ownership 403 lintas user)
    {
      userId: free2Id,
      categoryId: usStockId,
      ticker: 'TSLA',
      positionType: 'LONG',
      entryPrice: 150,
      confidenceScore: 72,
      strategyNote: 'Rebound garis tren bawah.',
      createdAt: monthsAgo(1, -5),
    },
    {
      userId: free2Id,
      categoryId: cryptoId,
      ticker: 'LINKUSDT',
      positionType: 'SPOT_BUY',
      entryPrice: 95,
      confidenceScore: 80,
      strategyNote: 'Akumulasi bertahap oracle narrative.',
      createdAt: monthsAgo(0, -3),
    },

    // premium1 (12 entri — uji unlimited, DCA NVDA avg 80 vs dummy 100 -> ROI +25%, tren 6 bulan)
    {
      userId: premium1Id,
      categoryId: usStockId,
      ticker: 'NVDA',
      positionType: 'SPOT_BUY',
      entryPrice: 120,
      confidenceScore: 82,
      strategyNote: 'Entry tahap 1 NVDA di breakout momentum AI.',
      createdAt: monthsAgo(5, -3),
    },
    {
      userId: premium1Id,
      categoryId: usStockId,
      ticker: 'NVDA',
      positionType: 'SPOT_BUY',
      entryPrice: 40,
      confidenceScore: 95,
      strategyNote: 'DCA tahap 2 NVDA saat diskon dalam — rata-rata jadi $80 (ROI +25% vs $100).',
      createdAt: monthsAgo(4, 2),
    },
    {
      userId: premium1Id,
      categoryId: usStockId,
      ticker: 'AAPL',
      positionType: 'SPOT_BUY',
      entryPrice: 135,
      confidenceScore: 86,
      strategyNote: 'Swing jangka menengah jelang laporan kuartalan.',
      createdAt: monthsAgo(4, 9),
    },
    {
      userId: premium1Id,
      categoryId: usStockId,
      ticker: 'META',
      positionType: 'LONG',
      entryPrice: 205,
      confidenceScore: 55,
      strategyNote: 'Entry agak tinggi saat euforia breakout (simulasi posisi rugi).',
      createdAt: monthsAgo(3, -1),
    },
    {
      userId: premium1Id,
      categoryId: usStockId,
      ticker: 'AMZN',
      positionType: 'SPOT_BUY',
      entryPrice: 140,
      confidenceScore: 88,
      strategyNote: 'Valuasi cloud margin membaik.',
      createdAt: monthsAgo(3, 6),
    },
    {
      userId: premium1Id,
      categoryId: cryptoId,
      ticker: 'BTCUSDT',
      positionType: 'SPOT_BUY',
      entryPrice: 155,
      confidenceScore: 91,
      strategyNote: 'Core allocation portofolio kripto.',
      createdAt: monthsAgo(2, -5),
    },
    {
      userId: premium1Id,
      categoryId: cryptoId,
      ticker: 'ETHUSDT',
      positionType: 'LONG',
      entryPrice: 160,
      confidenceScore: 76,
      strategyNote: 'Konfirmasi higher low di chart weekly.',
      createdAt: monthsAgo(2, 4),
    },
    {
      userId: premium1Id,
      categoryId: cryptoId,
      ticker: 'AVAXUSDT',
      positionType: 'SHORT',
      entryPrice: 135,
      confidenceScore: 69,
      strategyNote: 'Hedge altcoin saat dominasi BTC naik.',
      createdAt: monthsAgo(1, -6),
    },
    {
      userId: premium1Id,
      categoryId: commodityId,
      ticker: 'XAUUSD',
      positionType: 'SPOT_BUY',
      entryPrice: 165,
      confidenceScore: 89,
      strategyNote: 'Lindung nilai inflasi jangka panjang.',
      createdAt: monthsAgo(1, 3),
    },
    {
      userId: premium1Id,
      categoryId: commodityId,
      ticker: 'USOIL',
      positionType: 'SHORT',
      entryPrice: 125,
      confidenceScore: 52,
      strategyNote: 'Counter-trend kecil saat overbought (simulasi loss short).',
      createdAt: monthsAgo(0, -12),
    },
    {
      userId: premium1Id,
      categoryId: forexId,
      ticker: 'USDJPY',
      positionType: 'LONG',
      entryPrice: 142,
      confidenceScore: 79,
      strategyNote: 'Yield differential masih mendukung USD.',
      createdAt: monthsAgo(0, -5),
    },
    {
      userId: premium1Id,
      categoryId: forexId,
      ticker: 'GBPUSD',
      positionType: 'SHORT',
      entryPrice: 126,
      confidenceScore: 71,
      strategyNote: 'Rejection level psikologis mingguan.',
      createdAt: monthsAgo(0, -1),
    },

    // premium2 (3 entri — uji ownership lintas user premium)
    {
      userId: premium2Id,
      categoryId: usStockId,
      ticker: 'GOOGL',
      positionType: 'SPOT_BUY',
      entryPrice: 128,
      confidenceScore: 83,
      strategyNote: 'Akumulasi bertahap di area support 125-130.',
      createdAt: monthsAgo(2, -2),
    },
    {
      userId: premium2Id,
      categoryId: commodityId,
      ticker: 'XAGUSD',
      positionType: 'LONG',
      entryPrice: 112,
      confidenceScore: 75,
      strategyNote: 'Catch-up play terhadap reli emas.',
      createdAt: monthsAgo(1, 1),
    },
    {
      userId: premium2Id,
      categoryId: cryptoId,
      ticker: 'SUIUSDT',
      positionType: 'SPOT_BUY',
      entryPrice: 92,
      confidenceScore: 67,
      strategyNote: 'Speculative allocation skala kecil.',
      createdAt: monthsAgo(0, -4),
    },

    // premium3 (1 entri — uji analytics minim data)
    {
      userId: premium3Id,
      categoryId: usStockId,
      ticker: 'MSFT',
      positionType: 'SPOT_BUY',
      entryPrice: 160,
      confidenceScore: 85,
      strategyNote: 'Entry tunggal untuk pengujian analytics minim data.',
      createdAt: monthsAgo(0, -1),
    },
  ];

  await prisma.journalEntry.createMany({ data: journalsData });
  console.log(`✔ ${journalsData.length} entri jurnal dummy berhasil dibuat.`);
}

main()
  .then(() => {
    console.log('Seeding selesai dengan sukses.');
  })
  .catch((error) => {
    console.error('Seeding gagal:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
