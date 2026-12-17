const env = import.meta.env as Record<string, string | undefined>;

export function getApiBaseUrl(): string {
  const configured = (env.VITE_API_URL || env.NEXT_PUBLIC_API_URL || '').trim().replace(/\/+$/, '');
  return configured;
}

function isFetchAllowed(baseUrl: string): boolean {
  if (!baseUrl || typeof fetch !== 'function') return false;
  if (typeof navigator !== 'undefined' && navigator.userAgent.toLowerCase().includes('jsdom')) {
    return Boolean((globalThis as { __FLOCKORA_TEST_BACKEND_FETCH__?: boolean }).__FLOCKORA_TEST_BACKEND_FETCH__);
  }
  return true;
}

export interface BackendHealthStatus {
  reachable: boolean;
  status?: string;
  service?: string;
  database_engine?: string;
  obs_mode?: 'huawei_obs' | 'local_fallback' | string;
  mindspore?: {
    mindspore_version: string;
    device_target: string;
    disease_model_loaded: boolean;
    disease_weights_origin: string;
    vision_model_loaded: boolean;
    vision_weights_origin: string;
  };
}

export interface DiseaseAnalysisResponse {
  outbreak_id: string;
  farm_id: string;
  storage: {
    mode: 'huawei_obs' | 'local_fallback';
    uri: string;
    object_key: string;
    detail: string;
  };
  prediction: {
    model_available: boolean;
    framework: string;
    model_version: string;
    predicted_label: string;
    confidence: number;
    probabilities: Record<string, number>;
    clinical_disclaimer: string;
  };
  recommended_actions: string[];
  herbal_support: Array<{
    id: string;
    common_name: string;
    scientific_name: string;
    local_name: string;
    region: string;
    documented_use: string;
    safety_warning: string;
    veterinary_guidance: string;
  }>;
}

