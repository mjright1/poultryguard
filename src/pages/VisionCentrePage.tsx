import {
  Badge,
  Body1,
  Button,
  Card,
  CardHeader,
  Caption1,
  Checkbox,
  Dropdown,
  Field,
  Input,
  MessageBar,
  MessageBarBody,
  MessageBarTitle,
  Option,
  Tab,
  TabList,
  Table,
  TableBody,
  TableCell,
  TableHeader,
  TableHeaderCell,
  TableRow,
  Title3,
} from '@fluentui/react-components';
import {
  ArrowClockwiseRegular,
  CameraRegular,
  CheckmarkRegular,
  FoodEggRegular,
  HistoryRegular,
  PeopleRegular,
  ShieldCheckmarkRegular,
  VideoClipRegular,
  WarningRegular,
} from '@fluentui/react-icons';
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  CV_API_BASE,
  fetchCVHealth,
  postSessionReviewToCVService,
  submitVisionSession,
  type CVServiceHealth,
} from '../api/cvClient';
import { getHuaweiServiceStatuses } from '../cloud/huaweiAdapters';
import type { EggBatch, EggCollectionZone, VisionMode, VisionSession } from '../api/types';
import { AppDialog } from '../components/AppDialog';
import { FormError, HeroPanel, PageTitle, SectionHeading } from '../components/PagePrimitives';
import { useAuth } from '../state/AuthProvider';
import { useFarm } from '../state/FarmProvider';
import { resolveActiveFarmContext } from '../utils/farmContext';
import { currentTimeLabel, makeAudit, newEggBatchId } from '../utils/records';

const DEFAULT_ZONE: EggCollectionZone = {
  x: 0.12,
  y: 0.16,
  width: 0.76,
  height: 0.68,
  countingLineY: 0.54,
};

