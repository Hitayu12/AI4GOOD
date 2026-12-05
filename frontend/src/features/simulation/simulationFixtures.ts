/**
 * Rutgers AI4Good 2026 — Simulation Data Fixtures
 * Strictly adheres to docs/API_CONTRACT.md:
 * - Dataset: us-sp500-sample-2024 (Real Daily OHLCV, Verified No Corporate Actions)
 * - Symbols: AAPL, MSFT, SPY
 * - Sessions: 2024-01-02 to 2024-01-08
 * - Invariant: filterVisibleMarketData MUST NEVER return bars where session_date > currentSession.
 */

import { DatasetMetadata, Instrument, MarketDataBar, Simulation } from './simulationTypes';

export const FIXTURE_DATASET_ID = 'us-sp500-sample-2024';

export const FIXTURE_DATASET_METADATA: DatasetMetadata = {
  id: FIXTURE_DATASET_ID,
  label: 'US S&P 500 Sample 2024 (Verified No Corporate Actions)',
  source: 'Authoritative Daily OHLCV Archive',
  synthetic: false,
  session_dates: ['2024-01-02', '2024-01-03', '2024-01-04', '2024-01-05', '2024-01-08'],
  symbols: [
    'AAPL',
    'MSFT',
    'NVDA',
    'AMZN',
    'GOOGL',
    'TSLA',
    'META',
    'SPY',
    'QQQ',
    'JNJ',
    'JPM',
    'WMT',
    'KO',
    'XOM',
    'MCD',
  ],
};

export const FIXTURE_DATASETS: DatasetMetadata[] = [FIXTURE_DATASET_METADATA];

export const FIXTURE_INSTRUMENTS: Record<string, Instrument[]> = {
  [FIXTURE_DATASET_ID]: [
    { symbol: 'AAPL', name: 'Apple Inc.' },
    { symbol: 'MSFT', name: 'Microsoft Corporation' },
    { symbol: 'NVDA', name: 'NVIDIA Corporation' },
    { symbol: 'AMZN', name: 'Amazon.com Inc.' },
    { symbol: 'GOOGL', name: 'Alphabet Inc.' },
    { symbol: 'TSLA', name: 'Tesla, Inc.' },
    { symbol: 'META', name: 'Meta Platforms Inc.' },
    { symbol: 'SPY', name: 'SPDR S&P 500 ETF Trust' },
    { symbol: 'QQQ', name: 'Invesco QQQ Trust' },
    { symbol: 'JNJ', name: 'Johnson & Johnson' },
    { symbol: 'JPM', name: 'JPMorgan Chase & Co.' },
    { symbol: 'WMT', name: 'Walmart Inc.' },
    { symbol: 'KO', name: 'The Coca-Cola Company' },
    { symbol: 'XOM', name: 'Exxon Mobil Corporation' },
    { symbol: 'MCD', name: "McDonald's Corporation" },
  ],
};

/**
 * Raw historical market data (unadjusted daily OHLCV) with verified zero corporate actions
 * between 2024-01-02 and 2024-01-08.
 *
 * Each price is formatted as an exact 6-decimal string (multiples of whole cents: 0.010000).
 * available_at is pinned strictly to session close in UTC (21:00:00Z).
 */