async function fetchBackendJson<T>(
  path: string,
  options: RequestInit = {},
): Promise<{ ok: boolean; status: number; data?: T }> {
  const baseUrl = getApiBaseUrl();
  if (!isFetchAllowed(baseUrl)) return { ok: false, status: 0 };

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const resp = await fetch(`${baseUrl}${path}`, {
      ...options,
      signal: controller.signal,
    });
    if (!resp.ok) return { ok: false, status: resp.status };
    const data = (await resp.json()) as T;
    return { ok: true, status: resp.status, data };
  } catch {
    return { ok: false, status: 0 };
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchBackendHealth(): Promise<BackendHealthStatus> {
  const res = await fetchBackendJson<Omit<BackendHealthStatus, 'reachable'>>('/api/v1/health');
  if (!res.ok || !res.data) return { reachable: false };
  return { reachable: true, ...res.data };
}

export async function analyzeDiseaseImageWithBackend(
  file: File,
  params: {
    farmId: string;
    farmName: string;
    district: string;
    latitude?: number;
    longitude?: number;
    notes?: string;
    preferredLanguage?: string;
  },
): Promise<DiseaseAnalysisResponse | null> {
  const baseUrl = getApiBaseUrl();
  if (!isFetchAllowed(baseUrl)) return null;

  const form = new FormData();
  form.append('file', file);
  form.append('farm_id', params.farmId);
  form.append('farm_name', params.farmName);
  form.append('district', params.district);
  form.append('latitude', String(params.latitude ?? 0.3691));
  form.append('longitude', String(params.longitude ?? 32.5668));
  form.append('notes', params.notes ?? '');
  form.append('preferred_language', params.preferredLanguage ?? 'en');

  const res = await fetchBackendJson<DiseaseAnalysisResponse>('/api/v1/disease/predict', {
    method: 'POST',
    body: form,
  });
  return res.ok && res.data ? res.data : null;
}

export async function postBackendFlock(payload: {
  id?: string;
  farm_id: string;
  farm_name: string;
  house_name: string;
  breed: string;
  bird_count: number;
  target_percent?: number;
  health_status?: string;
  observation?: string;
}) {
  return fetchBackendJson<{ ok: boolean; id: string }>('/api/v1/flocks', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}

export async function fetchBackendFlocks() {
  return fetchBackendJson<Array<{
    id: string;
    farmId: string;
    breed: string;
    birds: number;
    house: string;
    targetPercent: number;
    health: string;
  }>>('/api/v1/flocks');
}

export async function postBackendDiseaseReport(payload: {
  id?: string;
  title: string;
  scope: string;
  district: string;
  latitude: number;
  longitude: number;
  symptom_category: string;
  observed_signs: string;
  affected_birds: number;
  mortality_reported: number;
  warning_level: string;
  consent_shared: boolean;
}) {
  return fetchBackendJson<{ ok: boolean; id: string }>('/api/v1/disease/reports', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}

export async function fetchBackendDiseaseReports() {
  return fetchBackendJson<Array<Record<string, unknown>>>('/api/v1/disease/reports');
}

export async function fetchBackendAlerts() {
  return fetchBackendJson<Array<{
    id: string;
    title: string;
    detail: string;
    severity: 'High' | 'Medium' | 'Low';
    category: string;
    status: 'Open' | 'Acknowledged' | 'Snoozed' | 'Resolved';
  }>>('/api/v1/alerts');
}

export async function patchBackendAlertStatus(
  alertId: string,
  status: 'Open' | 'Acknowledged' | 'Snoozed' | 'Resolved',
) {
  return fetchBackendJson<{ ok: boolean; id: string; status: string }>(
    `/api/v1/alerts/${encodeURIComponent(alertId)}`,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    },
  );
}

export async function fetchBackendHerbalRemedies(lang: 'en' | 'lg' | 'nyn' | 'ttj' = 'en') {
  return fetchBackendJson<Array<Record<string, unknown>>>(`/api/v1/herbs?lang=${encodeURIComponent(lang)}`);
}

export async function fetchBackendFarmProduction() {
  return fetchBackendJson<Record<string, unknown>>('/api/v1/farm/production');
}

export async function fetchBackendCreditProfile(farmId = 'farm-kawempe-1') {
  return fetchBackendJson<Record<string, unknown>>(`/api/v1/finance/credit-profile?farm_id=${encodeURIComponent(farmId)}`);
}

export async function fetchBackendWasteListings() {
  return fetchBackendJson<{ biosecurity_rule: string; listings: Array<Record<string, unknown>> }>('/api/v1/waste/listings');
}

export async function postBackendWasteListing(payload: {
  id?: string;
  farm_id: string;
  farm_name: string;
  title: string;
  stream_type?: 'fertilizer_compost' | 'biogas_slurry' | 'upcycled_byproduct';
  region: string;
  estimated_kg: number;
  measured_kg: number;
  price_ugx: number;
  buyer_partner?: string;
}) {
  return fetchBackendJson<{ ok: boolean; id: string; status: string }>('/api/v1/waste/listings', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}

export interface VisionAnalyzeResponse {
  id: string;
  mode: 'flock_vision' | 'egg_vision';
  original_detected_count: number;
  uncertain_detections: number;
  average_confidence: number;
  anomaly_detected: boolean;
  scene_classification: string;
  model_version: string;
  status_message: string;
  storage: { mode: string; uri: string };
  sample_frames: Array<{
    frame_index: number;
    timestamp_sec: number;
    boxes: Array<{
      track_id: string;
      label: string;
      confidence: number;
      x: number;
      y: number;
      width: number;
      height: number;
      uncertain: boolean;
      crossed_line?: boolean;
    }>;
  }>;
}

export async function analyzeVisionFrameWithBackend(
  file: File,
  params: {
    mode: 'flock_vision' | 'egg_vision';
    farmId: string;
    farmName: string;
    houseId: string;
    houseName: string;
  },
): Promise<VisionAnalyzeResponse | null> {
  const baseUrl = getApiBaseUrl();
  if (!isFetchAllowed(baseUrl)) return null;

  const form = new FormData();
  form.append('file', file);
  form.append('mode', params.mode);
  form.append('farm_id', params.farmId);
  form.append('farm_name', params.farmName);
  form.append('house_id', params.houseId);
  form.append('house_name', params.houseName);

  const res = await fetchBackendJson<VisionAnalyzeResponse>('/api/v1/flock/count', {
    method: 'POST',
    body: form,
  });
  return res.ok && res.data ? res.data : null;
}

export async function postBackendCreditApplication(payload: {
  id: string;
  certificate_id: string;
  farmer_name: string;
  farm_name: string;
  institution_name: string;
  request_type: string;
  emergency_category?: string;
  requested_amount_ugx: number;
  trust_score: number;
  bcs_digest?: string;
  purpose: string;
  consent_granted: boolean;
  next_monitoring_date?: string;
}) {
  return fetchBackendJson<{ ok: boolean; id: string; status: string }>('/api/v1/credit/ledger', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}

export async function patchBackendCreditDecision(
  applicationId: string,
  payload: {
    status: 'Approved' | 'Rejected' | 'Pending independent assessment';
    interest_rate_percent?: number;
    next_monitoring_date?: string;
  },
) {
  return fetchBackendJson<{ ok: boolean; id: string; status: string }>(
    `/api/v1/credit/ledger/${encodeURIComponent(applicationId)}`,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    },
  );
}
