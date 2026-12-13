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
  MessageBar,
  MessageBarBody,
  MessageBarTitle,
  Option,
  Tab,
  TabList,
  Textarea,
  Title3,
} from '@fluentui/react-components';
import {
  ArrowDownloadRegular,
  BookOpenRegular,
  CameraRegular,
  ChatRegular,
  CheckmarkRegular,
  DeleteRegular,
  HeartPulseRegular,
  LeafTwoRegular,
  LocalLanguageRegular,
  LockClosedRegular,
  MicRegular,
  PlayRegular,
  SendRegular,
  ShieldCheckmarkRegular,
  Speaker2Regular,
  VideoRegular,
  WifiOffRegular,
} from '@fluentui/react-icons';
import { useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { useInRouterContext, useLocation, useNavigate } from 'react-router-dom';
import { runBrowserVisionInference } from '../api/browserVision';
import type { CountryCode, Language } from '../api/types';
import {
  COUNTRY_OPTIONS,
  LANGUAGE_METADATA,
  getLanguagesForCountry,
  isSupportedCountry,
  resolveLocalizedText,
  t,
} from '../i18n/translations';
import {
  askLocalVoice,
  type LocalVoiceFarmContext,
  type LocalVoiceMediaContext,
  type LocalVoiceQueryResult,
} from '../localvoice/assistantClient';
import { SEED_HERBAL_NETWORK } from '../herbal/herbalSeed';
import {
  EDUCATIONAL_PACKS,
  LOCALVOICE_TOPICS,
  type LocalVoiceTopic,
} from '../localvoice/knowledgeData';
import {
  loadSavedOfflinePackIds,
  removeOfflinePackId,
  saveOfflinePackId,
} from '../localvoice/offlineStore';
import { getHuaweiServiceStatuses } from '../cloud/huaweiAdapters';
import { useOptionalAuth } from '../state/AuthProvider';
import { useFarm } from '../state/FarmProvider';
import { resolveActiveFarmContext } from '../utils/farmContext';
import { resizeProfilePhoto } from '../utils/imageUpload';
import { FormError, HeroPanel, PageTitle, SectionHeading } from '../components/PagePrimitives';

type LocalVoiceTab = 'assistant' | 'offline' | 'herbal';
type InputMode = 'text' | 'voice';

const CHAT_HISTORY_STORAGE_KEY = 'flockora-localvoice-history-v1';

interface BrowserSpeechRecognition {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
}

interface PendingMediaAttachment {
  file: File;
  mediaType: 'image' | 'video';
  previewUrl: string;
}

interface ChatHistoryEntry {
  id: string;
  question: string;
  topic: LocalVoiceTopic | 'all';
  language: Language;
  timeLabel: string;
  mediaName?: string;
  mediaType?: 'image' | 'video';
  mediaCountDetected?: number | null;
  response: LocalVoiceQueryResult;
  escalatedToHerbal?: boolean;
}

const STARTER_PROMPTS: Array<{ label: string; topic: LocalVoiceTopic; question: string }> = [
  {
    label: 'Brooder care & heat',
    topic: 'brooding',
    question: 'How should I manage brooder temperature and clean water lines for day-old chicks?',
  },
  {
    label: 'Water & botanical support',
    topic: 'poultry_health',
    question: 'How is Aloe vera / Kigaji documented safely in FLOCKORA herbal records?',
  },
  {
    label: 'Egg collection & hygiene',
    topic: 'egg_production',
    question: 'What is the daily standard for collecting eggs and checking layer nutrition?',
  },
  {
    label: 'Bloody droppings (urgent)',
    topic: 'poultry_health',
    question: 'My birds have bloody droppings and ruffled feathers — what should I do?',
  },
];

function formatChatTime(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return 'Now';
  }
}

function loadStoredHistory(): ChatHistoryEntry[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(CHAT_HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as ChatHistoryEntry[];
    return Array.isArray(parsed) ? parsed.slice(-25) : [];
  } catch {
    return [];
  }
}

function persistHistory(entries: ChatHistoryEntry[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(CHAT_HISTORY_STORAGE_KEY, JSON.stringify(entries.slice(-25)));
  } catch {
    // Ignore quota errors in restricted storage modes
  }
}