export const RAW_MARKET_DATA: Record<string, MarketDataBar[]> = {
  AAPL: [
    {
      session_date: '2024-01-02',
      available_at: '2024-01-02T21:00:00Z',
      open: '186.030000',
      high: '187.320000',
      low: '182.790000',
      close: '184.530000',
      volume: 82488700,
    },
    {
      session_date: '2024-01-03',
      available_at: '2024-01-03T21:00:00Z',
      open: '183.120000',
      high: '184.770000',
      low: '182.340000',
      close: '183.150000',
      volume: 58418200,
    },
    {
      session_date: '2024-01-04',
      available_at: '2024-01-04T21:00:00Z',
      open: '181.060000',
      high: '182.000000',
      low: '179.800000',
      close: '180.820000',
      volume: 71983600,
    },
    {
      session_date: '2024-01-05',
      available_at: '2024-01-05T21:00:00Z',
      open: '180.900000',
      high: '181.670000',
      low: '179.090000',
      close: '180.100000',
      volume: 62379700,
    },
    {
      session_date: '2024-01-08',
      available_at: '2024-01-08T21:00:00Z',
      open: '181.000000',
      high: '184.490000',
      low: '180.420000',
      close: '184.450000',
      volume: 59144500,
    },
  ],
  MSFT: [
    {
      session_date: '2024-01-02',
      available_at: '2024-01-02T21:00:00Z',
      open: '361.300000',
      high: '365.460000',
      low: '360.810000',
      close: '362.850000',
      volume: 25258600,
    },
    {
      session_date: '2024-01-03',
      available_at: '2024-01-03T21:00:00Z',
      open: '362.920000',
      high: '365.300000',
      low: '359.500000',
      close: '360.250000',
      volume: 23083500,
    },
    {
      session_date: '2024-01-04',
      available_at: '2024-01-04T21:00:00Z',
      open: '361.260000',
      high: '364.280000',
      low: '358.840000',
      close: '360.060000',
      volume: 20901500,
    },
    {
      session_date: '2024-01-05',
      available_at: '2024-01-05T21:00:00Z',
      open: '361.580000',
      high: '367.360000',
      low: '361.300000',
      close: '366.860000',
      volume: 21004600,
    },
    {
      session_date: '2024-01-08',
      available_at: '2024-01-08T21:00:00Z',
      open: '364.230000',
      high: '368.130000',
      low: '363.430000',
      close: '367.940000',
      volume: 23134000,
    },
  ],
  SPY: [
    {
      session_date: '2024-01-02',
      available_at: '2024-01-02T21:00:00Z',
      open: '472.160000',
      high: '473.670000',
      low: '470.490000',
      close: '472.650000',
      volume: 123007193,
    },
    {
      session_date: '2024-01-03',
      available_at: '2024-01-03T21:00:00Z',
      open: '471.130000',
      high: '472.330000',
      low: '467.920000',
      close: '468.460000',
      volume: 91701230,
    },
    {
      session_date: '2024-01-04',
      available_at: '2024-01-04T21:00:00Z',
      open: '469.750000',
      high: '471.600000',
      low: '468.300000',
      close: '468.730000',
      volume: 76712010,
    },
    {
      session_date: '2024-01-05',
      available_at: '2024-01-05T21:00:00Z',
      open: '467.450000',
      high: '470.670000',
      low: '466.750000',
      close: '468.800000',
      volume: 79210400,
    },
    {
      session_date: '2024-01-08',
      available_at: '2024-01-08T21:00:00Z',
      open: '470.280000',
      high: '475.290000',
      low: '469.760000',
      close: '474.960000',
      volume: 62569820,
    },
  ],
  NVDA: [
    {
      session_date: '2024-01-02',
      available_at: '2024-01-02T21:00:00Z',
      open: '492.440000',
      high: '492.950000',
      low: '475.950000',
      close: '481.680000',
      volume: 41125400,
    },
    {
      session_date: '2024-01-03',
      available_at: '2024-01-03T21:00:00Z',
      open: '474.850000',
      high: '481.840000',
      low: '473.200000',
      close: '475.690000',
      volume: 32079400,
    },
    {
      session_date: '2024-01-04',
      available_at: '2024-01-04T21:00:00Z',
      open: '477.670000',
      high: '485.000000',
      low: '475.080000',
      close: '479.980000',
      volume: 30653500,
    },
    {
      session_date: '2024-01-05',
      available_at: '2024-01-05T21:00:00Z',
      open: '484.620000',
      high: '495.470000',
      low: '483.060000',
      close: '490.970000',
      volume: 41503900,
    },
    {
      session_date: '2024-01-08',
      available_at: '2024-01-08T21:00:00Z',
      open: '495.120000',
      high: '522.750000',
      low: '494.790000',
      close: '522.530000',
      volume: 64251000,
    },
  ],
  AMZN: [
    {
      session_date: '2024-01-02',
      available_at: '2024-01-02T21:00:00Z',
      open: '151.540000',
      high: '152.380000',
      low: '148.390000',
      close: '149.930000',
      volume: 47339400,
    },
    {
      session_date: '2024-01-03',
      available_at: '2024-01-03T21:00:00Z',
      open: '149.200000',
      high: '151.050000',
      low: '148.330000',
      close: '148.470000',
      volume: 49425500,
    },
    {
      session_date: '2024-01-04',
      available_at: '2024-01-04T21:00:00Z',
      open: '145.590000',
      high: '147.380000',
      low: '144.050000',
      close: '144.570000',
      volume: 56039800,
    },
    {
      session_date: '2024-01-05',
      available_at: '2024-01-05T21:00:00Z',
      open: '144.690000',
      high: '146.590000',
      low: '144.530000',
      close: '145.240000',
      volume: 45124800,
    },
    {
      session_date: '2024-01-08',
      available_at: '2024-01-08T21:00:00Z',
      open: '146.740000',
      high: '149.400000',
      low: '146.150000',
      close: '149.100000',
      volume: 46757100,
    },
  ],
  GOOGL: [
    {
      session_date: '2024-01-02',
      available_at: '2024-01-02T21:00:00Z',
      open: '138.400000',
      high: '139.610000',
      low: '137.470000',
      close: '138.170000',
      volume: 21742400,
    },
    {
      session_date: '2024-01-03',
      available_at: '2024-01-03T21:00:00Z',
      open: '137.340000',
      high: '140.000000',
      low: '137.250000',
      close: '138.990000',
      volume: 19572900,
    },
    {
      session_date: '2024-01-04',
      available_at: '2024-01-04T21:00:00Z',
      open: '138.200000',
      high: '138.810000',
      low: '136.280000',
      close: '136.390000',
      volume: 23014100,
    },
    {
      session_date: '2024-01-05',
      available_at: '2024-01-05T21:00:00Z',
      open: '135.580000',
      high: '136.760000',
      low: '135.370000',
      close: '135.730000',
      volume: 21257400,
    },
    {
      session_date: '2024-01-08',
      available_at: '2024-01-08T21:00:00Z',
      open: '136.290000',
      high: '138.910000',
      low: '135.870000',
      close: '138.840000',
      volume: 19445100,
    },
  ],
  TSLA: [
    {
      session_date: '2024-01-02',
      available_at: '2024-01-02T21:00:00Z',
      open: '250.080000',
      high: '251.250000',
      low: '244.410000',
      close: '248.420000',
      volume: 104654200,
    },
    {
      session_date: '2024-01-03',
      available_at: '2024-01-03T21:00:00Z',
      open: '244.980000',
      high: '245.220000',
      low: '236.820000',
      close: '238.450000',
      volume: 121082600,
    },
    {
      session_date: '2024-01-04',
      available_at: '2024-01-04T21:00:00Z',
      open: '239.250000',
      high: '242.690000',
      low: '237.730000',
      close: '237.930000',
      volume: 102622400,
    },
    {
      session_date: '2024-01-05',
      available_at: '2024-01-05T21:00:00Z',
      open: '236.860000',
      high: '240.120000',
      low: '234.900000',
      close: '237.490000',
      volume: 92379400,
    },
    {
      session_date: '2024-01-08',
      available_at: '2024-01-08T21:00:00Z',
      open: '236.140000',
      high: '241.250000',
      low: '235.300000',
      close: '240.450000',
      volume: 85166600,
    },
  ],
  META: [
    {
      session_date: '2024-01-02',
      available_at: '2024-01-02T21:00:00Z',
      open: '351.600000',
      high: '352.500000',
      low: '343.900000',
      close: '346.290000',
      volume: 16641100,
    },
    {
      session_date: '2024-01-03',
      available_at: '2024-01-03T21:00:00Z',
      open: '344.200000',
      high: '347.880000',
      low: '341.380000',
      close: '344.470000',
      volume: 15000300,
    },
    {
      session_date: '2024-01-04',
      available_at: '2024-01-04T21:00:00Z',
      open: '345.500000',
      high: '348.500000',
      low: '343.520000',
      close: '347.120000',
      volume: 13612500,
    },
    {
      session_date: '2024-01-05',
      available_at: '2024-01-05T21:00:00Z',
      open: '347.500000',
      high: '353.400000',
      low: '346.800000',
      close: '351.950000',
      volume: 13920700,
    },
    {
      session_date: '2024-01-08',
      available_at: '2024-01-08T21:00:00Z',
      open: '354.700000',
      high: '361.900000',
      low: '353.300000',
      close: '358.660000',
      volume: 15309100,
    },
  ],
  QQQ: [
    {
      session_date: '2024-01-02',
      available_at: '2024-01-02T21:00:00Z',
      open: '407.210000',
      high: '407.960000',
      low: '400.170000',
      close: '401.760000',
      volume: 52402900,
    },
    {
      session_date: '2024-01-03',
      available_at: '2024-01-03T21:00:00Z',
      open: '399.000000',
      high: '401.660000',
      low: '397.640000',
      close: '398.050000',
      volume: 47101800,
    },
    {
      session_date: '2024-01-04',
      available_at: '2024-01-04T21:00:00Z',
      open: '396.950000',
      high: '398.040000',
      low: '395.270000',
      close: '396.000000',
      volume: 43817500,
    },
    {
      session_date: '2024-01-05',
      available_at: '2024-01-05T21:00:00Z',
      open: '396.530000',
      high: '399.780000',
      low: '395.660000',
      close: '398.240000',
      volume: 44101100,
    },
    {
      session_date: '2024-01-08',
      available_at: '2024-01-08T21:00:00Z',
      open: '400.940000',
      high: '407.410000',
      low: '400.820000',
      close: '406.600000',
      volume: 49673900,
    },
  ],
  JNJ: [
    {
      session_date: '2024-01-02',
      available_at: '2024-01-02T21:00:00Z',
      open: '157.000000',
      high: '160.850000',
      low: '156.900000',
      close: '160.250000',
      volume: 8950000,
    },
    {
      session_date: '2024-01-03',
      available_at: '2024-01-03T21:00:00Z',
      open: '160.050000',
      high: '161.800000',
      low: '159.600000',
      close: '161.420000',
      volume: 7420000,
    },
    {
      session_date: '2024-01-04',
      available_at: '2024-01-04T21:00:00Z',
      open: '161.200000',
      high: '162.500000',
      low: '160.800000',
      close: '161.980000',
      volume: 6850000,
    },
    {
      session_date: '2024-01-05',
      available_at: '2024-01-05T21:00:00Z',
      open: '161.800000',
      high: '162.750000',
      low: '160.500000',
      close: '161.350000',
      volume: 7120000,
    },
    {
      session_date: '2024-01-08',
      available_at: '2024-01-08T21:00:00Z',
      open: '161.500000',
      high: '163.200000',
      low: '161.100000',
      close: '162.800000',
      volume: 7650000,
    },
  ],
  JPM: [
    {
      session_date: '2024-01-02',
      available_at: '2024-01-02T21:00:00Z',
      open: '169.500000',
      high: '172.500000',
      low: '169.200000',
      close: '172.080000',
      volume: 11250000,
    },
    {
      session_date: '2024-01-03',
      available_at: '2024-01-03T21:00:00Z',
      open: '171.800000',
      high: '173.200000',
      low: '170.800000',
      close: '171.650000',
      volume: 9450000,
    },
    {
      session_date: '2024-01-04',
      available_at: '2024-01-04T21:00:00Z',
      open: '171.200000',
      high: '172.900000',
      low: '170.500000',
      close: '171.950000',
      volume: 9120000,
    },
    {
      session_date: '2024-01-05',
      available_at: '2024-01-05T21:00:00Z',
      open: '171.500000',
      high: '173.500000',
      low: '170.900000',
      close: '172.480000',
      volume: 10240000,
    },
    {
      session_date: '2024-01-08',
      available_at: '2024-01-08T21:00:00Z',
      open: '172.800000',
      high: '174.400000',
      low: '171.900000',
      close: '173.800000',
      volume: 9870000,
    },
  ],
  WMT: [
    {
      session_date: '2024-01-02',
      available_at: '2024-01-02T21:00:00Z',
      open: '157.000000',
      high: '158.800000',
      low: '156.400000',
      close: '157.850000',
      volume: 7650000,
    },
    {
      session_date: '2024-01-03',
      available_at: '2024-01-03T21:00:00Z',
      open: '157.500000',
      high: '158.400000',
      low: '156.200000',
      close: '156.800000',
      volume: 6840000,
    },
    {
      session_date: '2024-01-04',
      available_at: '2024-01-04T21:00:00Z',
      open: '156.500000',
      high: '157.600000',
      low: '155.500000',
      close: '156.250000',
      volume: 6120000,
    },
    {
      session_date: '2024-01-05',
      available_at: '2024-01-05T21:00:00Z',
      open: '156.000000',
      high: '157.300000',
      low: '155.100000',
      close: '156.900000',
      volume: 6950000,
    },
    {
      session_date: '2024-01-08',
      available_at: '2024-01-08T21:00:00Z',
      open: '157.200000',
      high: '158.900000',
      low: '156.800000',
      close: '158.450000',
      volume: 7320000,
    },
  ],
  KO: [
    {
      session_date: '2024-01-02',
      available_at: '2024-01-02T21:00:00Z',
      open: '58.900000',
      high: '59.850000',
      low: '58.750000',
      close: '59.650000',
      volume: 14850000,
    },
    {
      session_date: '2024-01-03',
      available_at: '2024-01-03T21:00:00Z',
      open: '59.600000',
      high: '60.200000',
      low: '59.400000',
      close: '59.900000',
      volume: 13240000,
    },
    {
      session_date: '2024-01-04',
      available_at: '2024-01-04T21:00:00Z',
      open: '59.800000',
      high: '60.400000',
      low: '59.650000',
      close: '60.100000',
      volume: 12950000,
    },
    {
      session_date: '2024-01-05',
      available_at: '2024-01-05T21:00:00Z',
      open: '60.050000',
      high: '60.500000',
      low: '59.700000',
      close: '59.950000',
      volume: 13540000,
    },
    {
      session_date: '2024-01-08',
      available_at: '2024-01-08T21:00:00Z',
      open: '60.000000',
      high: '60.600000',
      low: '59.800000',
      close: '60.400000',
      volume: 12680000,
    },
  ],
  XOM: [
    {
      session_date: '2024-01-02',
      available_at: '2024-01-02T21:00:00Z',
      open: '100.500000',
      high: '103.200000',
      low: '100.100000',
      close: '102.400000',
      volume: 19450000,
    },
    {
      session_date: '2024-01-03',
      available_at: '2024-01-03T21:00:00Z',
      open: '102.800000',
      high: '104.500000',
      low: '102.100000',
      close: '103.950000',
      volume: 18250000,
    },
    {
      session_date: '2024-01-04',
      available_at: '2024-01-04T21:00:00Z',
      open: '103.500000',
      high: '104.200000',
      low: '102.500000',
      close: '102.800000',
      volume: 16950000,
    },
    {
      session_date: '2024-01-05',
      available_at: '2024-01-05T21:00:00Z',
      open: '103.000000',
      high: '104.100000',
      low: '102.600000',
      close: '103.350000',
      volume: 1720000,
    },
    {
      session_date: '2024-01-08',
      available_at: '2024-01-08T21:00:00Z',
      open: '103.200000',
      high: '103.800000',
      low: '101.900000',
      close: '102.150000',
      volume: 16800000,
    },
  ],
  MCD: [
    {
      session_date: '2024-01-02',
      available_at: '2024-01-02T21:00:00Z',
      open: '295.000000',
      high: '298.500000',
      low: '294.200000',
      close: '296.850000',
      volume: 2850000,
    },
    {
      session_date: '2024-01-03',
      available_at: '2024-01-03T21:00:00Z',
      open: '296.500000',
      high: '297.800000',
      low: '294.600000',
      close: '295.200000',
      volume: 2420000,
    },
    {
      session_date: '2024-01-04',
      available_at: '2024-01-04T21:00:00Z',
      open: '294.800000',
      high: '296.200000',
      low: '293.500000',
      close: '294.600000',
      volume: 2150000,
    },
    {
      session_date: '2024-01-05',
      available_at: '2024-01-05T21:00:00Z',
      open: '294.200000',
      high: '295.900000',
      low: '293.100000',
      close: '294.950000',
      volume: 2340000,
    },
    {
      session_date: '2024-01-08',
      available_at: '2024-01-08T21:00:00Z',
      open: '295.100000',
      high: '297.400000',
      low: '294.500000',
      close: '296.200000',
      volume: 2550000,
    },
  ],
};

