import { getOverview } from '../server/services/aggregator.js';
import type { VercelReq, VercelRes } from './_types.js';

export default async function handler(req: VercelReq, res: VercelRes) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    res.status(405).json({ error: 'Method not allowed. Use POST.' });
    return;
  }

  try {
    const overview = await getOverview(true);
    res.status(200).json(overview);
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Failed to refresh overview',
    });
  }
}
