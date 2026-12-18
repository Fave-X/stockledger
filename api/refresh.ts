import { getOverview } from '../server/services/aggregator.js';
import type { VercelReq, VercelRes } from './_types.js';

export default async function handler(_req: VercelReq, res: VercelRes) {
  try {
    const overview = await getOverview(true);
    res.status(200).json(overview);
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Failed to refresh overview',
    });
  }
}