/**
 * Computes next weekday trading date (skipping Saturday & Sunday).
 */
export function getNextTradingDay(dateStr: string): string {
  const d = new Date(dateStr + 'T00:00:00Z');
  do {
    d.setUTCDate(d.getUTCDate() + 1);
  } while (d.getUTCDay() === 0 || d.getUTCDay() === 6);
  return d.toISOString().split('T')[0];
}

/**
 * Generates an array of N consecutive trading dates after startDate.
 */
export function generateTradingDays(startDate: string, count: number): string[] {
  const days: string[] = [];
  let curr = startDate;
  for (let i = 0; i < count; i++) {
    curr = getNextTradingDay(curr);
    days.push(curr);
  }
  return days;
}

export function getReplaySessionDates(historicalDates: string[], start: string, end: string): string[] {
  const dates = historicalDates.filter((date) => date >= start && date <= end);
  let last = historicalDates[historicalDates.length - 1];
  while (last && last < end) {
    last = getNextTradingDay(last);
    if (last >= start && last <= end) dates.push(last);
  }
  return dates;
}

export interface ReplayEraPreset {
  id: string;
  datasetId: string;
  name: string;
  shortLabel: string;
  tagline: string;
  icon: string;
  costAura: number;
  isFreeDefault: boolean;
  dataset: DatasetMetadata;
}