export function LocalVoicePage() {
  const { state, dispatch } = useFarm();
  const auth = useOptionalAuth();
  const canViewFarmRecords = Boolean(auth && auth.can('view', 'farm_records').allowed);
  const actorName = auth?.actor?.fullName ?? 'Farmer Member';
  const farmCtx = resolveActiveFarmContext(state);

  const language: Language = state.settings.language;
  const country: CountryCode = state.settings.country ?? 'UG';
  const availableLanguages = getLanguagesForCountry(country);

  const inRouter = useInRouterContext();
  // eslint-disable-next-line react-hooks/rules-of-hooks
  const routerLocation = inRouter ? useLocation() : null;
  // eslint-disable-next-line react-hooks/rules-of-hooks
  const navigate = inRouter ? useNavigate() : null;
  const searchStr = routerLocation?.search ?? (typeof window !== 'undefined' ? window.location.search : '');

  const [activeTab, setActiveTab] = useState<LocalVoiceTab>('assistant');
  useEffect(() => {
    const tabParam = new URLSearchParams(searchStr).get('tab');
    if (tabParam === 'offline') setActiveTab('offline');
    else if (tabParam === 'herbal') setActiveTab('herbal');
    else if (tabParam === 'assistant' || tabParam === 'voice') setActiveTab('assistant');
  }, [searchStr]);

  const [topic, setTopic] = useState<LocalVoiceTopic | 'all'>('all');
  const [libraryFilterTopic, setLibraryFilterTopic] = useState<LocalVoiceTopic | 'all'>('all');
  const [inputMode, setInputMode] = useState<InputMode>('text');
  const [question, setQuestion] = useState('');
  const [asking, setAsking] = useState(false);
  const [listening, setListening] = useState(false);
  const [autoPlay, setAutoPlay] = useState(false);
  const [includeFarmContext, setIncludeFarmContext] = useState(true);
  const [pendingMedia, setPendingMedia] = useState<PendingMediaAttachment | null>(null);
  const [history, setHistory] = useState<ChatHistoryEntry[]>(() => loadStoredHistory());
  const [error, setError] = useState('');
  const [statusNotice, setStatusNotice] = useState('');
  const [savedOfflineIds, setSavedOfflineIds] = useState<string[]>([]);

  const mediaInputRef = useRef<HTMLInputElement | null>(null);
  const chatViewportRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    void loadSavedOfflinePackIds().then(setSavedOfflineIds);
  }, []);

  useEffect(() => {
    persistHistory(history);
    if (chatViewportRef.current) {
      chatViewportRef.current.scrollTop = chatViewportRef.current.scrollHeight;
    }
  }, [history]);

  const langMeta = LANGUAGE_METADATA[language];
  const speechRecognitionCtor =
    typeof window !== 'undefined'
      ? ((window as unknown as {
          SpeechRecognition?: new () => BrowserSpeechRecognition;
          webkitSpeechRecognition?: new () => BrowserSpeechRecognition;
        }).SpeechRecognition
        ?? (window as unknown as { webkitSpeechRecognition?: new () => BrowserSpeechRecognition }).webkitSpeechRecognition)
      : undefined;
  const voiceSupportedForLang = Boolean(langMeta.speechLocale && speechRecognitionCtor);
  const ttsSupportedForLang = Boolean(langMeta.speechLocale && typeof window !== 'undefined' && 'speechSynthesis' in window);

  const herbalNetworkState = state.extension.herbalNetwork ?? SEED_HERBAL_NETWORK;
  const approvedHerbs = useMemo(
    () =>
      herbalNetworkState.records.filter(
        (item) => item.reviewStatus === 'approved_for_educational_publication',
      ),
    [herbalNetworkState.records],
  );

  const authorizedFarmSummary: LocalVoiceFarmContext | null = useMemo(() => {
    if (!canViewFarmRecords || !includeFarmContext) return null;
    const recordedMortality = farmCtx.farmFlocks.reduce(
      (sum, flock) => sum + (flock.mortality ?? 0),
      0,
    );
    return {
      farmName: farmCtx.activeFarmName,
      location: farmCtx.activeFarmLocation,
      houseCount: farmCtx.farmHouses.length,
      liveBirds: farmCtx.liveBirds,
      recordedMortality,
    };
  }, [canViewFarmRecords, includeFarmContext, farmCtx]);

  const handleCountryChange = (nextCountry: CountryCode) => {
    const allowed = getLanguagesForCountry(nextCountry);
    const nextLanguage = allowed.includes(language) ? language : allowed[0]!;
    dispatch({ type: 'update-settings', settings: { country: nextCountry, language: nextLanguage } });
  };

  const handleLanguageChange = (nextLanguage: Language) => {
    dispatch({ type: 'update-settings', settings: { language: nextLanguage } });
  };

  const handleMediaSelect = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setError('');
    const isVideo = file.type.startsWith('video/');
    const isImage = file.type.startsWith('image/');
    if (!isVideo && !isImage) {
      setError('Please select a supported poultry photo (JPG/PNG) or video (MP4/WebM).');
      return;
    }
    if (isVideo) {
      const previewUrl = URL.createObjectURL(file);
      setPendingMedia({ file, mediaType: 'video', previewUrl });
      return;
    }
    try {
      const dataUrl = await resizeProfilePhoto(file);
      setPendingMedia({ file, mediaType: 'image', previewUrl: dataUrl });
    } catch {
      const previewUrl = URL.createObjectURL(file);
      setPendingMedia({ file, mediaType: 'image', previewUrl });
    }
  };

  const clearPendingMedia = () => {
    if (pendingMedia?.mediaType === 'video' && pendingMedia.previewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(pendingMedia.previewUrl);
    }
    setPendingMedia(null);
    if (mediaInputRef.current) {
      mediaInputRef.current.value = '';
    }
  };

  const speakAnswer = (text: string) => {
    if (!ttsSupportedForLang || !langMeta.speechLocale) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = langMeta.speechLocale;
    window.speechSynthesis.speak(utterance);
  };

  const submitQuestion = async (promptText: string, overrideTopic?: LocalVoiceTopic | 'all') => {
    const effectiveQuestion = promptText.trim();
    if (!effectiveQuestion && !pendingMedia) {
      setError(t(language, 'validationRequired'));
      return;
    }
    setError('');
    setStatusNotice('');
    setAsking(true);

    let mediaContext: LocalVoiceMediaContext | null = null;
    if (pendingMedia) {
      try {
        const cvRes = await runBrowserVisionInference({
          mode: 'flock_vision',
          file: pendingMedia.file,
        });
        mediaContext = {
          fileName: pendingMedia.file.name,
          mediaType: pendingMedia.mediaType,
          cvAvailable: cvRes.available,
          birdCountDetected: cvRes.available ? cvRes.detectedCount : null,
          confidencePercent:
            cvRes.averageConfidence !== null ? Math.round(cvRes.averageConfidence * 100) : null,
          sampleFrames: cvRes.sampleFrames.length,
          modelVersion: cvRes.modelVersion,
          statusMessage: cvRes.statusMessage,
        };
      } catch {
        mediaContext = {
          fileName: pendingMedia.file.name,
          mediaType: pendingMedia.mediaType,
          cvAvailable: false,
          birdCountDetected: null,
          confidencePercent: null,
          sampleFrames: 1,
          modelVersion: 'Unavailable',
          statusMessage: 'Browser vision model unavailable offline.',
        };
      }
    }

    const questionToRun =
      effectiveQuestion ||
      `Please explain what is visible in my uploaded ${pendingMedia?.mediaType ?? 'photo'} (${pendingMedia?.file.name ?? ''}).`;

    const response = await askLocalVoice({
      question: questionToRun,
      topic: overrideTopic ?? topic,
      language,
      country,
      offlineMode: state.settings.offlineMode,
      farmContext: authorizedFarmSummary,
      mediaContext,
      networkHerbs: herbalNetworkState.records,
    });

    const entry: ChatHistoryEntry = {
      id: `lv-msg-${Date.now()}`,
      question: questionToRun,
      topic: overrideTopic ?? topic,
      language,
      timeLabel: formatChatTime(response.timestampIso),
      mediaName: pendingMedia?.file.name,
      mediaType: pendingMedia?.mediaType,
      mediaCountDetected: mediaContext?.birdCountDetected ?? null,
      response,
    };

    setHistory((prev) => [...prev, entry]);
    setQuestion('');
    clearPendingMedia();
    setAsking(false);

    if (autoPlay && ttsSupportedForLang) {
      speakAnswer(response.spokenSummary);
    }
  };

  const handleAsk = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    await submitQuestion(question);
  };

  const startVoiceInput = () => {
    if (!speechRecognitionCtor || !langMeta.speechLocale) return;
    setListening(true);
    const recognition = new speechRecognitionCtor();
    recognition.lang = langMeta.speechLocale;
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;
    recognition.onresult = (ev) => {
      const transcript = ev.results[0]?.[0]?.transcript ?? '';
      if (transcript) {
        setQuestion((prev) => (prev ? `${prev} ${transcript}` : transcript));
      }
    };
    recognition.onerror = () => setListening(false);
    recognition.onend = () => setListening(false);
    recognition.start();
  };

  const handleEscalateToHerbalTeam = (entry: ChatHistoryEntry) => {
    const nowIso = new Date().toISOString();
    dispatch({
      type: 'ask-herbal-question',
      question: {
        id: `hq-lv-${Date.now()}`,
        farmerName: actorName,
        question: `[LocalVoice Escalation · ${LANGUAGE_METADATA[entry.language].label}] ${entry.question}${
          entry.mediaName ? ` (Media attached: ${entry.mediaName})` : ''
        }`,
        askedAt: nowIso.slice(0, 10),
      },
      audit: {
        id: `audit-lv-esc-${Date.now()}`,
        action: 'localvoice_expert_escalation',
        detail: `Escalated LocalVoice question in ${LANGUAGE_METADATA[entry.language].label} to FLOCKORA Herbal Team queue.`,
        occurredAt: nowIso,
      },
    });
    setHistory((prev) =>
      prev.map((item) => (item.id === entry.id ? { ...item, escalatedToHerbal: true } : item)),
    );
    setStatusNotice('Question escalated to the FLOCKORA Herbal Team review queue.');
  };

  const toggleOfflinePack = async (packId: string) => {
    if (savedOfflineIds.includes(packId)) {
      const next = await removeOfflinePackId(packId);
      setSavedOfflineIds(next);
    } else {
      const next = await saveOfflinePackId(packId);
      setSavedOfflineIds(next);
    }
  };

  const latestResult = history.length > 0 ? history[history.length - 1]!.response : null;
  const huaweiStatuses = getHuaweiServiceStatuses();
  const voiceCloudStatus = huaweiStatuses.find((s) => s.id === 'sis');
  const filteredEducationalPacks = EDUCATIONAL_PACKS.filter(
    (pack) => libraryFilterTopic === 'all' || pack.topic === libraryFilterTopic,
  );

  return (
    <div className="page-stack">
      <HeroPanel
        eyebrow="MULTILINGUAL FARMER ASSISTANCE"
        title="LocalVoice — Multilingual Poultry Assistant"
        description="Ask poultry questions in English, Luganda, Runyankole or Rutooro by text, voice, photo or video — with offline learning packs and verified herbal care."
        heroImage="images/localvoice-mobile.jpg"
        statusLabel={state.settings.offlineMode ? 'Offline Grounded Mode' : 'Local + Cloud Ready'}
        statusDetail={`${savedOfflineIds.length}/${EDUCATIONAL_PACKS.length} Offline Guides · ${approvedHerbs.length} Approved Herbs`}
      />

      <PageTitle
        eyebrow="LOCALVOICE ECOSYSTEM"
        title={t(language, 'localVoice')}
        description={t(language, 'localVoiceSubtitle')}
        action={
          <TabList
            className="lv-tablist-wrap"
            selectedValue={activeTab}
            onTabSelect={(_, data) => setActiveTab(data.value as LocalVoiceTab)}
          >
            <Tab value="assistant" icon={<ChatRegular />}>
              Ask LocalVoice
            </Tab>
            <Tab value="offline" icon={<BookOpenRegular />}>
              {t(language, 'offlineResources')} <Badge appearance="tint">{savedOfflineIds.length}</Badge>
            </Tab>
            <Tab value="herbal" icon={<LeafTwoRegular />}>
              Herbal &amp; Natural Practices <Badge appearance="tint">{approvedHerbs.length}</Badge>
            </Tab>
          </TabList>
        }
      />

      <MessageBar intent={state.settings.offlineMode ? 'warning' : 'info'}>
        <MessageBarBody>
          <MessageBarTitle>
            {state.settings.offlineMode
              ? t(language, 'offlineMode')
              : 'LocalVoice Online & Offline Service Distinction'}
          </MessageBarTitle>
          {voiceCloudStatus
            ? `${voiceCloudStatus.name}: ${voiceCloudStatus.endpointHint}. `
            : ''}
          Locally saved learning guides and verified Herbal Network records remain readable offline via IndexedDB; online AI inference requires an active backend connection. LocalVoice never replaces a qualified veterinarian.
        </MessageBarBody>
      </MessageBar>

      {statusNotice && (
        <MessageBar intent="success">
          <MessageBarBody>{statusNotice}</MessageBarBody>
        </MessageBar>
      )}

      {activeTab === 'assistant' && (
        <>
          <Card className="panel-card">
            <CardHeader
              header={
                <div className="split-row wrap-row">
                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    {canViewFarmRecords ? (
                      <ShieldCheckmarkRegular style={{ flexShrink: 0, color: '#15803d', fontSize: 18 }} />
                    ) : (
                      <LockClosedRegular style={{ flexShrink: 0, color: '#b45309', fontSize: 18 }} />
                    )}
                    <strong>
                      {canViewFarmRecords
                        ? `Authorized Farm Context: ${farmCtx.activeFarmName}`
                        : 'Farm Privacy Shield Active'}
                    </strong>
                    {canViewFarmRecords ? (
                      <Badge appearance="filled" color="success">
                        {farmCtx.farmHouses.length} houses · {farmCtx.liveBirds.toLocaleString()} birds
                      </Badge>
                    ) : (
                      <Badge appearance="outline" color="warning">
                        Private farm metrics hidden for this role
                      </Badge>
                    )}
                  </div>
                  {canViewFarmRecords && (
                    <Checkbox
                      checked={includeFarmContext}
                      onChange={(_, data) => setIncludeFarmContext(Boolean(data.checked))}
                      label="Include farm context in answers"
                    />
                  )}
                </div>
              }
              description={
                canViewFarmRecords
                  ? 'LocalVoice only passes your own authorized farm summary when enabled. Other stakeholders never see your private farm counts.'
                  : 'Your current account role cannot access private farm flock counts or mortality ledgers. General poultry management guidance remains available.'
              }
            />
          </Card>

          <section className="lv-assistant-card" aria-label="LocalVoice Farmer Assistant">
            <header className="lv-top-banner">
              <div className="lv-brand-cluster">
                <div className="lv-brand-badge" aria-hidden="true">
                  <LocalLanguageRegular fontSize={24} />
                </div>
                <div>
                  <Title3 style={{ color: '#ffffff', display: 'block' }}>LocalVoice Farmer Assistant</Title3>
                  <Caption1 style={{ color: '#dcfce7' }}>
                    {COUNTRY_OPTIONS.find((c) => c.code === country)?.name ?? country} · Ask about poultry health, feeding, housing, video/photo checks &amp; herbs
                  </Caption1>
                </div>
              </div>

              <div className="lv-top-status-pills">
                <span className="lv-status-pill">
                  <MicRegular fontSize={14} />
                  {voiceSupportedForLang ? `ASR: ${langMeta.label}` : `ASR: ${langMeta.label} text fallback`}
                </span>
                <span className="lv-status-pill">
                  <Speaker2Regular fontSize={14} />
                  {ttsSupportedForLang ? 'TTS Ready' : 'TTS Text Mode'}
                </span>
                <span className="lv-status-pill">
                  {state.settings.offlineMode ? <WifiOffRegular fontSize={14} /> : <CheckmarkRegular fontSize={14} />}
                  {state.settings.offlineMode ? 'Offline Mode' : 'Local + Cloud Ready'}
                </span>
              </div>
            </header>

            <div className="lv-lang-toolbar">
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
                <Field label={t(language, 'country')} style={{ minWidth: '175px' }}>
                  <Dropdown
                    value={COUNTRY_OPTIONS.find((c) => c.code === country)?.name ?? country}
                    selectedOptions={[country]}
                    onOptionSelect={(_, data) => {
                      if (data.optionValue && isSupportedCountry(data.optionValue)) {
                        handleCountryChange(data.optionValue);
                      }
                    }}
                  >
                    {COUNTRY_OPTIONS.map((c) => (
                      <Option key={c.code} value={c.code}>
                        {c.name}
                      </Option>
                    ))}
                  </Dropdown>
                </Field>

                <div>
                  <Caption1 style={{ display: 'block', marginBottom: '4px', fontWeight: 600 }}>
                    {t(language, 'language')} ({availableLanguages.length} active)
                  </Caption1>
                  <div className="lv-lang-tiles" role="group" aria-label="Active language tiles">
                    {availableLanguages.map((code) => {
                      const meta = LANGUAGE_METADATA[code];
                      const active = code === language;
                      return (
                        <button
                          key={code}
                          type="button"
                          onClick={() => handleLanguageChange(code)}
                          className={`lv-lang-tile ${active ? 'is-active' : ''}`}
                          aria-pressed={active}
                        >
                          <span className="lv-lang-tile-native">{meta.nativeName}</span>
                          <span className="lv-lang-tile-sub">{meta.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                <Checkbox
                  checked={autoPlay}
                  disabled={!ttsSupportedForLang}
                  onChange={(_, data) => setAutoPlay(Boolean(data.checked))}
                  label="Auto-play responses"
                />
                {history.length > 0 && (
                  <Button
                    size="small"
                    appearance="subtle"
                    icon={<DeleteRegular />}
                    onClick={() => setHistory([])}
                  >
                    Clear history ({history.length})
                  </Button>
                )}
              </div>
            </div>

            {!langMeta.speechLocale && (
              <div style={{ padding: '10px 20px 0' }}>
                <MessageBar intent="info">
                  <MessageBarBody>
                    Full speech locale for <strong>{langMeta.label}</strong> ({langMeta.voiceSupportNote}) is unavailable on standard browser engines — typed questions, guides, and visual inspection work fully offline.
                  </MessageBarBody>
                </MessageBar>
              </div>
            )}

            <div ref={chatViewportRef} className="lv-chat-viewport" aria-label="Conversation history">
              {history.length === 0 ? (
                <div style={{ textAlign: 'center', margin: 'auto', maxWidth: '580px', padding: '14px' }}>
                  <Title3>Welcome to LocalVoice ({langMeta.label})</Title3>
                  <Body1 style={{ display: 'block', marginTop: '6px', color: '#475569' }}>
                    Ask a question by typing or speaking, or upload a poultry photo or video for visual observation and verified management guidance.
                  </Body1>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'center',
                      gap: '8px',
                      flexWrap: 'wrap',
                      marginTop: '14px',
                    }}
                  >
                    {STARTER_PROMPTS.map((starter) => (
                      <Button
                        key={starter.label}
                        size="small"
                        appearance="secondary"
                        onClick={() => {
                          setTopic(starter.topic);
                          void submitQuestion(starter.question, starter.topic);
                        }}
                      >
                        {starter.label}
                      </Button>
                    ))}
                  </div>
                </div>
              ) : (
                history.map((entry) => (
                  <div key={entry.id} style={{ display: 'grid', gap: '10px' }}>
                    <div className="lv-msg-row is-user">
                      <div className="lv-bubble-user">
                        <Body1 style={{ color: '#ffffff', whiteSpace: 'pre-line' }}>{entry.question}</Body1>
                        {entry.mediaName && (
                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', color: '#dcfce7' }}>
                            {entry.mediaType === 'video' ? <VideoRegular fontSize={14} /> : <CameraRegular fontSize={14} />}
                            <span>
                              Attached {entry.mediaType}: {entry.mediaName}
                              {entry.mediaCountDetected !== null && entry.mediaCountDetected !== undefined
                                ? ` · ${entry.mediaCountDetected} bird(s) detected`
                                : ''}
                            </span>
                          </div>
                        )}
                        <span className="lv-msg-time">
                          {entry.timeLabel} · {LANGUAGE_METADATA[entry.language].label}
                        </span>
                      </div>
                    </div>

                    <div className="lv-msg-row is-bot">
                      <div className="lv-bubble-bot">
                        <div className="lv-bubble-bot-top">
                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                            <Badge
                              appearance="filled"
                              color={entry.response.mode === 'online-ai-backend' ? 'brand' : 'warning'}
                            >
                              {entry.response.mode === 'online-ai-backend'
                                ? 'Online AI Backend'
                                : 'Offline Grounded Retrieval'}
                            </Badge>
                            {entry.response.matchedHerbs.map((herb) => (
                              <Badge key={herb.id} appearance="tint" color="success">
                                Verified herb: {resolveLocalizedText(language, herb.localNames).text}
                              </Badge>
                            ))}
                          </div>
                          <button
                            type="button"
                            className="lv-play-inline"
                            onClick={() => speakAnswer(entry.response.spokenSummary)}
                            disabled={!ttsSupportedForLang}
                            aria-label="Play audio response"
                            title={ttsSupportedForLang ? t(language, 'readAloud') : 'Browser TTS unavailable'}
                          >
                            <PlayRegular fontSize={16} />
                          </button>
                        </div>

                        {entry.response.urgentVetWarning && (
                          <MessageBar intent="error">
                            <MessageBarBody>{entry.response.urgentVetWarning}</MessageBarBody>
                          </MessageBar>
                        )}

                        <Body1 style={{ whiteSpace: 'pre-line', lineHeight: 1.55 }}>
                          {entry.response.answer}
                        </Body1>

                        <Caption1 style={{ color: '#64748b' }}>
                          {entry.response.disclaimer}
                        </Caption1>

                        <div className="split-row wrap-row">
                          <span className="lv-msg-time">{entry.timeLabel}</span>
                          <div className="inline-actions">
                            <Button
                              size="small"
                              appearance={entry.escalatedToHerbal ? 'subtle' : 'secondary'}
                              icon={<LeafTwoRegular />}
                              disabled={Boolean(entry.escalatedToHerbal)}
                              onClick={() => handleEscalateToHerbalTeam(entry)}
                            >
                              {entry.escalatedToHerbal
                                ? 'Escalated to Herbal Team'
                                : 'Escalate to Herbal Team'}
                            </Button>
                            {navigate && (
                              <Button
                                size="small"
                                appearance="outline"
                                icon={<HeartPulseRegular />}
                                onClick={() => navigate('/portal/veterinary')}
                              >
                                Consult Vet Portal
                              </Button>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>

            <form onSubmit={handleAsk} className="lv-composer-dock">
              <div className="lv-mode-switch-bar" role="tablist" aria-label="Input mode">
                <button
                  type="button"
                  role="tab"
                  aria-selected={inputMode === 'text'}
                  className={`lv-mode-btn ${inputMode === 'text' ? 'is-active' : ''}`}
                  onClick={() => setInputMode('text')}
                >
                  <ChatRegular fontSize={16} />
                  <span>Text</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={inputMode === 'voice'}
                  className={`lv-mode-btn ${inputMode === 'voice' ? 'is-active' : ''}`}
                  onClick={() => setInputMode('voice')}
                >
                  <MicRegular fontSize={16} />
                  <span>Voice</span>
                </button>
              </div>

              <div className="split-row wrap-row">
                <Field label="Topic focus" style={{ minWidth: '210px', flex: '0 0 auto' }}>
                  <Dropdown
                    value={
                      topic === 'all'
                        ? 'All 11 Poultry Topics'
                        : (() => {
                            const found = LOCALVOICE_TOPICS.find((item) => item.id === topic);
                            return found ? resolveLocalizedText(language, found.labels).text : topic;
                          })()
                    }
                    selectedOptions={[topic]}
                    onOptionSelect={(_, data) => {
                      if (data.optionValue) {
                        setTopic(data.optionValue as LocalVoiceTopic | 'all');
                      }
                    }}
                  >
                    <Option value="all">All 11 Poultry Topics</Option>
                    {LOCALVOICE_TOPICS.map((item) => (
                      <Option key={item.id} value={item.id}>
                        {resolveLocalizedText(language, item.labels).text}
                      </Option>
                    ))}
                  </Dropdown>
                </Field>

                <div style={{ display: 'flex', alignItems: 'flex-end', gap: '8px', flexWrap: 'wrap' }}>
                  <input
                    ref={mediaInputRef}
                    type="file"
                    accept="image/*,video/*"
                    onChange={handleMediaSelect}
                    aria-label="Upload poultry photo or video"
                    style={{ display: 'none' }}
                  />
                  <Button
                    type="button"
                    appearance="secondary"
                    icon={<CameraRegular />}
                    onClick={() => mediaInputRef.current?.click()}
                  >
                    Upload Photo / Video
                  </Button>

                  {inputMode === 'voice' && (
                    <Button
                      type="button"
                      appearance={listening ? 'primary' : 'outline'}
                      icon={<MicRegular />}
                      disabled={!voiceSupportedForLang || listening}
                      onClick={startVoiceInput}
                    >
                      {listening ? 'Listening… Speak now' : 'Start Voice Dictation'}
                    </Button>
                  )}
                </div>
              </div>

              {inputMode === 'voice' && !voiceSupportedForLang && (
                <Caption1 style={{ color: '#92400e' }}>
                  Browser speech recognition is unavailable for {langMeta.label} on this device — switch to a supported locale or type/upload media below.
                </Caption1>
              )}

              {pendingMedia && (
                <div className="lv-media-chip">
                  {pendingMedia.mediaType === 'image' ? (
                    <img
                      src={pendingMedia.previewUrl}
                      alt={pendingMedia.file.name}
                      className="lv-media-thumb"
                    />
                  ) : (
                    <VideoRegular fontSize={22} />
                  )}
                  <div>
                    <strong style={{ display: 'block' }}>{pendingMedia.file.name}</strong>
                    <Caption1>
                      {pendingMedia.mediaType === 'video' ? 'Video' : 'Photo'} ready for LocalVoice visual explanation
                    </Caption1>
                  </div>
                  <Button
                    type="button"
                    size="small"
                    appearance="subtle"
                    icon={<DeleteRegular />}
                    onClick={clearPendingMedia}
                    aria-label="Remove attached media"
                  />
                </div>
              )}

              <div className="lv-composer-row">
                <Textarea
                  value={question}
                  onChange={(_, data) => setQuestion(data.value)}
                  rows={2}
                  style={{ flex: '1 1 220px', minWidth: 0 }}
                  placeholder="e.g. How should I manage brooder temperature or clean water lines?"
                  aria-label="Ask LocalVoice question"
                />
                <Button
                  type="submit"
                  appearance="primary"
                  disabled={asking}
                  icon={<SendRegular />}
                  style={{ alignSelf: 'stretch', minHeight: '48px' }}
                >
                  {asking ? `${t(language, 'loading')}…` : t(language, 'submitQuestion')}
                </Button>
              </div>
              {error && <FormError>{error}</FormError>}
            </form>
          </section>

          {latestResult && (
            <Card className="panel-card">
              <CardHeader
                header={<strong>Latest Referenced Guides &amp; Herbs</strong>}
                description={
                  latestResult.matchedPacks.length > 0 || latestResult.matchedHerbs.length > 0
                    ? 'Quick links from your latest LocalVoice answer.'
                    : 'Verified offline poultry reference checklist applied.'
                }
              />
              <div className="split-row wrap-row">
                {latestResult.matchedPacks.map((pack) => (
                  <Button
                    key={pack.id}
                    size="small"
                    appearance="outline"
                    icon={<BookOpenRegular />}
                    onClick={() => {
                      setLibraryFilterTopic(pack.topic);
                      setActiveTab('offline');
                    }}
                  >
                    {resolveLocalizedText(language, pack.titles).text}
                  </Button>
                ))}
                {latestResult.matchedHerbs.map((herb) => (
                  <Button
                    key={herb.id}
                    size="small"
                    appearance="secondary"
                    icon={<LeafTwoRegular />}
                    onClick={() => setActiveTab('herbal')}
                  >
                    Open herb note: {resolveLocalizedText(language, herb.localNames).text}
                  </Button>
                ))}
              </div>
            </Card>
          )}
        </>
      )}

      {activeTab === 'offline' && (
        <section className="page-stack">
          <SectionHeading
            title={t(language, 'offlineResources')}
            icon={<BookOpenRegular />}
          />
          <Caption1>
            Offline Learning Centre ({EDUCATIONAL_PACKS.length} guides across 11 poultry topics). Save packs locally so farmers can read or listen without internet connectivity.
          </Caption1>

          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <Button
              size="small"
              appearance={libraryFilterTopic === 'all' ? 'primary' : 'outline'}
              onClick={() => setLibraryFilterTopic('all')}
            >
              All Topics ({EDUCATIONAL_PACKS.length})
            </Button>
            {LOCALVOICE_TOPICS.map((item) => {
              const count = EDUCATIONAL_PACKS.filter((p) => p.topic === item.id).length;
              if (count === 0) return null;
              return (
                <Button
                  key={item.id}
                  size="small"
                  appearance={libraryFilterTopic === item.id ? 'primary' : 'outline'}
                  onClick={() => setLibraryFilterTopic(item.id)}
                >
                  {resolveLocalizedText(language, item.labels).text} ({count})
                </Button>
              );
            })}
          </div>

          <div className="lv-topic-grid">
            {filteredEducationalPacks.map((pack) => {
              const isSaved = savedOfflineIds.includes(pack.id);
              const titleText = resolveLocalizedText(language, pack.titles).text;
              const summaryText = resolveLocalizedText(language, pack.summaries).text;
              const guidanceText = resolveLocalizedText(language, pack.guidance).text;
              return (
                <Card key={pack.id} className="panel-card">
                  <CardHeader
                    header={<strong>{titleText}</strong>}
                    description={`Topic: ${pack.topic.replace('_', ' ')} · Source: ${pack.referenceSource}`}
                    action={
                      isSaved ? (
                        <Badge appearance="filled" color="success" icon={<CheckmarkRegular />}>
                          Saved offline
                        </Badge>
                      ) : (
                        <Badge appearance="outline" icon={<WifiOffRegular />}>
                          Not cached
                        </Badge>
                      )
                    }
                  />
                  <Body1>{summaryText}</Body1>
                  <Caption1 style={{ marginTop: '6px' }}>{guidanceText}</Caption1>
                  <div className="inline-actions" style={{ marginTop: '12px' }}>
                    <Button
                      size="small"
                      appearance={isSaved ? 'secondary' : 'primary'}
                      icon={isSaved ? <DeleteRegular /> : <ArrowDownloadRegular />}
                      onClick={() => void toggleOfflinePack(pack.id)}
                    >
                      {isSaved ? 'Remove offline copy' : 'Save for offline use'}
                    </Button>
                    <Button
                      size="small"
                      appearance="subtle"
                      icon={<Speaker2Regular />}
                      disabled={!ttsSupportedForLang}
                      onClick={() => speakAnswer(`${titleText}. ${summaryText} ${guidanceText}`)}
                    >
                      {t(language, 'readAloud')}
                    </Button>
                  </div>
                </Card>
              );
            })}
          </div>
        </section>
      )}

      {activeTab === 'herbal' && (
        <section className="page-stack">
          <SectionHeading
            title="Approved Herbal & Natural Practices"
            icon={<LeafTwoRegular />}
            action={
              navigate ? (
                <Button
                  size="small"
                  appearance="secondary"
                  icon={<LeafTwoRegular />}
                  onClick={() => navigate('/herbal-network')}
                >
                  Open Herbal Network
                </Button>
              ) : undefined
            }
          />
          <Caption1>
            Only records marked 'Approved for educational publication' in the FLOCKORA Herbal Network appear here. Unreviewed entries are excluded.
          </Caption1>
          <MessageBar intent="warning">
            <MessageBarBody>
              {t(language, 'vetDisclaimer')} Plant identification does not establish treatment effectiveness.
            </MessageBarBody>
          </MessageBar>
          {approvedHerbs.map((herb) => {
            const localName = resolveLocalizedText(language, herb.localNames).text;
            const traditionalText = resolveLocalizedText(language, herb.traditionalReportedUses).text;
            const researchText = resolveLocalizedText(language, herb.availableResearch).text;
            const limitationsText = resolveLocalizedText(language, herb.evidenceLimitations).text;
            const safetyText = resolveLocalizedText(language, herb.safetyInformation).text;
            const vetText = resolveLocalizedText(language, herb.veterinaryGuidance).text;
            return (
              <Card key={herb.id} className="panel-card">
                <CardHeader
                  header={<strong>{herb.commonName} ({herb.scientificName})</strong>}
                  description={`Local name (${langMeta.label}): ${localName} · Parts: ${herb.plantPartsUsed.join(', ')} · Contributor: ${herb.contributorName}`}
                  action={
                    <div className="inline-actions">
                      <Badge appearance="filled" color="success">
                        Approved for educational publication
                      </Badge>
                      <Button
                        size="small"
                        appearance="subtle"
                        icon={<Speaker2Regular />}
                        disabled={!ttsSupportedForLang}
                        onClick={() =>
                          speakAnswer(
                            `${herb.commonName}. ${traditionalText}. ${safetyText}. ${vetText}`,
                          )
                        }
                      >
                        {t(language, 'readAloud')}
                      </Button>
                    </div>
                  }
                />
                <div className="detail-grid">
                  <div>
                    <Caption1>Traditional reported uses</Caption1>
                    <Body1>{traditionalText}</Body1>
                  </div>
                  <div>
                    <Caption1>Available research</Caption1>
                    <Body1>{researchText}</Body1>
                  </div>
                  <div>
                    <Caption1>Evidence limitations</Caption1>
                    <Body1>{limitationsText}</Body1>
                  </div>
                  <div>
                    <Caption1>Safety &amp; veterinary guidance</Caption1>
                    <Body1>{safetyText} {vetText}</Body1>
                  </div>
                </div>
                <Caption1>References: {herb.references.join(' | ')}</Caption1>
              </Card>
            );
          })}
        </section>
      )}
    </div>
  );
}
