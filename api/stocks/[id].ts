import { getOverview } from '../../server/services/aggregator.js';
import type { VercelReq, VercelRes } from '../_types.js';

export default async function handler(req: VercelReq, res: VercelRes) {
  try {
    const id = typeof req.query.id === 'string' ? req.query.id : '';
    const overview = await getOverview(false);
    const token = overview.tokens.find((t) => t.id === id);
    if (!token) {
      res.status(404).json({ error: 'Token deployment not found' });
      return;
    }
    const siblings = overview.tokens.filter(
      (t) => t.underlyingTicker === token.underlyingTicker && t.id !== token.id,
    );
    res.status(200).json({ token, siblings });
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Failed to load token',
    });
  }
}