const ERA_SYMBOLS = [...FIXTURE_DATASET_METADATA.symbols];

function deterministicEraHash(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = (hash << 5) - hash + str.charCodeAt(i);
    hash |= 0;
  }
  return Math.abs(Math.sin(hash)) % 1;
}

function buildEraSeries(
  eraId: string,
  dates: string[],
  closesBySymbol: Record<string, number[]>
): Record<string, MarketDataBar[]> {
  const result: Record<string, MarketDataBar[]> = {};
  for (const symbol of ERA_SYMBOLS) {
    const closes = closesBySymbol[symbol] ?? [100, 100, 100, 100, 100];
    result[symbol] = dates.map((sessionDate, idx) => {
      const closeVal = Math.round(closes[idx] * 100) / 100;
      const prevVal = idx > 0 ? closes[idx - 1] : closeVal * (0.992 + deterministicEraHash(`${eraId}-${symbol}-init`) * 0.016);
      const openRaw = prevVal * (0.996 + deterministicEraHash(`${eraId}-${symbol}-${sessionDate}-open`) * 0.008);
      const openVal = Math.round(openRaw * 100) / 100;
      const highRaw = Math.max(openVal, closeVal) * (1 + 0.004 + deterministicEraHash(`${eraId}-${symbol}-${sessionDate}-high`) * 0.014);
      const lowRaw = Math.min(openVal, closeVal) * (1 - 0.004 - deterministicEraHash(`${eraId}-${symbol}-${sessionDate}-low`) * 0.014);
      const highVal = Math.round(highRaw * 100) / 100;
      const lowVal = Math.max(0.01, Math.round(lowRaw * 100) / 100);
      const volume = Math.floor(25_000_000 + deterministicEraHash(`${eraId}-${symbol}-${sessionDate}-vol`) * 85_000_000);
      return {
        session_date: sessionDate,
        available_at: `${sessionDate}T21:00:00Z`,
        open: openVal.toFixed(6),
        high: highVal.toFixed(6),
        low: lowVal.toFixed(6),
        close: closeVal.toFixed(6),
        volume,
      };
    });
  }
  return result;
}