export function VisionCentrePage() {
  const { state, dispatch } = useFarm();
  const farmCtx = resolveActiveFarmContext(state);
  const { actor, can } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedTab = searchParams.get('tab');

  const [mode, setMode] = useState<VisionMode>(requestedTab === 'egg' ? 'egg_vision' : 'flock_vision');
  useEffect(() => {
    if (requestedTab === 'egg') setMode('egg_vision');
    else if (requestedTab === 'flock') setMode('flock_vision');
  }, [requestedTab]);
  const [health, setHealth] = useState<CVServiceHealth | null>(null);
  const [checkingHealth, setCheckingHealth] = useState(false);

  const [selectedHouseId, setSelectedHouseId] = useState(state.extension.houses[0]?.id ?? 'house-1');
  const [selectedFlockId, setSelectedFlockId] = useState(state.flocks[0]?.id ?? '');
  const [sourceType, setSourceType] = useState<'recorded_upload' | 'live_camera_prep'>('recorded_upload');
  const [cameraStreamLabel, setCameraStreamLabel] = useState('House 1 Edge RTSP Camera (Planned)');
  const [eggGrade, setEggGrade] = useState<EggBatch['grade']>('Large');
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [videoPreviewUrl, setVideoPreviewUrl] = useState<string | null>(null);
  const [webcamActive, setWebcamActive] = useState(false);
  const [zone, setZone] = useState<EggCollectionZone>(DEFAULT_ZONE);

  const [submitting, setSubmitting] = useState(false);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [activeFrameIdx, setActiveFrameIdx] = useState(0);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  // Human review dialog state
  const [reviewTarget, setReviewTarget] = useState<VisionSession | null>(null);
  const [reviewedCountInput, setReviewedCountInput] = useState('');
  const [applyToFlock, setApplyToFlock] = useState(true);
  const [reviewError, setReviewError] = useState('');

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const webcamVideoRef = useRef<HTMLVideoElement | null>(null);
  const webcamStreamRef = useRef<MediaStream | null>(null);

  const canApprove = can('approve', 'vision_sessions').allowed;
  const canCreateEgg = can('create', 'egg_ledger').allowed;

  const sessions = state.extension.visionSessions ?? [];
  const modeSessions = useMemo(
    () => sessions.filter((s) => s.mode === mode),
    [sessions, mode],
  );
  const inspectedSession = useMemo(
    () => modeSessions.find((s) => s.id === activeSessionId) ?? modeSessions[0] ?? null,
    [modeSessions, activeSessionId],
  );

  const refreshHealth = async () => {
    setCheckingHealth(true);
    const res = await fetchCVHealth();
    setHealth(res);
    setCheckingHealth(false);
  };

  useEffect(() => {
    void refreshHealth();
  }, []);

  useEffect(() => {
    return () => {
      if (videoPreviewUrl) URL.revokeObjectURL(videoPreviewUrl);
      webcamStreamRef.current?.getTracks().forEach((track) => track.stop());
    };
  }, [videoPreviewUrl]);

  const stopWebcam = () => {
    webcamStreamRef.current?.getTracks().forEach((track) => track.stop());
    webcamStreamRef.current = null;
    setWebcamActive(false);
  };

  const startWebcam = async () => {
    setError('');
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setError('Camera access is not supported in this browser.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      webcamStreamRef.current = stream;
      setWebcamActive(true);
      setTimeout(() => {
        if (webcamVideoRef.current) {
          webcamVideoRef.current.srcObject = stream;
        }
      }, 60);
    } catch {
      setError('Could not access device camera. Allow camera permissions or upload a photo/video file.');
    }
  };

  const captureWebcamSnapshot = () => {
    const vid = webcamVideoRef.current;
    if (!vid) return;
    const snap = document.createElement('canvas');
    snap.width = vid.videoWidth || 640;
    snap.height = vid.videoHeight || 480;
    const ctx = snap.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(vid, 0, 0, snap.width, snap.height);
    snap.toBlob((blob) => {
      if (!blob) return;
      const snapFile = new File([blob], `camera-capture-${Date.now()}.jpg`, { type: 'image/jpeg' });
      stopWebcam();
      handleFileSelected(snapFile);
    }, 'image/jpeg', 0.92);
  };

  const loadSampleCoopPhoto = async () => {
    setError('');
    try {
      const res = await fetch(`${import.meta.env.BASE_URL}images/hero-chickens.jpg`);
      const blob = await res.blob();
      const sampleFile = new File([blob], 'coop-sample-hens.jpg', { type: 'image/jpeg' });
      handleFileSelected(sampleFile);
    } catch {
      setError('Could not load sample coop image.');
    }
  };

  // Draw collection zone, counting line, and bounding boxes onto the preview overlay canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const width = canvas.width;
    const height = canvas.height;
    ctx.clearRect(0, 0, width, height);

    if (mode === 'egg_vision') {
      const zx = zone.x * width;
      const zy = zone.y * height;
      const zw = zone.width * width;
      const zh = zone.height * height;
      const lineY = zone.countingLineY * height;

      ctx.strokeStyle = '#2f7d4a';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 4]);
      ctx.strokeRect(zx, zy, zw, zh);
      ctx.setLineDash([]);

      ctx.fillStyle = 'rgba(47, 125, 74, 0.10)';
      ctx.fillRect(zx, zy, zw, zh);

      ctx.strokeStyle = '#e09f3e';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(zx, lineY);
      ctx.lineTo(zx + zw, lineY);
      ctx.stroke();

      ctx.fillStyle = '#e09f3e';
      ctx.font = '600 12px "Segoe UI", sans-serif';
      ctx.fillText('Collection Zone & Counting Line', zx + 6, Math.max(16, lineY - 6));
    }

    const frames = inspectedSession?.sampleFrames ?? [];
    const frame = frames[activeFrameIdx];
    if (frame) {
      for (const box of frame.boxes) {
        const bx = box.x * width;
        const by = box.y * height;
        const bw = box.width * width;
        const bh = box.height * height;
        ctx.strokeStyle = box.uncertain ? '#d97706' : box.crossedLine ? '#16a34a' : '#2563eb';
        ctx.lineWidth = 2;
        ctx.strokeRect(bx, by, bw, bh);

        const label = `${box.trackId} · ${box.label} ${Math.round(box.confidence * 100)}%${box.uncertain ? ' (uncertain)' : ''}`;
        ctx.fillStyle = box.uncertain ? 'rgba(217, 119, 6, 0.85)' : 'rgba(24, 37, 29, 0.85)';
        ctx.fillRect(bx, Math.max(0, by - 18), Math.min(width - bx, label.length * 6.5 + 10), 18);
        ctx.fillStyle = '#ffffff';
        ctx.font = '600 11px "Segoe UI", sans-serif';
        ctx.fillText(label, bx + 4, Math.max(12, by - 5));
      }
    }
  }, [mode, zone, inspectedSession, activeFrameIdx]);

  const handleFileSelected = (file: File | null) => {
    if (videoPreviewUrl) URL.revokeObjectURL(videoPreviewUrl);
    setVideoFile(file);
    setVideoPreviewUrl(file ? URL.createObjectURL(file) : null);
    setError('');
  };

  const handleAnalyze = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');
    setFeedback('');
    if (sourceType === 'recorded_upload' && !videoFile) {
      setError('Select a recorded video file before starting an analysis session.');
      return;
    }
    const house = farmCtx.farmHouses.find((h) => h.id === selectedHouseId) ?? farmCtx.farmHouses[0] ?? state.extension.houses[0];
    setSubmitting(true);
    const session = await submitVisionSession({
      mode,
      farmId: farmCtx.activeFarmId,
      farmName: farmCtx.activeFarmName,
      houseId: house?.id ?? selectedHouseId,
      houseName: house?.name ?? 'House 1',
      flockId: mode === 'flock_vision' ? selectedFlockId : undefined,
      videoSource: sourceType === 'recorded_upload' ? (videoFile?.name ?? 'Uploaded video') : cameraStreamLabel,
      sourceType,
      file: sourceType === 'recorded_upload' ? videoFile : null,
      collectionZone: mode === 'egg_vision' ? zone : undefined,
      eggGrade: mode === 'egg_vision' ? eggGrade : undefined,
    });
    setSubmitting(false);

    dispatch({
      type: 'add-vision-session',
      session,
      audit: makeAudit(
        `${mode === 'flock_vision' ? 'Flock Vision' : 'Egg Vision'} session logged`,
        `${session.id} · ${session.houseName} · ${session.processingStatus}`,
      ),
    });
    setActiveSessionId(session.id);
    setActiveFrameIdx(0);
    setFeedback(session.statusMessage);
  };

  const openReview = (session: VisionSession) => {
    setReviewTarget(session);
    const seedCount = session.reviewedCount ?? session.originalDetectedCount ?? 0;
    setReviewedCountInput(seedCount > 0 ? String(seedCount) : '');
    setApplyToFlock(Boolean(session.flockId));
    setReviewError('');
  };

  const saveReview = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!reviewTarget) return;
    const parsed = Number(reviewedCountInput);
    if (!Number.isInteger(parsed) || parsed < 0) {
      setReviewError('Enter a verified non-negative whole-number count.');
      return;
    }
    const reviewerName = actor?.fullName ?? state.settings.profileName;
    const reviewedAt = `Today · ${currentTimeLabel()}`;
    await postSessionReviewToCVService(reviewTarget.id, parsed, reviewerName);

    dispatch({
      type: 'review-vision-session',
      sessionId: reviewTarget.id,
      reviewedCount: parsed,
      reviewer: reviewerName,
      reviewedAt,
      applyToFlockId: reviewTarget.mode === 'flock_vision' && applyToFlock ? reviewTarget.flockId : undefined,
      audit: makeAudit(
        `${reviewTarget.mode === 'flock_vision' ? 'Flock Vision' : 'Egg Vision'} count reviewed`,
        `${reviewTarget.id} · original: ${reviewTarget.originalDetectedCount ?? 'awaiting model'} -> confirmed: ${parsed} by ${reviewerName}`,
      ),
    });
    setFeedback(`Session ${reviewTarget.id} reviewed by ${reviewerName} (confirmed count: ${parsed}).`);
    setReviewTarget(null);
    setReviewError('');
  };

  const postToEggLedger = (session: VisionSession) => {
    if (session.postedToEggLedger || session.postedEggBatchId) {
      setError(`Session ${session.id} was already posted to Egg Ledger (${session.postedEggBatchId}). Duplicate submission blocked.`);
      return;
    }
    const count = session.reviewedCount ?? session.originalDetectedCount;
    if (count === null || count <= 0) {
      setError('Complete human review with a positive confirmed egg count before posting to the Egg Ledger.');
      return;
    }
    const batch: EggBatch = {
      id: newEggBatchId(state.eggs.length),
      grade: session.eggGrade ?? 'Large',
      count,
      qualityPercent: 94,
      status: 'Reconciled',
      collectedAt: `Today · ${currentTimeLabel()}`,
    };
    dispatch({
      type: 'post-egg-vision-to-ledger',
      sessionId: session.id,
      batch,
      audit: makeAudit(
        'Egg Vision session posted to Egg Ledger',
        `${batch.id} · ${batch.count} ${batch.grade} eggs (from ${session.id}, CV count: ${session.originalDetectedCount ?? 'manual'})`,
      ),
    });
    setFeedback(`Confirmed count (${count} eggs) posted once to Egg Ledger as ${batch.id}.`);
  };

  const currentModel = health?.models.find((m) => m.mode === mode);

  return (
    <div className="page-stack">
      <PageTitle
        eyebrow="STAGE 3 · COMPUTER VISION CENTRE"
        title="Computer Vision Centre"
        description="Analyze poultry house and egg-collection video using the Python FastAPI + OpenCV + YOLO-compatible service with mandatory human review."
        action={
          <Button appearance="secondary" icon={<ArrowClockwiseRegular />} disabled={checkingHealth} onClick={() => void refreshHealth()}>
            {checkingHealth ? 'Checking CV service…' : 'Check CV Service'}
          </Button>
        }
      />

      <HeroPanel
        eyebrow="FLOCK VISION & EGG VISION · HUMAN-IN-THE-LOOP"
        title="Accurate session counting, never fabricated."
        description="Tracking IDs are temporary and scoped to a single session only. Original CV counts and human-reviewed counts are preserved side by side."
        heroImage="images/vision-detected.jpg"
        statusLabel={health?.reachable ? 'FastAPI CV Active' : 'Browser COCO-SSD Ready'}
        statusDetail={`${sessions.length} sessions recorded`}
        primaryAction={<Button appearance="primary" icon={<PeopleRegular />} onClick={() => setMode('flock_vision')}>Flock Vision</Button>}
        secondaryAction={<Button appearance="secondary" icon={<FoodEggRegular />} onClick={() => setMode('egg_vision')}>Egg Vision</Button>}
      />

      {/* Honest CV Service & Model Installation Status */}
      <MessageBar intent={health?.reachable && currentModel?.model_available ? 'success' : 'warning'}>
        <WarningRegular />
        <MessageBarBody>
          <MessageBarTitle>
            {!health?.reachable
              ? `Python CV Service Offline (${CV_API_BASE})`
              : currentModel?.model_available
                ? `CV Service Ready · ${currentModel.model_version}`
                : `CV Service Connected · Model Awaiting Installation`}
          </MessageBarTitle>
          {!health?.reachable
            ? (health?.error ?? 'Start the Python FastAPI service (`services/cv-service`) or configure Huawei Cloud ModelArts (`VITE_HUAWEI_MODELARTS_URL`) to run live inference. Videos remain reviewable locally without fabricated detections.')
            : currentModel?.status_message}
          {' '}Droppings health &amp; weight estimation ({getHuaweiServiceStatuses().find((s) => s.id === 'modelarts')?.modeLabel}) are awaiting trained ModelArts/MindSpore weights.
        </MessageBarBody>
      </MessageBar>

      {error ? <FormError>{error}</FormError> : null}
      {feedback ? <div className="inline-success" role="status">{feedback}</div> : null}

      <Card className="content-card">
        <TabList
          selectedValue={mode}
          onTabSelect={(_, data) => {
            if (data.value === 'flock_vision' || data.value === 'egg_vision') {
              setMode(data.value);
              setSearchParams({ tab: data.value === 'egg_vision' ? 'egg' : 'flock' });
              setActiveFrameIdx(0);
            }
          }}
          className="page-tabs"
        >
          <Tab value="flock_vision" icon={<PeopleRegular />}>Flock Vision (Birds)</Tab>
          <Tab value="egg_vision" icon={<FoodEggRegular />}>Egg Vision (Collection &amp; Ledger)</Tab>
        </TabList>

        <div className="two-column-form-layout" style={{ marginTop: 14 }}>
          {/* Left column: Capture / Upload / Configuration */}
          <Card className="form-panel">
            <div className="panel-color-bar panel-color-bar--green">
              <span>{mode === 'flock_vision' ? 'Flock Vision Input' : 'Egg Vision Input'}</span>
              <Badge appearance="filled" color="success">Active</Badge>
            </div>
            <CardHeader
              header={<SectionHeading title={mode === 'flock_vision' ? 'Flock Vision Session' : 'Egg Vision Session'} icon={<VideoClipRegular />} />}
              description={
                mode === 'flock_vision'
                  ? 'Upload house footage or prepare a live RTSP edge camera stream for duplicate-reduced bird counting.'
                  : 'Upload collection footage, configure the collection zone and counting line, and reconcile to Egg Ledger.'
              }
            />
            <form className="page-form" onSubmit={(e) => void handleAnalyze(e)}>
              <Field label="Video source mode" required>
                <Dropdown
                  value={sourceType === 'recorded_upload' ? 'Recorded video upload' : 'Live camera prep (Edge / RTSP)'}
                  selectedOptions={[sourceType]}
                  onOptionSelect={(_, d) => {
                    if (d.optionValue === 'recorded_upload' || d.optionValue === 'live_camera_prep') {
                      setSourceType(d.optionValue);
                    }
                  }}
                >
                  <Option value="recorded_upload" text="Recorded video upload">Recorded video upload</Option>
                  <Option value="live_camera_prep" text="Live camera prep (Edge / RTSP)">Live camera prep (Edge / RTSP)</Option>
                </Dropdown>
              </Field>

              <Field label="Poultry house" required>
                <Dropdown
                  value={farmCtx.farmHouses.find((h) => h.id === selectedHouseId)?.name ?? farmCtx.farmHouses[0]?.name ?? selectedHouseId}
                  selectedOptions={[selectedHouseId]}
                  onOptionSelect={(_, d) => setSelectedHouseId(d.optionValue ?? 'house-1')}
                >
                  {farmCtx.farmHouses.map((h) => (
                    <Option key={h.id} value={h.id} text={`${h.name} (${h.type})`}>
                      {h.name} ({h.type})
                    </Option>
                  ))}
                </Dropdown>
              </Field>

              {mode === 'flock_vision' ? (
                <Field label="Target flock (for optional count update after review)">
                  <Dropdown
                    value={selectedFlockId || 'Unassigned'}
                    selectedOptions={selectedFlockId ? [selectedFlockId] : []}
                    onOptionSelect={(_, d) => setSelectedFlockId(d.optionValue ?? '')}
                  >
                    {state.flocks.map((f) => (
                      <Option key={f.id} value={f.id} text={`${f.id} · ${f.breed} (${f.house})`}>
                        {f.id} · {f.breed} ({f.house})
                      </Option>
                    ))}
                  </Dropdown>
                </Field>
              ) : (
                <Field label="Egg grade (for Egg Ledger posting)">
                  <Dropdown
                    value={eggGrade}
                    selectedOptions={[eggGrade]}
                    onOptionSelect={(_, d) => {
                      if (d.optionValue === 'Large' || d.optionValue === 'Medium' || d.optionValue === 'Mixed') {
                        setEggGrade(d.optionValue);
                      }
                    }}
                  >
                    <Option value="Large" text="Large">Large</Option>
                    <Option value="Medium" text="Medium">Medium</Option>
                    <Option value="Mixed" text="Mixed">Mixed</Option>
                  </Dropdown>
                </Field>
              )}

              {sourceType === 'recorded_upload' ? (
                <Field label="Upload photo or video (JPG / PNG / MP4 / WebM)" required>
                  <div style={{ display: 'grid', gap: 8 }}>
                    <input
                      type="file"
                      accept="video/*,image/*"
                      aria-label="Upload video or photo file"
                      onChange={(e) => handleFileSelected(e.target.files?.[0] ?? null)}
                    />
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                      <Button size="small" appearance="secondary" icon={<CameraRegular />} onClick={() => void (webcamActive ? stopWebcam() : startWebcam())}>
                        {webcamActive ? 'Stop Webcam' : 'Live Webcam Capture'}
                      </Button>
                      {webcamActive ? (
                        <Button size="small" appearance="primary" onClick={captureWebcamSnapshot}>
                          Capture Frame
                        </Button>
                      ) : null}
                      {mode === 'flock_vision' ? (
                        <Button size="small" appearance="subtle" onClick={() => void loadSampleCoopPhoto()}>
                          Try with Coop Photo
                        </Button>
                      ) : null}
                    </div>
                  </div>
                </Field>
              ) : (
                <Field label="Camera stream endpoint / identifier" hint="Hardware RTSP/edge camera stream required for live capture.">
                  <Input value={cameraStreamLabel} onChange={(_, d) => setCameraStreamLabel(d.value)} />
                </Field>
              )}

              {mode === 'egg_vision' ? (
                <Card className="content-card" style={{ padding: 12 }}>
                  <Title3>Collection Zone &amp; Counting Line</Title3>
                  <Caption1>Adjust normalized zone bounds and counting line position shown on the preview overlay.</Caption1>
                  <Field label={`Counting line height (${Math.round(zone.countingLineY * 100)}%)`}>
                    <input
                      type="range"
                      min={0.2}
                      max={0.85}
                      step={0.02}
                      value={zone.countingLineY}
                      onChange={(e) => setZone((z) => ({ ...z, countingLineY: Number(e.target.value) }))}
                    />
                  </Field>
                  <Field label={`Zone width (${Math.round(zone.width * 100)}%)`}>
                    <input
                      type="range"
                      min={0.3}
                      max={0.96}
                      step={0.02}
                      value={zone.width}
                      onChange={(e) => {
                        const width = Number(e.target.value);
                        setZone((z) => ({ ...z, width, x: Math.max(0.02, (1 - width) / 2) }));
                      }}
                    />
                  </Field>
                </Card>
              ) : null}

              <Button type="submit" appearance="primary" disabled={submitting} icon={<CameraRegular />}>
                {submitting ? 'Submitting to CV Service…' : mode === 'flock_vision' ? 'Run Flock Vision Analysis' : 'Run Egg Vision Analysis'}
              </Button>
            </form>
          </Card>

          {/* Right column: Video Preview + Bounding Box / Tracking Overlay */}
          <Card className="ledger-panel">
            <div className="panel-color-bar panel-color-bar--blue">
              <span>AI Frame Preview &amp; Bounding Box Inspector</span>
              <Badge appearance="filled" color="informative">Live Canvas</Badge>
            </div>
            <CardHeader
              header={<SectionHeading title="Video Preview & Detection Overlay" icon={<ShieldCheckmarkRegular />} />}
              description="Displays uploaded video frames, Egg Vision collection zone, and temporary session bounding boxes when a trained model is installed."
            />
            <div
              style={{
                position: 'relative',
                width: '100%',
                minHeight: 240,
                borderRadius: 10,
                overflow: 'hidden',
                background: '#111914',
                border: '1px solid var(--line)',
              }}
            >
              {webcamActive ? (
                <video
                  ref={webcamVideoRef}
                  autoPlay
                  playsInline
                  muted
                  style={{ width: '100%', display: 'block', maxHeight: 340, objectFit: 'cover' }}
                />
              ) : videoPreviewUrl ? (
                videoFile?.type.startsWith('image/') ? (
                  <img
                    src={videoPreviewUrl}
                    alt="Selected coop preview for vision detection"
                    style={{ width: '100%', display: 'block', maxHeight: 340, objectFit: 'contain' }}
                  />
                ) : (
                  <video
                    src={videoPreviewUrl}
                    controls
                    style={{ width: '100%', display: 'block', maxHeight: 340 }}
                  />
                )
              ) : (
                <div style={{ padding: 36, color: '#cbd5cd', textAlign: 'center' }}>
                  <VideoClipRegular style={{ fontSize: 32 }} />
                  <Body1 style={{ color: '#e2ebe4', marginTop: 8 }}>
                    {sourceType === 'live_camera_prep'
                      ? 'Live camera integration prepared — awaiting physical RTSP / edge camera feed.'
                      : 'Upload a poultry photo/video or start webcam capture to run browser AI detection.'}
                  </Body1>
                </div>
              )}
              <canvas
                ref={canvasRef}
                width={640}
                height={360}
                style={{
                  position: 'absolute',
                  inset: 0,
                  width: '100%',
                  height: '100%',
                  pointerEvents: 'none',
                }}
              />
            </div>

            {inspectedSession ? (
              <Card className="content-card" style={{ marginTop: 12, padding: 12 }}>
                <div className="row-title">
                  <strong>Latest Session: {inspectedSession.id}</strong>
                  <Badge appearance="tint" color={inspectedSession.processingStatus === 'reviewed' ? 'success' : 'warning'}>
                    {inspectedSession.processingStatus.replace('_', ' ')}
                  </Badge>
                </div>
                <Caption1>{inspectedSession.statusMessage}</Caption1>
                <div className="hero-actions" style={{ marginTop: 8 }}>
                  <Badge appearance="outline">Model: {inspectedSession.modelVersion}</Badge>
                  <Badge appearance="outline">
                    Original CV count: {inspectedSession.originalDetectedCount ?? 'Awaiting model'}
                  </Badge>
                  <Badge appearance="outline">
                    Reviewed count: {inspectedSession.reviewedCount ?? 'Pending review'}
                  </Badge>
                  {inspectedSession.mode === 'egg_vision' && inspectedSession.uncertainDetections > 0 ? (
                    <Badge appearance="tint" color="warning">
                      {inspectedSession.uncertainDetections} uncertain detection(s) — verify manually
                    </Badge>
                  ) : null}
                </div>
                <Caption1 style={{ marginTop: 6 }}>
                  Tracking IDs (e.g. T1, T2) are strictly temporary within a single session and are never treated as permanent bird identities across sessions.
                </Caption1>
              </Card>
            ) : null}
          </Card>
        </div>
      </Card>

      {/* Session History Table */}
      <Card className="content-card">
        <CardHeader
          header={<SectionHeading title={`${mode === 'flock_vision' ? 'Flock Vision' : 'Egg Vision'} Session History`} icon={<HistoryRegular />} />}
          description="Every session records farm, house, timestamp, video source, model version, original count, reviewed count, reviewer, and status."
        />
        {modeSessions.length === 0 ? (
          <Body1>No {mode === 'flock_vision' ? 'Flock Vision' : 'Egg Vision'} sessions recorded yet. Upload a video or prepare a camera session above.</Body1>
        ) : (
          <div className="table-scroll">
            <Table aria-label="Vision session history">
              <TableHeader>
                <TableRow>
                  <TableHeaderCell>Farm &amp; House</TableHeaderCell>
                  <TableHeaderCell>Date &amp; Source</TableHeaderCell>
                  <TableHeaderCell>Model Version</TableHeaderCell>
                  <TableHeaderCell>Original CV Count</TableHeaderCell>
                  <TableHeaderCell>Reviewed Count</TableHeaderCell>
                  <TableHeaderCell>Reviewer</TableHeaderCell>
                  <TableHeaderCell>Status</TableHeaderCell>
                  <TableHeaderCell>Actions</TableHeaderCell>
                </TableRow>
              </TableHeader>
              <TableBody>
                {modeSessions.map((session) => (
                  <TableRow key={session.id}>
                    <TableCell>
                      <strong>{session.farmName}</strong>
                      <br />
                      <Caption1>{session.houseName}{session.flockId ? ` · ${session.flockId}` : ''}</Caption1>
                    </TableCell>
                    <TableCell>
                      {session.videoSource}
                      <br />
                      <Caption1>{session.createdAt.slice(0, 19).replace('T', ' ')}</Caption1>
                    </TableCell>
                    <TableCell>
                      <Badge appearance="outline">{session.modelVersion}</Badge>
                    </TableCell>
                    <TableCell>
                      {session.originalDetectedCount !== null ? session.originalDetectedCount : <Caption1>Awaiting model</Caption1>}
                    </TableCell>
                    <TableCell>
                      <strong>{session.reviewedCount !== null ? session.reviewedCount : '—'}</strong>
                    </TableCell>
                    <TableCell>{session.reviewer ?? '—'}</TableCell>
                    <TableCell>
                      <Badge
                        appearance="tint"
                        color={session.processingStatus === 'reviewed' ? 'success' : session.processingStatus === 'failed' ? 'danger' : 'warning'}
                      >
                        {session.processingStatus.replace('_', ' ')}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <div className="row-actions">
                        {canApprove ? (
                          <Button size="small" appearance="secondary" icon={<CheckmarkRegular />} onClick={() => openReview(session)}>
                            {session.reviewedCount !== null ? 'Edit review' : 'Review'}
                          </Button>
                        ) : null}
                        {session.mode === 'egg_vision' && canCreateEgg ? (
                          session.postedToEggLedger ? (
                            <Badge appearance="tint" color="success">
                              Posted ({session.postedEggBatchId})
                            </Badge>
                          ) : (
                            <Button
                              size="small"
                              appearance="primary"
                              disabled={session.reviewedCount === null}
                              onClick={() => postToEggLedger(session)}
                            >
                              Post to Egg Ledger
                            </Button>
                          )
                        ) : null}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </Card>

      {/* Human Review & Count Correction Dialog */}
      <AppDialog
        open={reviewTarget !== null}
        title={`Human Review · ${reviewTarget?.id ?? ''}`}
        description="Verify or correct the count. Both the original CV detection count and your confirmed count are preserved in the session record."
        onClose={() => { setReviewTarget(null); setReviewError(''); }}
        actions={null}
      >
        {reviewTarget ? (
          <form className="dialog-form" onSubmit={(e) => void saveReview(e)}>
            <Caption1>
              House: <strong>{reviewTarget.houseName}</strong> · Original CV count:{' '}
              <strong>{reviewTarget.originalDetectedCount ?? 'Awaiting trained model'}</strong>
            </Caption1>
            <Field label="Confirmed physical count" required>
              <Input
                type="number"
                min={0}
                step={1}
                value={reviewedCountInput}
                onChange={(_, d) => setReviewedCountInput(d.value)}
                placeholder="Enter verified count"
              />
            </Field>
            {reviewTarget.mode === 'flock_vision' && reviewTarget.flockId ? (
              <Checkbox
                checked={applyToFlock}
                onChange={(_, d) => setApplyToFlock(d.checked === true)}
                label={`Update ${reviewTarget.flockId} bird count in Flock Inventory`}
              />
            ) : null}
            {reviewError ? <FormError>{reviewError}</FormError> : null}
            <div className="dialog-actions">
              <Button appearance="secondary" type="button" onClick={() => setReviewTarget(null)}>Cancel</Button>
              <Button appearance="primary" type="submit">Save Reviewed Count</Button>
            </div>
          </form>
        ) : null}
      </AppDialog>
    </div>
  );
}
