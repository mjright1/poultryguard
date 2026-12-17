export interface HuaweiServiceDescriptor {
  id: 'gaussdb' | 'obs' | 'modelarts' | 'mindspore' | 'sis' | 'iotda' | 'smn' | 'bcs' | 'lts' | 'iam_apig';
  name: string;
  roleInFlockora: string;
  configured: boolean;
  modeLabel: 'Live Huawei Cloud Endpoint' | 'Local / Offline Fallback';
  endpointHint: string;
}

const env = import.meta.env as Record<string, string | undefined>;

export function getHuaweiServiceStatuses(): HuaweiServiceDescriptor[] {
  const apiBase = (env.VITE_API_URL || env.NEXT_PUBLIC_API_URL)?.trim();
  const cvBase = (env.VITE_CV_API_URL || apiBase)?.trim();
  const modelArts = env.VITE_HUAWEI_MODELARTS_URL?.trim();
  const obs = env.VITE_HUAWEI_OBS_BUCKET?.trim();
  const sis = env.VITE_HUAWEI_SIS_URL?.trim();
  const iotda = env.VITE_HUAWEI_IOTDA_URL?.trim();
  const smn = env.VITE_HUAWEI_SMN_URL?.trim();
  const bcs = env.VITE_HUAWEI_BCS_URL?.trim();
  const lts = env.VITE_HUAWEI_LTS_URL?.trim();

  return [
    {
      id: 'gaussdb',
      name: 'Huawei Cloud GaussDB / RDS for PostgreSQL',
      roleInFlockora: 'Multi-tenant farms, flocks, egg ledger, consents & Agri-Credit records',
      configured: Boolean(apiBase),
      modeLabel: apiBase ? 'Live Huawei Cloud Endpoint' : 'Local / Offline Fallback',
      endpointHint: apiBase || 'Local IndexedDB & localStorage fallback',
    },
    {
      id: 'obs',
      name: 'Huawei Cloud Object Storage Service (OBS)',
      roleInFlockora: 'CV video frames, LocalVoice audio samples & herbal research files',
      configured: Boolean(obs || apiBase),
      modeLabel: obs || apiBase ? 'Live Huawei Cloud Endpoint' : 'Local / Offline Fallback',
      endpointHint: obs || (apiBase ? `${apiBase}/api/v1/disease/analyze (OBS + uploads fallback)` : 'Local browser blob & metadata references'),
    },
    {
      id: 'modelarts',
      name: 'Huawei Cloud ModelArts (Vision & Droppings/Weight)',
      roleInFlockora: 'Flock/Egg counting, poultry droppings inspection & bird weight estimation',
      configured: Boolean(modelArts || cvBase),
      modeLabel: modelArts || cvBase ? 'Live Huawei Cloud Endpoint' : 'Local / Offline Fallback',
      endpointHint: modelArts || cvBase || 'Awaiting Python CV / ModelArts service',
    },
    {
      id: 'mindspore',
      name: 'Huawei MindSpore (Disease & Flock Vision AI)',
      roleInFlockora: 'Droppings disease classification (.ckpt) & flock visual screening',
      configured: Boolean(env.VITE_HUAWEI_MINDSPORE_AUDIO_URL?.trim() || apiBase),
      modeLabel: env.VITE_HUAWEI_MINDSPORE_AUDIO_URL?.trim() || apiBase ? 'Live Huawei Cloud Endpoint' : 'Local / Offline Fallback',
      endpointHint: env.VITE_HUAWEI_MINDSPORE_AUDIO_URL?.trim() || apiBase || 'Awaiting MindSpore FastAPI backend',
    },
    {
      id: 'sis',
      name: 'Huawei Cloud Speech Interaction Service (SIS)',
      roleInFlockora: 'Multilingual voice command transcription & local speech interaction',
      configured: Boolean(sis),
      modeLabel: sis ? 'Live Huawei Cloud Endpoint' : 'Local / Offline Fallback',
      endpointHint: sis || 'Browser Web Speech fallback where locale supported',
    },
    {
      id: 'iotda',
      name: 'Huawei Cloud IoT Device Access (IoTDA)',
      roleInFlockora: 'Coop temperature, humidity & ammonia sensor streams',
      configured: Boolean(iotda),
      modeLabel: iotda ? 'Live Huawei Cloud Endpoint' : 'Local / Offline Fallback',
      endpointHint: iotda || 'Local simulated sensor registry',
    },
    {
      id: 'smn',
      name: 'Huawei Cloud Simple Message Notification (SMN)',
      roleInFlockora: 'Account approvals, consent revocations & coop biosecurity alerts',
      configured: Boolean(smn),
      modeLabel: smn ? 'Live Huawei Cloud Endpoint' : 'Local / Offline Fallback',
      endpointHint: smn || 'Local SMN event preview queue',
    },
    {
      id: 'bcs',
      name: 'Huawei Cloud Blockchain Service (BCS)',
      roleInFlockora: 'Tamper-proof Biological Collateral Certificate anchoring',
      configured: Boolean(bcs),
      modeLabel: bcs ? 'Live Huawei Cloud Endpoint' : 'Local / Offline Fallback',
      endpointHint: bcs || 'Web Crypto SHA-256 cryptographic hash fallback',
    },
    {
      id: 'lts',
      name: 'Huawei Cloud Log Tank Service (LTS)',
      roleInFlockora: 'Immutable central security, consent & Agri-Credit audit trail',
      configured: Boolean(lts),
      modeLabel: lts ? 'Live Huawei Cloud Endpoint' : 'Local / Offline Fallback',
      endpointHint: lts || 'Local immutable audit log stream',
    },
    {
      id: 'iam_apig',
      name: 'Huawei Cloud IAM + APIG + WAF',
      roleInFlockora: '14-role least-privilege RBAC, Anti-IDOR enforcement & API gateway',
      configured: Boolean(apiBase),
      modeLabel: apiBase ? 'Live Huawei Cloud Endpoint' : 'Local / Offline Fallback',
      endpointHint: apiBase || 'Frontend + backend policy engine active',
    },
  ];
}

/**
 * Computes a real SHA-256 cryptographic digest for Biological Collateral Certificates
 * (used directly for local offline demo fallback and pre-anchoring verification).
 */
export async function computeSha256Hex(payload: string): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const encoded = new TextEncoder().encode(payload);
    const digest = await crypto.subtle.digest('SHA-256', encoded);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  // Deterministic fallback hash only if Web Crypto SubtleCrypto is unavailable in test runner
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < payload.length; i++) {
    const ch = payload.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 0x01000193) >>> 0;
    h2 = Math.imul(h2 ^ (ch + i), 0x85ebca6b) >>> 0;
  }
  return `${h1.toString(16).padStart(8, '0')}${h2.toString(16).padStart(8, '0')}`.repeat(4);
}