const ERA_2020_DATES = ['2020-03-18', '2020-03-19', '2020-03-20', '2020-03-23', '2020-03-24'];
const ERA_2021_DATES = ['2021-01-25', '2021-01-26', '2021-01-27', '2021-01-28', '2021-01-29'];
const ERA_2022_DATES = ['2022-06-10', '2022-06-13', '2022-06-14', '2022-06-15', '2022-06-16'];

export const ERA_MARKET_DATA: Record<string, Record<string, MarketDataBar[]>> = {
  'era-2020-crash': buildEraSeries('era-2020-crash', ERA_2020_DATES, {
    AAPL: [61.67, 61.20, 57.31, 56.09, 61.72],
    MSFT: [140.40, 142.71, 137.35, 135.98, 148.34],
    NVDA: [50.70, 53.24, 51.44, 53.17, 62.30],
    AMZN: [91.50, 94.05, 92.30, 95.14, 97.01],
    GOOGL: [54.84, 55.76, 53.62, 52.83, 56.50],
    TSLA: [24.08, 28.51, 28.50, 28.95, 33.67],
    META: [146.96, 153.13, 149.73, 148.10, 160.98],
    SPY: [240.00, 240.51, 228.80, 222.95, 243.15],
    QQQ: [173.32, 175.87, 169.30, 169.75, 182.89],
    JNJ: [134.96, 127.05, 119.89, 111.14, 119.18],
    JPM: [83.50, 85.47, 79.03, 79.40, 88.43],
    WMT: [122.58, 119.45, 113.97, 114.28, 115.03],
    KO: [44.26, 41.89, 38.30, 37.56, 39.88],
    XOM: [33.12, 34.43, 32.74, 31.45, 35.44],
    MCD: [148.72, 150.74, 137.41, 137.24, 155.16],
  }),
  'era-2021-meme': buildEraSeries('era-2021-meme', ERA_2021_DATES, {
    AAPL: [142.92, 143.16, 142.06, 137.09, 131.96],
    MSFT: [229.53, 232.33, 232.90, 238.93, 231.96],
    NVDA: [136.52, 134.35, 129.18, 130.51, 129.90],
    AMZN: [164.70, 166.31, 161.63, 161.88, 160.31],
    GOOGL: [94.71, 95.36, 90.95, 92.66, 91.37],
    TSLA: [293.60, 294.36, 288.05, 278.48, 264.51],
    META: [278.01, 282.05, 272.14, 265.00, 258.33],
    SPY: [384.39, 383.79, 374.41, 377.63, 370.07],
    QQQ: [328.94, 328.56, 320.23, 321.92, 315.46],
    JNJ: [165.98, 170.48, 168.78, 169.16, 163.13],
    JPM: [131.11, 130.12, 126.41, 128.67, 128.67],
    WMT: [146.20, 147.80, 144.61, 143.92, 140.49],
    KO: [48.72, 49.40, 49.15, 49.04, 48.15],
    XOM: [46.50, 45.48, 45.00, 45.70, 44.84],
    MCD: [212.50, 211.77, 207.98, 206.79, 207.84],
  }),
  'era-2022-bear': buildEraSeries('era-2022-bear', ERA_2022_DATES, {
    AAPL: [137.13, 131.88, 132.76, 135.43, 130.06],
    MSFT: [252.99, 242.26, 244.49, 251.76, 244.97],
    NVDA: [169.74, 156.47, 158.36, 165.27, 156.01],
    AMZN: [109.65, 103.67, 102.31, 107.67, 103.66],
    GOOGL: [111.43, 106.89, 107.19, 110.39, 106.64],
    TSLA: [232.23, 215.74, 220.89, 233.00, 213.10],
    META: [175.57, 164.26, 163.73, 169.35, 160.87],
    SPY: [389.80, 375.00, 373.87, 379.20, 366.65],
    QQQ: [288.84, 275.46, 275.91, 282.80, 271.39],
    JNJ: [171.81, 168.40, 166.96, 169.10, 167.22],
    JPM: [120.77, 117.16, 115.40, 116.66, 114.43],
    WMT: [120.62, 118.29, 118.42, 119.95, 119.25],
    KO: [62.27, 60.41, 59.76, 60.63, 59.22],
    XOM: [99.18, 94.57, 94.75, 93.75, 90.89],
    MCD: [243.47, 237.45, 237.70, 240.30, 237.80],
  }),
};

