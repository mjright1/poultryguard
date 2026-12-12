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
import { useNavigate, useSearchParams } from 'react-router-dom';
import { detectLiveCanvasFrame } from '../api/browserVision';
import {
  CV_API_BASE,
  fetchCVHealth,
  postSessionReviewToCVService,
  submitVisionSession,
  type CVServiceHealth,
} from '../api/cvClient';
import { SessionObjectTracker } from '../api/sessionTracker';
import type { EggBatch, EggCollectionZone, VisionBoundingBox, VisionMode, VisionSession } from '../api/types';
import { getHuaweiServiceStatuses } from '../cloud/huaweiAdapters';
import { AppDialog } from '../components/AppDialog';
import { FormError, PageTitle, SectionHeading, ValueChainStrip } from '../components/PagePrimitives';
import { useAuth } from '../state/AuthProvider';
import { useFarm } from '../state/FarmProvider';
import { resolveActiveFarmContext } from '../utils/farmContext';
import { currentTimeLabel, makeAudit, makeRecordId, newEggBatchId } from '../utils/records';

const DEFAULT_ZONE: EggCollectionZone = {
  x: 0.14,
  y: 0.14,
  width: 0.72,
  height: 0.72,
  countingLineY: 0.54,
};

export function VisionCentrePage() {
  const navigate = useNavigate();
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

  const [selectedHouseId, setSelectedHouseId] = useState(farmCtx.farmHouses[0]?.id ?? state.extension.houses[0]?.id ?? 'house-1');
  const [selectedFlockId, setSelectedFlockId] = useState(farmCtx.farmFlocks[0]?.id ?? state.flocks[0]?.id ?? '');
  const [sourceType, setSourceType] = useState<'recorded_upload' | 'live_camera_prep'>('recorded_upload');
  const [cameraStreamLabel, setCameraStreamLabel] = useState(
    () => state.extension.sensors[0]?.name ?? 'House 1 Edge RTSP Camera',
  );
  const [eggGrade, setEggGrade] = useState<EggBatch['grade']>('Large');
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [videoPreviewUrl, setVideoPreviewUrl] = useState<string | null>(null);

  // Live camera streaming & live session tracker state
  const [webcamActive, setWebcamActive] = useState(false);
  const [liveScanning, setLiveScanning] = useState(false);
  const [liveBoxes, setLiveBoxes] = useState<VisionBoundingBox[]>([]);
  const [liveCount, setLiveCount] = useState(0);
  const [liveTrackingCount, setLiveTrackingCount] = useState(0);
  const [liveDuplicatesPrevented, setLiveDuplicatesPrevented] = useState(0);
  const [liveLatencyMs, setLiveLatencyMs] = useState<number | null>(null);
  const [liveModelTag, setLiveModelTag] = useState<string>('awaiting-feed');
  const liveTrackerRef = useRef<SessionObjectTracker | null>(null);

  const [zone, setZone] = useState<EggCollectionZone>(DEFAULT_ZONE);
  const [zoneControlsOpen, setZoneControlsOpen] = useState(false);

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
  const fileInputRef = useRef<HTMLInputElement | null>(null);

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
    setLiveScanning(false);
    webcamStreamRef.current?.getTracks().forEach((track) => track.stop());
    webcamStreamRef.current = null;
    setWebcamActive(false);
  };

  const resetLiveCounters = () => {
    liveTrackerRef.current = new SessionObjectTracker(mode);
    setLiveBoxes([]);
    setLiveCount(0);
    setLiveTrackingCount(0);
    setLiveDuplicatesPrevented(0);
    setLiveLatencyMs(null);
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
      liveTrackerRef.current = new SessionObjectTracker(mode);
      setWebcamActive(true);
      setLiveScanning(true);
      setTimeout(() => {
        if (webcamVideoRef.current) {
          webcamVideoRef.current.srcObject = stream;
        }
      }, 60);
    } catch {
      setError('Could not access device camera. Allow camera permissions or upload a photo/video file.');
    }
  };

  // Continuous live camera frame analysis with genuine IoU deduplication while camera + liveScanning are active
  useEffect(() => {
    if (!webcamActive || !liveScanning) return;
    if (!liveTrackerRef.current) liveTrackerRef.current = new SessionObjectTracker(mode);

    let cancelled = false;
    const timer = window.setInterval(() => {
      const vid = webcamVideoRef.current;
      if (!vid || vid.readyState < 2 || cancelled) return;

      const offscreen = document.createElement('canvas');
      offscreen.width = Math.min(640, vid.videoWidth || 640);
      offscreen.height = Math.min(360, vid.videoHeight || 360);
      const octx = offscreen.getContext('2d');
      if (!octx) return;
      octx.drawImage(vid, 0, 0, offscreen.width, offscreen.height);

      void detectLiveCanvasFrame({
        mode,
        canvas: offscreen,
        zone,
        tracker: liveTrackerRef.current!,
      }).then((res) => {
        if (cancelled) return;
        setLiveBoxes(res.boxes);
        setLiveLatencyMs(res.latencyMs);
        setLiveModelTag(res.modelVersion);
        if (liveTrackerRef.current) {
          setLiveCount(liveTrackerRef.current.uniqueCounted);
          setLiveTrackingCount(liveTrackerRef.current.totalTracksCreated);
          setLiveDuplicatesPrevented(liveTrackerRef.current.duplicatesPrevented);
        }
      });
    }, 900);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [webcamActive, liveScanning, mode, zone]);

  const saveLiveCameraSession = () => {
    const tracker = liveTrackerRef.current;
    const house = farmCtx.farmHouses.find((h) => h.id === selectedHouseId) ?? farmCtx.farmHouses[0];
    const detected = tracker ? tracker.uniqueCounted : liveCount;
    const session: VisionSession = {
      id: makeRecordId('cv-live'),
      mode,
      farmId: farmCtx.activeFarmId,
      farmName: farmCtx.activeFarmName,
      houseId: house?.id ?? selectedHouseId,
      houseName: house?.name ?? 'House 1',
      flockId: mode === 'flock_vision' ? selectedFlockId : undefined,
      createdAt: new Date().toISOString(),
      videoSource: `Live device camera (${cameraStreamLabel})`,
      sourceType: 'live_camera_prep',
      modelVersion: liveModelTag,
      modelAvailable: liveModelTag !== 'awaiting-feed' && liveModelTag !== 'awaiting-model',
      originalDetectedCount: detected,
      reviewedCount: null,
      uncertainDetections: liveBoxes.filter((b) => b.uncertain).length,
      reviewer: null,
      reviewedAt: null,
      processingStatus: 'awaiting_review',
      statusMessage: `Live camera session captured ${detected} unique detection(s) with ${liveDuplicatesPrevented} duplicate re-detections prevented. Review required.`,
      averageConfidence: liveBoxes.length
        ? Math.round((liveBoxes.reduce((s, b) => s + b.confidence, 0) / liveBoxes.length) * 1000) / 1000
        : null,
      collectionZone: mode === 'egg_vision' ? zone : undefined,
      sampleFrames: liveBoxes.length ? [{ frameIndex: 0, timestampSec: 0, boxes: liveBoxes }] : [],
      uniqueTrackedIdsCount: liveTrackingCount,
      duplicatePreventedCount: liveDuplicatesPrevented,
      processingMs: liveLatencyMs ?? undefined,
      postedToEggLedger: false,
      postedEggBatchId: null,
      eggGrade: mode === 'egg_vision' ? eggGrade : undefined,
    };
    dispatch({
      type: 'add-vision-session',
      session,
      audit: makeAudit(
        `${mode === 'flock_vision' ? 'Flock Vision' : 'Egg Vision'} live session logged`,
        `${session.id} · ${session.houseName} · ${detected} unique count`,
      ),
    });
    setActiveSessionId(session.id);
    stopWebcam();
    setFeedback(`Saved live camera session ${session.id} (${detected} unique detections). Ready for human review.`);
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

  const activeBoxes: VisionBoundingBox[] = useMemo(() => {
    if (webcamActive) return liveBoxes;
    const frames = inspectedSession?.sampleFrames ?? [];
    return frames[activeFrameIdx]?.boxes ?? [];
  }, [webcamActive, liveBoxes, inspectedSession, activeFrameIdx]);

  // Draw VOID-inspired ROI Zone, Counting Line, and Green/Amber Tracked Bounding Boxes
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

      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 2;
      ctx.strokeRect(zx, zy, zw, zh);

      ctx.fillStyle = 'rgba(22, 163, 74, 0.08)';
      ctx.fillRect(zx, zy, zw, zh);

      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 2.5;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.moveTo(zx, lineY);
      ctx.lineTo(zx + zw, lineY);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = '#fbbf24';
      ctx.font = '700 11px "Segoe UI", sans-serif';
      ctx.fillText('COUNTING ZONE (ROI) & LINE', zx + 8, Math.max(15, zy + 16));
    }

    for (const box of activeBoxes) {
      const bx = box.x * width;
      const by = box.y * height;
      const bw = box.width * width;
      const bh = box.height * height;
      const boxColor = box.uncertain ? '#f59e0b' : box.crossedLine || mode === 'flock_vision' ? '#22c55e' : '#fbbf24';
      ctx.strokeStyle = boxColor;
      ctx.lineWidth = 2;
      ctx.strokeRect(bx, by, bw, bh);

      const label = `${box.trackId} ${Math.round(box.confidence * 100)}%`;
      ctx.fillStyle = box.uncertain || (!box.crossedLine && mode === 'egg_vision') ? '#f59e0b' : '#22c55e';
      ctx.fillRect(bx, Math.max(0, by - 18), Math.min(width - bx, label.length * 7 + 12), 18);
      ctx.fillStyle = '#09110c';
      ctx.font = '800 11px "Segoe UI", sans-serif';
      ctx.fillText(label, bx + 5, Math.max(12, by - 5));
    }
  }, [mode, zone, activeBoxes]);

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
      setError('Upload a recorded video or coop photo before running analysis.');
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
  const displayCount = webcamActive
    ? liveCount
    : (inspectedSession?.reviewedCount ?? inspectedSession?.originalDetectedCount ?? 0);
  const displayInFrame = activeBoxes.length;
  const displayTracking = webcamActive
    ? liveTrackingCount
    : (inspectedSession?.uniqueTrackedIdsCount ?? activeBoxes.length);
  const displayDeduped = webcamActive
    ? liveDuplicatesPrevented
    : (inspectedSession?.duplicatePreventedCount ?? 0);
  const displayConfidence = inspectedSession?.averageConfidence
    ? `${Math.round(inspectedSession.averageConfidence * 100)}%`
    : activeBoxes.length
      ? `${Math.round((activeBoxes.reduce((s, b) => s + b.confidence, 0) / activeBoxes.length) * 100)}%`
      : '—';
  const displayLatency = webcamActive
    ? (liveLatencyMs !== null ? `${liveLatencyMs}ms` : 'Live')
    : (inspectedSession?.processingMs !== undefined ? `${inspectedSession.processingMs}ms` : 'Ready');
  const sampledFrames = inspectedSession?.sampleFrames ?? [];

  return (
    <div className="page-stack">
      <PageTitle
        eyebrow="COMPUTER VISION CENTRE · FLOCK VISION & EGG VISION"
        title="Computer Vision Centre"
        description="Two dedicated AI computer vision workspaces connected directly to your active farm, poultry houses, flocks, and Egg Ledger."
        action={
          <div className="row-actions">
            <Button appearance="outline" onClick={() => navigate('/farms')}>
              Farm: {farmCtx.activeFarmName}
            </Button>
            <Button appearance="secondary" icon={<ArrowClockwiseRegular />} disabled={checkingHealth} onClick={() => void refreshHealth()}>
              {checkingHealth ? 'Checking CV service…' : 'Check CV Service'}
            </Button>
          </div>
        }
      />

      {/* Separate Flock Vision vs Egg Vision Workspace Studio Topbar */}
      <div className="cv-studio-topbar" aria-label="Workspace and service telemetry bar">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <strong style={{ fontSize: 15, letterSpacing: '0.02em' }}>
            {mode === 'flock_vision' ? 'FLOCK VISION' : 'EGG VISION'} / AI VISION
          </strong>
          <TabList
            selectedValue={mode}
            onTabSelect={(_, data) => {
              if (data.value === 'flock_vision' || data.value === 'egg_vision') {
                setMode(data.value);
                setSearchParams({ tab: data.value === 'egg_vision' ? 'egg' : 'flock' });
                setActiveFrameIdx(0);
                resetLiveCounters();
              }
            }}
            className="cv-workspace-pills"
          >
            <Tab
              value="flock_vision"
              icon={<PeopleRegular />}
              className={mode === 'flock_vision' ? 'cv-workspace-pill cv-workspace-pill--flock-active' : 'cv-workspace-pill'}
            >
              Flock Vision (Birds)
            </Tab>
            <Tab
              value="egg_vision"
              icon={<FoodEggRegular />}
              className={mode === 'egg_vision' ? 'cv-workspace-pill cv-workspace-pill--egg-active' : 'cv-workspace-pill'}
            >
              Egg Vision (Collection &amp; Ledger)
            </Tab>
          </TabList>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <span className="cv-hud-pill">
            {health?.reachable ? 'FastAPI Active' : 'Browser COCO-SSD + Tracker'}
          </span>
          <span className="cv-hud-pill">
            Latency: {displayLatency}
          </span>
          <span className="cv-hud-pill">
            Tracking {displayTracking} {mode === 'flock_vision' ? 'birds' : 'eggs'}
          </span>
        </div>
      </div>

      {/* Honest Service & Model Installation Status */}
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
            ? (health?.error ?? 'Start FastAPI CV (`services/cv-service`) or analyze locally with Browser TensorFlow.js COCO-SSD / ROI Contour + IoU deduplication.')
            : currentModel?.status_message}
          {' '}Huawei ModelArts status: {getHuaweiServiceStatuses().find((s) => s.id === 'modelarts')?.modeLabel}. No synthetic detections are fabricated when media or weights are absent.
        </MessageBarBody>
      </MessageBar>

      {error ? <FormError>{error}</FormError> : null}
      {feedback ? <div className="inline-success" role="status">{feedback}</div> : null}

      {/* Main VOID-Inspired Studio Stage + Real-Time Analytics Right Rail */}
      <div className="cv-studio-grid">
        {/* LEFT STAGE: Video / Live Camera Viewport + Bounding Boxes + Toolbar */}
        <section className="cv-stage-card" aria-label="AI Video Preview and Bounding Box Stage">
          <div className="cv-stage-hud">
            <span className="cv-hud-pill">
              {webcamActive ? 'Live Camera Stream' : videoFile ? `Media: ${videoFile.name}` : 'Ready for Video or Camera'}
            </span>
            <span className="cv-hud-pill">
              Farm: {farmCtx.activeFarmName} · {farmCtx.farmHouses.find((h) => h.id === selectedHouseId)?.name ?? 'House 1'}
            </span>
          </div>

          <div className="cv-video-viewport">
            {webcamActive ? (
              <video
                ref={webcamVideoRef}
                autoPlay
                playsInline
                muted
                style={{ width: '100%', display: 'block', maxHeight: 410, objectFit: 'cover' }}
              />
            ) : videoPreviewUrl ? (
              videoFile?.type.startsWith('image/') ? (
                <img
                  src={videoPreviewUrl}
                  alt="Selected coop preview for vision detection"
                  style={{ width: '100%', display: 'block', maxHeight: 410, objectFit: 'contain' }}
                />
              ) : (
                <video
                  src={videoPreviewUrl}
                  controls
                  style={{ width: '100%', display: 'block', maxHeight: 410 }}
                />
              )
            ) : (
              <div style={{ padding: 36, color: '#cbd5cd', textAlign: 'center' }}>
                <VideoClipRegular style={{ fontSize: 36, color: mode === 'egg_vision' ? '#fbbf24' : '#22c55e' }} />
                <Body1 style={{ color: '#e2ebe4', marginTop: 8, display: 'block' }}>
                  {sourceType === 'live_camera_prep'
                    ? 'Edge / RTSP farm camera configured — awaiting stream endpoint or start local device camera.'
                    : mode === 'flock_vision'
                      ? 'Upload a poultry house video/photo or Start Camera to run real bird detection & IoU tracking.'
                      : 'Upload an egg-collection video/photo, set the Counting Zone (ROI), or Start Camera for conveyor counting.'}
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

          {/* Frame Scrubber when multi-frame video was analyzed */}
          {!webcamActive && sampledFrames.length > 1 ? (
            <div className="cv-stage-hud">
              <span style={{ fontSize: 12, color: '#cbd5e1' }}>
                Frame {activeFrameIdx + 1} / {sampledFrames.length} ({sampledFrames[activeFrameIdx]?.timestampSec ?? 0}s) · {activeBoxes.length} box(es)
              </span>
              <div style={{ display: 'flex', gap: 6 }}>
                {sampledFrames.map((f, idx) => (
                  <Button
                    key={f.frameIndex}
                    size="small"
                    appearance={activeFrameIdx === idx ? 'primary' : 'secondary'}
                    onClick={() => setActiveFrameIdx(idx)}
                  >
                    F{idx + 1}
                  </Button>
                ))}
              </div>
            </div>
          ) : null}

          {/* Bottom Stage Action Bar matching screenshot */}
          <div className="cv-stage-toolbar">
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              <Button
                size="small"
                appearance={webcamActive ? 'primary' : 'secondary'}
                icon={<CameraRegular />}
                onClick={() => void (webcamActive ? stopWebcam() : startWebcam())}
              >
                {webcamActive ? 'Stop Camera' : 'Start Camera'}
              </Button>
              <Button
                size="small"
                appearance="primary"
                style={mode === 'egg_vision' ? { background: '#f59e0b', color: '#111827', borderColor: '#f59e0b' } : undefined}
                onClick={() => fileInputRef.current?.click()}
              >
                Upload Video
              </Button>
              {mode === 'egg_vision' ? (
                <Button size="small" appearance="secondary" onClick={() => setZoneControlsOpen((o) => !o)}>
                  {zoneControlsOpen ? 'Hide ROI Zone' : 'Redraw ROI'}
                </Button>
              ) : (
                <Button size="small" appearance="secondary" onClick={() => void loadSampleCoopPhoto()}>
                  Try Coop Photo
                </Button>
              )}
              <Button size="small" appearance="secondary" onClick={resetLiveCounters}>
                Reset Count
              </Button>
              {webcamActive ? (
                <>
                  <Button size="small" appearance="primary" onClick={saveLiveCameraSession}>
                    Save Live Session ({liveCount})
                  </Button>
                  <Button size="small" appearance="secondary" onClick={captureWebcamSnapshot}>
                    Snapshot
                  </Button>
                </>
              ) : null}
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept="video/*,image/*"
              aria-label="Upload video or photo file"
              onChange={(e) => handleFileSelected(e.target.files?.[0] ?? null)}
              style={{ maxWidth: 220, color: '#cbd5e1', fontSize: 12 }}
            />
          </div>

          {zoneControlsOpen && mode === 'egg_vision' ? (
            <div className="cv-rail-card" style={{ marginTop: 4 }}>
              <span style={{ fontSize: 11.5, fontWeight: 700, color: '#fbbf24' }}>
                LIVE ROI ZONE &amp; COUNTING LINE CALIBRATION
              </span>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 10 }}>
                <label style={{ fontSize: 12, color: '#e2e8f0' }}>
                  Counting line ({Math.round(zone.countingLineY * 100)}%)
                  <input
                    type="range"
                    min={0.2}
                    max={0.85}
                    step={0.02}
                    value={zone.countingLineY}
                    onChange={(e) => setZone((z) => ({ ...z, countingLineY: Number(e.target.value) }))}
                    style={{ width: '100%' }}
                  />
                </label>
                <label style={{ fontSize: 12, color: '#e2e8f0' }}>
                  Zone width ({Math.round(zone.width * 100)}%)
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
                    style={{ width: '100%' }}
                  />
                </label>
              </div>
            </div>
          ) : null}
        </section>

        {/* RIGHT RAIL: REAL-TIME ANALYTICS PANEL */}
        <aside className="cv-analytics-rail" aria-label="Real-Time Vision Analytics">
          <div>
            <span style={{ fontSize: 10.5, fontWeight: 700, letterSpacing: '0.08em', color: '#94a3b8' }}>
              REAL-TIME ANALYTICS
            </span>
            <h2 style={{ margin: '2px 0 0', fontSize: 16, fontWeight: 800, color: '#f8fafc' }}>
              {mode === 'flock_vision' ? 'Flock Counting System' : 'Egg Counting System'}
            </h2>
          </div>

          <div className="cv-rail-card">
            <span style={{ fontSize: 11, color: '#94a3b8', fontWeight: 700 }}>SERVICE MONITORING</span>
            <strong style={{ fontSize: 13, color: health?.reachable || webcamActive ? '#4ade80' : '#fbbf24' }}>
              {health?.reachable
                ? `FastAPI Ready (${displayLatency})`
                : webcamActive
                  ? `Camera Streaming (${displayLatency})`
                  : `Browser Inference Ready (${displayLatency})`}
            </strong>
            <span style={{ fontSize: 11.5, color: '#cbd5e1' }}>
              Model: {webcamActive ? liveModelTag : inspectedSession?.modelVersion ?? 'browser-tfjs / awaits upload'}
            </span>
          </div>

          {/* Highlight Hero Counter Card (Amber Gold for Egg Vision, Emerald Green for Flock Vision) */}
          <div className={mode === 'egg_vision' ? 'cv-hero-counter cv-hero-counter--egg' : 'cv-hero-counter cv-hero-counter--flock'}>
            <span style={{ fontSize: 22 }}>
              {mode === 'egg_vision' ? <FoodEggRegular /> : <PeopleRegular />}
            </span>
            <strong className="cv-hero-count-num">{displayCount}</strong>
            <span style={{ fontSize: 11.5, fontWeight: 800, letterSpacing: '0.06em' }}>
              {mode === 'egg_vision' ? 'EGGS COUNTED' : 'BIRDS COUNTED'}
            </span>
          </div>

          {/* 2x2 Telemetry Mini Cards */}
          <div className="cv-stat-2x2">
            <div className="cv-mini-stat">
              <strong>{displayInFrame}</strong>
              <span>In Frame</span>
            </div>
            <div className="cv-mini-stat">
              <strong>{displayTracking}</strong>
              <span>Tracking IDs</span>
            </div>
            <div className="cv-mini-stat">
              <strong>{displayDeduped}</strong>
              <span>Deduped</span>
            </div>
            <div className="cv-mini-stat">
              <strong>{displayConfidence}</strong>
              <span>Confidence</span>
            </div>
          </div>

          {/* ROI & Duplicate Prevention Info Card */}
          <div className="cv-rail-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: 11, fontWeight: 700, color: '#94a3b8' }}>
                {mode === 'egg_vision' ? 'COUNTING ZONE (ROI)' : 'DUPLICATE PREVENTION'}
              </span>
              <Badge appearance="filled" color="success">Active</Badge>
            </div>
            <span style={{ fontSize: 12, color: '#cbd5e1' }}>
              {mode === 'egg_vision'
                ? `Zone ${Math.round(zone.width * 100)}% width · Counting line ${Math.round(zone.countingLineY * 100)}%. Same egg track IDs cannot double-count.`
                : 'Session IoU + centroid tracker matches moving birds (#1..#n) across frames without persistent biometric claims.'}
            </span>
          </div>

          {/* Quick Review & Egg Ledger Reconciliation Actions */}
          {inspectedSession ? (
            <div className="cv-rail-card">
              <span style={{ fontSize: 11, fontWeight: 700, color: '#94a3b8' }}>
                LATEST SESSION ({inspectedSession.id})
              </span>
              <span style={{ fontSize: 12, color: '#e2e8f0' }}>
                Original CV: <strong>{inspectedSession.originalDetectedCount ?? 'Awaiting model'}</strong> ·
                Reviewed: <strong>{inspectedSession.reviewedCount ?? 'Pending'}</strong>
              </span>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 4 }}>
                {canApprove ? (
                  <Button size="small" appearance="primary" onClick={() => openReview(inspectedSession)}>
                    {inspectedSession.reviewedCount !== null ? 'Edit Review' : 'Manual Review'}
                  </Button>
                ) : null}
                {mode === 'egg_vision' && canCreateEgg && !inspectedSession.postedToEggLedger ? (
                  <Button
                    size="small"
                    appearance="secondary"
                    disabled={inspectedSession.reviewedCount === null}
                    onClick={() => postToEggLedger(inspectedSession)}
                  >
                    Post to Egg Ledger
                  </Button>
                ) : null}
              </div>
            </div>
          ) : null}
        </aside>
      </div>

      {/* Farm Integration, Source Setup & Egg ROI Configuration Card */}
      <Card className="cv-config-strip">
        <CardHeader
          header={
            <SectionHeading
              title={mode === 'flock_vision' ? 'Flock Vision Session & Farm Link' : 'Egg Vision Zone Calibration & Farm Link'}
              icon={<ShieldCheckmarkRegular />}
            />
          }
          description="Connect detection sessions to the exact farm, poultry house, target flock or egg grade, or configure an edge camera source."
        />

        <form className="page-form" onSubmit={(e) => void handleAnalyze(e)}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 12 }}>
            <Field label="Video Source Mode" required>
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

            <Field label="Poultry House" required>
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
              <Field label="Target Flock (optional count update after review)">
                <Dropdown
                  value={selectedFlockId || 'Unassigned'}
                  selectedOptions={selectedFlockId ? [selectedFlockId] : []}
                  onOptionSelect={(_, d) => setSelectedFlockId(d.optionValue ?? '')}
                >
                  {farmCtx.farmFlocks.map((f) => (
                    <Option key={f.id} value={f.id} text={`${f.id} · ${f.breed} (${f.house})`}>
                      {f.id} · {f.breed} ({f.house})
                    </Option>
                  ))}
                </Dropdown>
              </Field>
            ) : (
              <Field label="Egg Grade (for Egg Ledger posting)">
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

            {sourceType === 'live_camera_prep' ? (
              <Field label="Edge Camera Stream / Label" hint="Connected RTSP/hardware camera ID">
                <Input value={cameraStreamLabel} onChange={(_, d) => setCameraStreamLabel(d.value)} />
              </Field>
            ) : null}
          </div>

          {mode === 'egg_vision' ? (
            <Card className="content-card" style={{ padding: 12 }}>
              <Title3>Collection Zone &amp; Counting Line</Title3>
              <Caption1>Adjust normalized ROI bounds and crossing line position rendered directly on the AI Vision preview.</Caption1>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12, marginTop: 8 }}>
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
              </div>
            </Card>
          ) : null}

          <div className="row-actions">
            <Button type="submit" appearance="primary" disabled={submitting} icon={<CameraRegular />}>
              {submitting ? 'Running CV Analysis…' : mode === 'flock_vision' ? 'Run Flock Vision Analysis' : 'Run Egg Vision Analysis'}
            </Button>
            <Button appearance="outline" type="button" onClick={() => setZone(DEFAULT_ZONE)}>
              Reset ROI Defaults
            </Button>
          </div>
        </form>
      </Card>

      {/* Session History Table */}
      <Card className="content-card">
        <CardHeader
          header={<SectionHeading title={`${mode === 'flock_vision' ? 'Flock Vision' : 'Egg Vision'} Session History`} icon={<HistoryRegular />} />}
          description="Preserves original CV counts, duplicate prevention counts, human-reviewed counts, reviewer identity, and Egg Ledger linkage."
        />
        {modeSessions.length === 0 ? (
          <Body1>No {mode === 'flock_vision' ? 'Flock Vision' : 'Egg Vision'} sessions recorded yet. Upload a video or start a camera session above.</Body1>
        ) : (
          <div className="table-scroll">
            <Table aria-label="Vision session history">
              <TableHeader>
                <TableRow>
                  <TableHeaderCell>Farm &amp; House</TableHeaderCell>
                  <TableHeaderCell>Date &amp; Source</TableHeaderCell>
                  <TableHeaderCell>Model Version</TableHeaderCell>
                  <TableHeaderCell>Original CV</TableHeaderCell>
                  <TableHeaderCell>Deduped</TableHeaderCell>
                  <TableHeaderCell>Reviewed</TableHeaderCell>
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
                    <TableCell>{session.duplicatePreventedCount ?? 0}</TableCell>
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

      <ValueChainStrip />
    </div>
  );
}
