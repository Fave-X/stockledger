export const TRADFI_QUOTE_ENDPOINT = 'https://query1.finance.yahoo.com/v8/finance/chart';
const QUOTE_TIMEOUT_MS = 2800;
const QUOTE_TTL_MS = 10 * 60 * 1000;

export interface TradFiQuote {
  symbol: string;
  priceUsd: number;
  marketState: string | null;
  fetchedAt: number;
}

const FLAGSHIP_TRADFI_TICKERS = [
  'NVDA',
  'MSFT',
  'AAPL',
  'TSLA',
  'AMZN',
  'GOOGL',
  'META',
  'SPY',
  'CSPX.L',
  'QQQ',
  'COIN',
  'MSTR',
  'NFLX',
  'PLTR',
  'AMD',
  'AVGO',
  'INTC',
  'ORCL',
  'JPM',
  'LLY',
  'BRK.B',
  'V',
  'MA',
  'WMT',
  'KO',
  'MCD',
  'UNH',
  'XOM',
  'HOOD',
  'GME',
  'GLD',
];

const quoteCache = new Map<string, TradFiQuote>();

function normalizeYahooSymbol(ticker: string): string {
  const upper = ticker.trim().toUpperCase();
  if (/\.[A-Z]{1,2}$/.test(upper) && upper !== 'BRK.B') {
    return upper;
  }
  return upper.replace(/\./g, '-');
}

async function fetchSingleQuote(ticker: string): Promise<TradFiQuote | null> {
  const key = ticker.trim().toUpperCase();
  const cached = quoteCache.get(key);
  if (cached && Date.now() - cached.fetchedAt < QUOTE_TTL_MS) {
    return cached;
  }

  const yahooSym = normalizeYahooSymbol(key);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), QUOTE_TIMEOUT_MS);

  try {
    const res = await fetch(
      `${TRADFI_QUOTE_ENDPOINT}/${encodeURIComponent(yahooSym)}?interval=1d&range=2d`,
      {
        headers: {
          'User-Agent': 'Mozilla/5.0 (compatible; StockLedger/1.0)',
          Accept: 'application/json',
        },
        signal: controller.signal,
      },
    );
    if (!res.ok) return cached ?? null;

    const json = (await res.json()) as {
      chart?: {
        result?: Array<{
          meta?: {
            regularMarketPrice?: number;
            chartPreviousClose?: number;
            marketState?: string;
          };
        }>;
      };
    };

    const meta = json.chart?.result?.[0]?.meta;
    const price = Number(meta?.regularMarketPrice ?? meta?.chartPreviousClose ?? 0);
    if (!Number.isFinite(price) || price <= 0) {
      return cached ?? null;
    }

    const quote: TradFiQuote = {
      symbol: key,
      priceUsd: price,
      marketState: meta?.marketState ?? null,
      fetchedAt: Date.now(),
    };
    quoteCache.set(key, quote);
    return quote;
  } catch {
    return cached ?? null;
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchTradFiQuotesBatch(
  availableTickers: string[],
): Promise<Map<string, TradFiQuote>> {
  const targetSet = new Set(FLAGSHIP_TRADFI_TICKERS);
  const tickers = Array.from(
    new Set(
      availableTickers
        .map((t) => t.trim().toUpperCase())
        .filter((t) => targetSet.has(t)),
    ),
  );

  const out = new Map<string, TradFiQuote>();
  if (tickers.length === 0) return out;

  // Fetch in bounded parallel batches of 10 so Yahoo responds cleanly within serverless budgets
  const BATCH = 10;
  for (let i = 0; i < tickers.length; i += BATCH) {
    const chunk = tickers.slice(i, i + BATCH);
    const settled = await Promise.all(chunk.map(fetchSingleQuote));
    for (const q of settled) {
      if (q) out.set(q.symbol, q);
    }
  }

  return out;
}

export async function checkTradFiQuotesHealth(): Promise<{
  ok: boolean;
  latencyMs: number | null;
  detail: string;
}> {
  const start = Date.now();
  const quote = await fetchSingleQuote('MSFT');
  const latencyMs = Date.now() - start;

  if (!quote) {
    return {
      ok: false,
      latencyMs: null,
      detail: 'Reference quote endpoint unreachable or rate-limited',
    };
  }

  return {
    ok: true,
    latencyMs,
    detail: `MSFT ref $${quote.priceUsd.toFixed(2)} (${quoteCache.size} cached)`,
  };
}