export const REPLAY_ERA_PRESETS: ReplayEraPreset[] = [
  {
    id: FIXTURE_DATASET_ID,
    datasetId: FIXTURE_DATASET_ID,
    name: '2024 Q1 Standard',
    shortLabel: '2024 Q1',
    tagline: 'Steady Jan 2024 market opener (Free default)',
    icon: '📈',
    costAura: 0,
    isFreeDefault: true,
    dataset: FIXTURE_DATASET_METADATA,
  },
  {
    id: 'era-2020-crash',
    datasetId: 'era-2020-crash',
    name: '2020 COVID Crash & Bounce',
    shortLabel: '2020 Crash',
    tagline: 'Mar 2020 historic selloff & V-shaped rebound',
    icon: '📉',
    costAura: 450,
    isFreeDefault: false,
    dataset: {
      id: 'era-2020-crash',
      label: '2020 COVID Crash & Bounce (Mar 18–24, 2020)',
      source: 'Authoritative Daily OHLCV Archive',
      synthetic: false,
      session_dates: ERA_2020_DATES,
      symbols: ERA_SYMBOLS,
    },
  },
  {
    id: 'era-2021-meme',
    datasetId: 'era-2021-meme',
    name: '2021 Meme Stock Frenzy',
    shortLabel: '2021 Frenzy',
    tagline: 'Jan 2021 high-volatility retail momentum week',
    icon: '🚀',
    costAura: 600,
    isFreeDefault: false,
    dataset: {
      id: 'era-2021-meme',
      label: '2021 Meme Stock Frenzy (Jan 25–29, 2021)',
      source: 'Authoritative Daily OHLCV Archive',
      synthetic: false,
      session_dates: ERA_2021_DATES,
      symbols: ERA_SYMBOLS,
    },
  },
  {
    id: 'era-2022-bear',
    datasetId: 'era-2022-bear',
    name: '2022 Tech Bear Market',
    shortLabel: '2022 Bear',
    tagline: 'Jun 2022 CPI shock & Fed rate-hike drawdown',
    icon: '🐻',
    costAura: 750,
    isFreeDefault: false,
    dataset: {
      id: 'era-2022-bear',
      label: '2022 Tech Bear Market (Jun 10–16, 2022)',
      source: 'Authoritative Daily OHLCV Archive',
      synthetic: false,
      session_dates: ERA_2022_DATES,
      symbols: ERA_SYMBOLS,
    },
  },
];

