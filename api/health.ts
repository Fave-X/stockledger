import { getAdapterHealth } from '../server/services/aggregator.js';
import type { VercelReq, VercelRes } from './_types.js';

export default async function handler(_req: VercelReq, res: VercelRes) {
  try {
    const health = await getAdapterHealth();
    res.status(200).json(health);
  } catch (err) {
    res.status(500).json({
      overall: 'degraded',
      checkedAt: new Date().toISOString(),
      error: err instanceof Error ? err.message : 'Unknown error',
    });
  }
}
