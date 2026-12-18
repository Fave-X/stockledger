import { getOverview } from '../server/services/aggregator.js';
import type { VercelReq, VercelRes } from './_types.js';

export default async function handler(req: VercelReq, res: VercelRes) {
  try {
    const force = req.query.refresh === '1';
    const overview = await getOverview(force);
    res.setHeader('Cache-Control', 's-maxage=60, stale-while-revalidate=300');
    res.status(200).json(overview);
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Failed to load overview',
    });
  }
}