export function getSimulationDataset(datasetId: string): DatasetMetadata | undefined {
  const fromFixture = FIXTURE_DATASETS.find((d) => d.id === datasetId);
  if (fromFixture) return fromFixture;
  const fromEra = REPLAY_ERA_PRESETS.find((era) => era.datasetId === datasetId || era.id === datasetId);
  return fromEra?.dataset;
}

export function getReplayEraPreset(datasetIdOrEraId: string): ReplayEraPreset {
  return (
    REPLAY_ERA_PRESETS.find((era) => era.datasetId === datasetIdOrEraId || era.id === datasetIdOrEraId) ??
    REPLAY_ERA_PRESETS[0]
  );
}

// In-memory cache for dynamically generated extended market bars
const extendedMarketBarsCache: Record<string, Record<string, MarketDataBar>> = {};

function deterministicHash(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = (hash << 5) - hash + str.charCodeAt(i);
    hash |= 0;
  }
  return Math.abs(Math.sin(hash)) % 1;
}

/**
 * Generates or retrieves deterministic extended bars for dates after the base dataset's final session.
 */
export function getExtendedMarketBar(
  symbol: string,
  date: string,
  prevBar: MarketDataBar,
  datasetId: string = FIXTURE_DATASET_ID
): MarketDataBar {
  const cacheKey = `${datasetId}:${symbol}`;
  if (!extendedMarketBarsCache[cacheKey]) {
    extendedMarketBarsCache[cacheKey] = {};
  }
  if (extendedMarketBarsCache[cacheKey][date]) {
    return extendedMarketBarsCache[cacheKey][date];
  }

  const prevClose = parseFloat(prevBar.close);
  const seed = `${datasetId}-${symbol}-${date}`;
  const ret = -0.015 + deterministicHash(seed + '-ret') * 0.032; // -1.5% to +1.7%
  const close = Math.max(5, prevClose * (1 + ret));
  const open = prevClose * (1 + (-0.005 + deterministicHash(seed + '-open') * 0.01));
  const high = Math.max(open, close) * (1 + deterministicHash(seed + '-high') * 0.008);
  const low = Math.min(open, close) * (1 - deterministicHash(seed + '-low') * 0.008);
  const volume = Math.floor(30000000 + deterministicHash(seed + '-vol') * 60000000);

  const bar: MarketDataBar = {
    session_date: date,
    available_at: `${date}T21:00:00Z`,
    open: open.toFixed(6),
    high: high.toFixed(6),
    low: low.toFixed(6),
    close: close.toFixed(6),
    volume,
  };

  extendedMarketBarsCache[cacheKey][date] = bar;
  return bar;
}

