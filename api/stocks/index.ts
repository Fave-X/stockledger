import { getOverview } from '../../server/services/aggregator.js';
import type { VercelReq, VercelRes } from '../_types.js';

export default async function handler(req: VercelReq, res: VercelRes) {
  try {
    const overview = await getOverview(false);
    const chain = typeof req.query.chain === 'string' ? req.query.chain : null;
    const issuer = typeof req.query.issuer === 'string' ? req.query.issuer : null;
    const regime = typeof req.query.regime === 'string' ? req.query.regime : null;

    let items = overview.tokens;
    if (chain) items = items.filter((t) => t.chainId === chain);
    if (issuer) items = items.filter((t) => t.issuerId === issuer);
    if (regime) items = items.filter((t) => t.activityRegime === regime);

    res.status(200).json({
      count: items.length,
      lastUpdated: overview.lastUpdated,
      tokens: items,
    });
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Failed to load stocks',
    });
  }
}
