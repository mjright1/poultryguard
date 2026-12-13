import type { VercelRequest, VercelResponse } from '@vercel/node';
import {
  FARM_STATE_STORE_KEY,
  getStorageBackendInfo,
  loadRbacSnapshot,
  readCloudJson,
  verifySessionToken,
  writeCloudJson,
} from './_store.js';

interface CloudWorkspaceStateEnvelope {
  updatedAt: string;
  updatedByUserId: string;
  state: Record<string, unknown>;
}

function parseBody(req: VercelRequest): Record<string, unknown> {
  if (!req.body) return {};
  if (typeof req.body === 'string') {
    try {
      return JSON.parse(req.body) as Record<string, unknown>;
    } catch {
      return {};
    }
  }
  if (typeof req.body === 'object') return req.body as Record<string, unknown>;
  return {};
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Cache-Control', 'no-store');
  const storageInfo = getStorageBackendInfo();

  try {
    const authHeader = typeof req.headers.authorization === 'string' ? req.headers.authorization : undefined;
    const claims = await verifySessionToken(authHeader);
    if (!claims) {
      res.status(401).json({ ok: false, message: 'Authentication required for cloud workspace sync.' });
      return;
    }

    const snapshot = await loadRbacSnapshot();
    const actor = snapshot.users.find((u) => u.userId === claims.sub);
    if (!actor || actor.status !== 'active') {
      res.status(403).json({ ok: false, message: 'Active account required for cloud sync.' });
      return;
    }

    if (req.method === 'GET') {
      const envelope = await readCloudJson<CloudWorkspaceStateEnvelope>(FARM_STATE_STORE_KEY);
      res.status(200).json({
        ok: true,
        ...storageInfo,
        envelope: envelope ?? null,
      });
      return;
    }

    if (req.method === 'POST') {
      const body = parseBody(req);
      const nextState = body.state;
      if (!nextState || typeof nextState !== 'object' || Array.isArray(nextState)) {
        res.status(400).json({ ok: false, message: 'Valid state payload required.' });
        return;
      }

      const envelope: CloudWorkspaceStateEnvelope = {
        updatedAt: new Date().toISOString(),
        updatedByUserId: actor.userId,
        state: nextState as Record<string, unknown>,
      };
      await writeCloudJson(FARM_STATE_STORE_KEY, envelope);
      res.status(200).json({
        ok: true,
        ...storageInfo,
        updatedAt: envelope.updatedAt,
      });
      return;
    }

    res.status(405).json({ ok: false, message: 'Method not allowed.' });
  } catch (err) {
    res.status(500).json({
      ok: false,
      message: err instanceof Error ? err.message : 'Cloud workspace sync failed.',
    });
  }
}