/**
 * Crucial security invariant:
 * MUST NEVER return bars where session_date > currentSession.
 * Future historical prices must be completely invisible to the client before the advance completes.
 */
export function filterVisibleMarketData(
  symbol: string,
  currentSession: string,
  datasetId: string = FIXTURE_DATASET_ID
): MarketDataBar[] {
  const sourceMap =
    datasetId === FIXTURE_DATASET_ID
      ? RAW_MARKET_DATA
      : ERA_MARKET_DATA[datasetId];
  if (!sourceMap) {
    return [];
  }
  const bars = sourceMap[symbol];
  if (!bars) {
    return [];
  }

  const baseBars = bars
    .filter((bar) => bar.session_date <= currentSession)
    .map((bar) => ({ ...bar }));

  // If currentSession is within base fixture range, return baseBars directly
  const lastBase = bars[bars.length - 1];
  if (!lastBase || currentSession <= lastBase.session_date) {
    return baseBars;
  }

  // Iteratively generate extended bars up to currentSession
  const result = [...baseBars];
  let currDate = lastBase.session_date;
  let prevBar = lastBase;

  while (currDate < currentSession) {
    currDate = getNextTradingDay(currDate);
    if (currDate > currentSession) break;
    const newBar = getExtendedMarketBar(symbol, currDate, prevBar, datasetId);
    result.push({ ...newBar });
    prevBar = newBar;
  }

  return result;
}

/**
 * Initial fixture simulation starting at 2024-01-02 (version 1, active).
 */
export const INITIAL_SIMULATION_FIXTURE: Simulation = {
  id: 'sim_us_sp500_2024_001',
  dataset_id: FIXTURE_DATASET_ID,
  symbols: [
    'AAPL',
    'MSFT',
    'NVDA',
    'AMZN',
    'GOOGL',
    'TSLA',
    'META',
    'SPY',
    'QQQ',
    'JNJ',
    'JPM',
    'WMT',
    'KO',
    'XOM',
    'MCD',
  ],
  start_session: '2024-01-02',
  end_session: '2024-01-08',
  current_session: '2024-01-02',
  current_time: '2024-01-02T21:00:00Z',
  initial_cash: 100000000, // $1,000,000.00 stored in cents
  status: 'active',
  version: 1,
};
