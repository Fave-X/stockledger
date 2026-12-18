import cors from 'cors';
import express from 'express';
import { getAdapterHealth, getOverview } from './services/aggregator.js';

const app = express();
const PORT = Number(process.env.PORT ?? 3001);

app.use(cors());
app.use(express.json());

app.get('/api/health', async (_req, res) => {
  try {
    const health = await getAdapterHealth();
    res.json(health);
  } catch (err) {
    res.status(500).json({
      overall: 'degraded',
      checkedAt: new Date().toISOString(),
      error: err instanceof Error ? err.message : 'Unknown error',
    });
  }
});

app.get('/api/overview', async (req, res) => {
  try {
    const force = req.query.refresh === '1';
    const overview = await getOverview(force);
    res.json(overview);
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Failed to load overview',
    });
  }
});

app.get('/api/stocks', async (req, res) => {
  try {
    const overview = await getOverview(false);
    const chain = typeof req.query.chain === 'string' ? req.query.chain : null;
    const issuer = typeof req.query.issuer === 'string' ? req.query.issuer : null;
    const regime = typeof req.query.regime === 'string' ? req.query.regime : null;

    let items = overview.tokens;
    if (chain) items = items.filter((t) => t.chainId === chain);
    if (issuer) items = items.filter((t) => t.issuerId === issuer);
    if (regime) items = items.filter((t) => t.activityRegime === regime);

    res.json({
      count: items.length,
      lastUpdated: overview.lastUpdated,
      tokens: items,
    });
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Failed to load stocks',
    });
  }
});

app.get('/api/stocks/:id', async (req, res) => {
  try {
    const overview = await getOverview(false);
    const token = overview.tokens.find((t) => t.id === req.params.id);
    if (!token) {
      res.status(404).json({ error: 'Token deployment not found' });
      return;
    }
    const siblings = overview.tokens.filter(
      (t) => t.underlyingTicker === token.underlyingTicker && t.id !== token.id,
    );
    res.json({ token, siblings });
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Failed to load token',
    });
  }
});

app.post('/api/refresh', async (_req, res) => {
  try {
    const overview = await getOverview(true);
    res.json(overview);
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Failed to refresh overview',
    });
  }
});

app.listen(PORT, () => {
  console.log(`StockLedger API listening on http://localhost:${PORT}`);
});
