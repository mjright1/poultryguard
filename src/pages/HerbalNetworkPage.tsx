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
  Textarea,
  Title3,
} from '@fluentui/react-components';
import {
  AddRegular,
  BookOpenRegular,
  CameraRegular,
  CheckmarkRegular,
  ClipboardTaskRegular,
  HeartPulseRegular,
  HistoryRegular,
  LeafTwoRegular,
  LocalLanguageRegular,
  MicRegular,
  PeopleCommunityRegular,
  ShieldCheckmarkRegular,
  ShoppingBagRegular,
  Speaker2Regular,
  WarningRegular,
} from '@fluentui/react-icons';
import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react';
import { useInRouterContext, useNavigate, useSearchParams } from 'react-router-dom';
import type {
  HerbalKnowledgeRecord,
  HerbalProduct,
  HerbalProductCategory,
  HerbalRegulatoryStatus,
  HerbalResearchProject,
  HerbalReviewStatus,
  Language,
} from '../api/types';
import {
  inspectUploadedBirdPhoto,
  recommendHerbsForCondition,
  type BirdImageInspection,
  type HerbalAssistantResponse,
} from '../herbal/herbalAssistant';
import { HERBAL_REVIEW_STATUS_META, SEED_HERBAL_NETWORK } from '../herbal/herbalSeed';
import { SEED_DISEASE_REPORTS, SYMPTOM_CATEGORY_LABELS } from '../disease/diseaseSeed';
import { fetchBackendHealth, getApiBaseUrl, type BackendHealthStatus } from '../api/backendClient';
import { getHuaweiServiceStatuses } from '../cloud/huaweiAdapters';
import {
  ALL_ACTIVE_LANGUAGES,
  LANGUAGE_METADATA,
  getLanguagesForCountry,
  isSupportedLanguage,
  resolveLocalizedText,
} from '../i18n/translations';
import { useAuth } from '../state/AuthProvider';
import { useFarm } from '../state/FarmProvider';
import { resolveActiveFarmContext } from '../utils/farmContext';
import { resizeProfilePhoto } from '../utils/imageUpload';
import { currentTimeLabel, makeAudit, makeRecordId } from '../utils/records';
import { AppDialog } from '../components/AppDialog';
import { FormError, HeroPanel, PageTitle, SectionHeading, ValueChainStrip } from '../components/PagePrimitives';

type HerbalTab =
  | 'dashboard'
  | 'assistant'
  | 'repository'
  | 'identify'
  | 'submit'
  | 'research'
  | 'products'
  | 'questions'
  | 'review'
  | 'history';

type HerbalPillar = 'knowledge' | 'portal' | 'marketplace';

interface BrowserSpeechRecognition {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
}

const ALL_STATUSES: HerbalReviewStatus[] = [
  'submitted',
  'awaiting_review',
  'identification_assessed',
  'evidence_reviewed',
  'safety_review_completed',
  'approved_for_educational_publication',
  'restricted',
  'withdrawn',
];

const PRODUCT_CATEGORY_LABELS: Record<HerbalProductCategory, string> = {
  raw_botanical: 'Raw botanical',
  processed_botanical: 'Processed botanical material',
  herbal_poultry_product: 'Herbal poultry product',
  research_supported_product: 'Research-supported product',
  approved_veterinary_herbal: 'Approved veterinary herbal product',
};

function assetUrl(path: string): string {
  const base = import.meta.env.BASE_URL || '/';
  return `${base.replace(/\/$/, '')}/${path.replace(/^\//, '')}`;
}

export function HerbalNetworkPage({ mode = 'portal' }: { mode?: 'portal' | 'farmer' }) {
  const { state, dispatch } = useFarm();
  const farmCtx = resolveActiveFarmContext(state);
  const { actor, can } = useAuth();
  const inRouter = useInRouterContext();
  // eslint-disable-next-line react-hooks/rules-of-hooks
  const navigate = inRouter ? useNavigate() : null;
  const [searchParams, setSearchParams] = useSearchParams();
  const language: Language = state.settings.language;

  const herbal = state.extension.herbalNetwork ?? SEED_HERBAL_NETWORK;

  const canSubmitHerb = can('create', 'herbal_knowledge').allowed;
  const canReviewHerb = can('approve', 'herbal_knowledge').allowed;
  const canViewResearch = can('view', 'herbal_research').allowed;
  const canCreateResearch = can('create', 'herbal_research').allowed;
  const canCreateProduct = can('create', 'marketplace').allowed && actor?.activeRoleId === 'herbal_team_member';
  const canApproveProduct = can('approve', 'marketplace').allowed;

  const resolveSection = (raw: string | null): HerbalTab => {
    if (
      raw === 'assistant'
      || raw === 'repository'
      || raw === 'identify'
      || raw === 'submit'
      || raw === 'research'
      || raw === 'products'
      || raw === 'questions'
      || raw === 'review'
      || raw === 'history'
    ) {
      return raw;
    }
    return mode === 'farmer' ? 'repository' : 'dashboard';
  };

  const [activeTab, setActiveTab] = useState<HerbalTab>(() => resolveSection(searchParams.get('section')));

  useEffect(() => {
    setActiveTab(resolveSection(searchParams.get('section')));
  }, [searchParams, mode]);

  const selectTab = (tab: HerbalTab) => {
    setActiveTab(tab);
    setSearchParams({ section: tab });
  };

  const activePillar: HerbalPillar =
    activeTab === 'products'
      ? 'marketplace'
      : activeTab === 'repository' || activeTab === 'assistant' || activeTab === 'identify' || activeTab === 'research'
        ? 'knowledge'
        : 'portal';

  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');

  // Page 3: Searchable Database, Category/Region Filters, Gallery & Offline Pack
  const [repoSearch, setRepoSearch] = useState('');
  const [repoCategory, setRepoCategory] = useState<'all' | 'digestive' | 'biosecurity' | 'nutrition'>('all');
  const [repoRegion, setRepoRegion] = useState<'all' | 'Fort Portal' | 'Wakiso'>('all');
  const [offlinePackSavedAt, setOfflinePackSavedAt] = useState<string | null>(() => {
    try {
      const raw = window.localStorage.getItem('flockora-herbal-offline-pack-v1');
      if (!raw) return null;
      const parsed = JSON.parse(raw) as { savedAt?: string };
      return parsed.savedAt ?? null;
    } catch {
      return null;
    }
  });
  const [backendHealth, setBackendHealth] = useState<BackendHealthStatus | null>(null);
  const obsStatus = getHuaweiServiceStatuses().find((s) => s.id === 'obs');

  useEffect(() => {
    if (!getApiBaseUrl()) return;
    let cancelled = false;
    void fetchBackendHealth().then((status) => {
      if (!cancelled) setBackendHealth(status);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // Multilingual Voice + Image Herbal AI Assistant state (#11)
  const [assistantQuery, setAssistantQuery] = useState('');
  const [assistantListening, setAssistantListening] = useState(false);
  const [assistantBirdPreview, setAssistantBirdPreview] = useState<string | null>(null);
  const [assistantBirdInspection, setAssistantBirdInspection] = useState<BirdImageInspection | null>(null);
  const [assistantBusy, setAssistantBusy] = useState(false);
  const [assistantResponse, setAssistantResponse] = useState<HerbalAssistantResponse | null>(null);

  // Herb Identification upload form state (#3)
  const [idPlantPhoto, setIdPlantPhoto] = useState<string | null>(null);
  const [idCommonGuess, setIdCommonGuess] = useState('');
  const [idLocalName, setIdLocalName] = useState('');
  const [idMorphology, setIdMorphology] = useState('');

  // Marketplace traceability & buyer inquiry state (#5, #9)
  const [traceProduct, setTraceProduct] = useState<HerbalProduct | null>(null);
  const [inquiryCountMap, setInquiryCountMap] = useState<Record<string, number>>({});

  // Herbal team profile registration form
  const existingProfile = herbal.profiles.find((p) => p.userId === actor?.userId);
  const [collective, setCollective] = useState(existingProfile?.collective ?? '');
  const [region, setRegion] = useState(existingProfile?.region ?? '');
  const [specialty, setSpecialty] = useState(existingProfile?.specialty ?? '');
  const [charterAccepted, setCharterAccepted] = useState(existingProfile?.charterAccepted ?? false);

  // Herb submission form
  const [commonName, setCommonName] = useState('');
  const [scientificName, setScientificName] = useState('');
  const [lugandaName, setLugandaName] = useState('');
  const [runyankoleName, setRunyankoleName] = useState('');
  const [rutooroName, setRutooroName] = useState('');
  const [plantDescription, setPlantDescription] = useState('');
  const [partsUsed, setPartsUsed] = useState('');
  const [traditionalUses, setTraditionalUses] = useState('');
  const [availableResearch, setAvailableResearch] = useState('');
  const [evidenceLimitations, setEvidenceLimitations] = useState('');
  const [safetyInfo, setSafetyInfo] = useState('');
  const [vetGuidance, setVetGuidance] = useState('');
  const [references, setReferences] = useState('');

  // Review dialog
  const [reviewTarget, setReviewTarget] = useState<HerbalKnowledgeRecord | null>(null);
  const [nextStatus, setNextStatus] = useState<HerbalReviewStatus>('identification_assessed');
  const [reviewNotes, setReviewNotes] = useState('');

  // Research submission form
  const [projTitle, setProjTitle] = useState('');
  const [projSummary, setProjSummary] = useState('');
  const [projCollab, setProjCollab] = useState('Nakato Herbal Collective, Makerere University, Kampala Vet Services');
  const [projAttachment, setProjAttachment] = useState('');
  const [projConsent, setProjConsent] = useState(false);
  const [projConfidentiality, setProjConfidentiality] = useState<HerbalResearchProject['confidentialityLevel']>('consortium');
  const [projAttribution, setProjAttribution] = useState('');
  const [projBenefit, setProjBenefit] = useState('');

  // Question / Answer state
  const [farmerQuestionText, setFarmerQuestionText] = useState('');
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});

  // Product submission form
  const [prodName, setProdName] = useState('');
  const [prodCategory, setProdCategory] = useState<HerbalProductCategory>('processed_botanical');
  const [prodSource, setProdSource] = useState('');
  const [prodBatch, setProdBatch] = useState('');
  const [prodProcessing, setProdProcessing] = useState('');
  const [prodEvidence, setProdEvidence] = useState('');
  const [prodQty, setProdQty] = useState('20');
  const [prodUnit, setProdUnit] = useState('kg');
  const [prodPrice, setProdPrice] = useState('15000');

  const visibleRecords = useMemo(() => {
    if (canSubmitHerb || canReviewHerb) return herbal.records;
    return herbal.records.filter((r) => r.reviewStatus === 'approved_for_educational_publication');
  }, [herbal.records, canSubmitHerb, canReviewHerb]);

  const filteredRepositoryRecords = useMemo(() => {
    return visibleRecords.filter((rec) => {
      if (repoRegion !== 'all') {
        const reg = (rec.availabilityRegion ?? 'Wakiso & Kampala').toLowerCase();
        if (!reg.includes(repoRegion.toLowerCase())) return false;
      }
      if (repoCategory !== 'all') {
        const hay = `${rec.commonName} ${rec.keywords.join(' ')} ${rec.traditionalReportedUses.en ?? ''}`.toLowerCase();
        if (repoCategory === 'digestive' && !hay.includes('gut') && !hay.includes('water') && !hay.includes('aloe') && !hay.includes('kigaji')) return false;
        if (repoCategory === 'biosecurity' && !hay.includes('biosecurity') && !hay.includes('neem') && !hay.includes('mite') && !hay.includes('hygiene')) return false;
        if (repoCategory === 'nutrition' && !hay.includes('nutrition') && !hay.includes('protein') && !hay.includes('moringa')) return false;
      }
      const q = repoSearch.trim().toLowerCase();
      if (!q) return true;
      return (
        rec.commonName.toLowerCase().includes(q)
        || rec.scientificName.toLowerCase().includes(q)
        || Object.values(rec.localNames).some((n) => n?.toLowerCase().includes(q))
        || rec.plantPartsUsed.some((p) => p.toLowerCase().includes(q))
        || rec.keywords.some((k) => k.toLowerCase().includes(q))
      );
    });
  }, [visibleRecords, repoRegion, repoCategory, repoSearch]);

  const page2DiseaseAlerts = useMemo(
    () => (state.extension.diseaseReports ?? SEED_DISEASE_REPORTS).slice(0, 3),
    [state.extension.diseaseReports],
  );

  const handleSaveOfflineHerbalPack = () => {
    const approved = herbal.records.filter((r) => r.reviewStatus === 'approved_for_educational_publication');
    const savedAt = `${new Date().toLocaleDateString()} · ${currentTimeLabel()}`;
    try {
      window.localStorage.setItem(
        'flockora-herbal-offline-pack-v1',
        JSON.stringify({ savedAt, language, count: approved.length, records: approved }),
      );
    } catch {
      // Ignore storage quota issues in constrained environments
    }
    setOfflinePackSavedAt(savedAt);
    setFeedback(`Saved Offline Herbal Reference Pack (${approved.length} approved records in ${langMeta.label}) for offline field access.`);
  };

  const visibleProducts = useMemo(() => {
    if (canCreateProduct || canApproveProduct || canSubmitHerb) return herbal.products;
    return herbal.products.filter((p) => p.approvedForListing);
  }, [herbal.products, canCreateProduct, canApproveProduct, canSubmitHerb]);

  const myRecords = useMemo(() => {
    if (!actor) return [];
    return herbal.records.filter(
      (r) => r.contributorUserId === actor.userId || r.assignedToUserId === actor.userId,
    );
  }, [herbal.records, actor]);

  const langMeta = LANGUAGE_METADATA[language];
  const speechRecognitionCtor =
    typeof window !== 'undefined'
      ? ((window as unknown as { SpeechRecognition?: new () => BrowserSpeechRecognition; webkitSpeechRecognition?: new () => BrowserSpeechRecognition }).SpeechRecognition
        ?? (window as unknown as { webkitSpeechRecognition?: new () => BrowserSpeechRecognition }).webkitSpeechRecognition)
      : undefined;

  const speakTextInLanguage = (text: string) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window) || !langMeta.speechLocale) {
      setError(`Voice playback is unavailable on this browser for ${langMeta.label}. Read the localized guidance card below.`);
      return;
    }
    setError('');
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = langMeta.speechLocale;
    window.speechSynthesis.speak(utterance);
  };

  const handleAssistantVoiceInput = () => {
    if (!speechRecognitionCtor || !langMeta.speechLocale) {
      setError(`Browser speech recognition is unavailable for ${langMeta.label} on this device. Type the bird's condition below.`);
      return;
    }
    setError('');
    const rec = new speechRecognitionCtor();
    rec.lang = langMeta.speechLocale;
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    setAssistantListening(true);
    rec.onresult = (evt) => {
      const spoken = evt.results[0]?.[0]?.transcript ?? '';
      if (spoken) {
        setAssistantQuery((prev) => (prev ? `${prev} ${spoken}` : spoken));
      }
    };
    rec.onerror = () => {
      setAssistantListening(false);
      setError('Could not capture voice audio. Check microphone permission or type your question.');
    };
    rec.onend = () => setAssistantListening(false);
    rec.start();
  };

  const handleBirdPhotoSelected = async (file: File | null) => {
    if (!file) return;
    setError('');
    try {
      const dataUrl = await resizeProfilePhoto(file);
      setAssistantBirdPreview(dataUrl);
      setAssistantBusy(true);
      const inspection = await inspectUploadedBirdPhoto(file);
      setAssistantBirdInspection(inspection);
      setAssistantBusy(false);
    } catch (err) {
      setAssistantBusy(false);
      setError(err instanceof Error ? err.message : 'Unable to read uploaded bird image.');
    }
  };

  const handleRunHerbalAssistant = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!assistantQuery.trim() && !assistantBirdInspection) {
      setError('Describe the bird’s condition (text or voice) or upload a bird image first.');
      return;
    }
    setError('');
    const res = recommendHerbsForCondition({
      query: assistantQuery,
      language,
      records: herbal.records,
      imageInspection: assistantBirdInspection,
    });
    setAssistantResponse(res);
    setFeedback(`Generated ${res.matches.length} approved herbal reference(s) in ${res.languageLabel}.`);
  };

  const handleIdentifyPhotoUpload = async (file: File | null) => {
    if (!file) return;
    try {
      const dataUrl = await resizeProfilePhoto(file);
      setIdPlantPhoto(dataUrl);
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid plant image file.');
    }
  };

  const submitHerbIdentification = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!idCommonGuess.trim() || !idMorphology.trim()) {
      setError('Enter the candidate plant name and observed leaf/stem traits for botanical assessment.');
      return;
    }
    if (canSubmitHerb) {
      const record: HerbalKnowledgeRecord = {
        id: makeRecordId('herb-id'),
        commonName: idCommonGuess.trim(),
        scientificName: 'Botanical species verification pending',
        localNames: { en: idCommonGuess.trim(), [language]: idLocalName.trim() || idCommonGuess.trim() },
        plantDescription: `${idMorphology.trim()}${idPlantPhoto ? ' [Specimen photo attached for botanical review]' : ''}`,
        plantPartsUsed: ['Specimen sample'],
        traditionalReportedUses: { en: 'Field plant specimen submitted for identification assessment only.' },
        availableResearch: { en: 'Awaiting scientific identification and literature validation.' },
        evidenceLimitations: { en: 'Plant identification must not be treated as proof of treatment effectiveness.' },
        safetyInformation: { en: 'Do not feed or dose birds prior to formal identification and safety approval.' },
        veterinaryGuidance: { en: 'Consult a qualified veterinarian before introducing unfamiliar botanicals.' },
        references: ['Field Botanical Identification Upload'],
        contributorUserId: actor?.userId ?? 'guest',
        contributorName: actor?.fullName ?? 'Herbal Contributor',
        assignedToUserId: actor?.userId,
        reviewStatus: 'identification_assessed',
        keywords: [idCommonGuess.toLowerCase(), idLocalName.toLowerCase()].filter(Boolean),
        updatedAt: new Date().toISOString().slice(0, 10),
      };
      dispatch({
        type: 'add-herbal-record',
        record,
        audit: makeAudit('Herb specimen submitted for ID', `${record.commonName} (${record.id})`),
      });
      setFeedback(`Submitted "${record.commonName}" for botanical identification assessment.`);
    } else {
      dispatch({
        type: 'ask-herbal-question',
        question: {
          id: makeRecordId('hq-id'),
          farmerName: `${actor?.fullName ?? state.settings.profileName} (${farmCtx.activeFarmName})`,
          question: `[Plant ID Request] Candidate: ${idCommonGuess.trim()} | Local name: ${idLocalName.trim() || '—'} | Traits: ${idMorphology.trim()}${idPlantPhoto ? ' (Photo attached)' : ''}`,
          askedAt: `Today · ${currentTimeLabel()}`,
        },
        audit: makeAudit('Farmer plant identification request', idCommonGuess.trim()),
      });
      setFeedback(`Plant identification request for "${idCommonGuess.trim()}" sent to authorized Herbal Team experts.`);
    }
    setIdCommonGuess('');
    setIdLocalName('');
    setIdMorphology('');
    setIdPlantPhoto(null);
  };

  const saveProfile = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!actor || !collective.trim() || !region.trim() || !specialty.trim() || !charterAccepted) {
      setError('Complete all herbal team profile fields and accept the evidence & benefit-sharing charter.');
      return;
    }
    dispatch({
      type: 'upsert-herbal-profile',
      profile: {
        id: existingProfile?.id ?? makeRecordId('herb-prof'),
        userId: actor.userId,
        name: actor.fullName,
        collective: collective.trim(),
        region: region.trim(),
        specialty: specialty.trim(),
        charterAccepted,
        registeredAt: existingProfile?.registeredAt ?? new Date().toISOString().slice(0, 10),
      },
      audit: makeAudit('Herbal team profile saved', `${actor.fullName} · ${collective.trim()}`),
    });
    setError('');
    setFeedback('Herbal team practitioner profile saved.');
  };

  const submitHerbRecord = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!commonName.trim() || !scientificName.trim() || !plantDescription.trim() || !traditionalUses.trim() || !safetyInfo.trim()) {
      setError('Provide common name, scientific name, description, traditional applications, and safety considerations.');
      return;
    }
    const record: HerbalKnowledgeRecord = {
      id: makeRecordId('herb'),
      commonName: commonName.trim(),
      scientificName: scientificName.trim(),
      localNames: {
        en: commonName.trim(),
        lg: lugandaName.trim() || commonName.trim(),
        nyn: runyankoleName.trim() || commonName.trim(),
        ttj: rutooroName.trim() || commonName.trim(),
      },
      plantDescription: plantDescription.trim(),
      plantPartsUsed: partsUsed.split(',').map((s) => s.trim()).filter(Boolean),
      traditionalReportedUses: { en: traditionalUses.trim() },
      availableResearch: { en: availableResearch.trim() || 'Pending scientific literature review.' },
      evidenceLimitations: { en: evidenceLimitations.trim() || 'Plant identification does not prove treatment effectiveness.' },
      safetyInformation: { en: safetyInfo.trim() },
      veterinaryGuidance: { en: vetGuidance.trim() || 'Does not replace qualified veterinary care or vaccination.' },
      references: references.split(';').map((s) => s.trim()).filter(Boolean),
      contributorUserId: actor?.userId ?? 'unknown',
      contributorName: actor?.fullName ?? 'Herbal Contributor',
      assignedToUserId: actor?.userId,
      reviewStatus: 'submitted',
      keywords: [commonName.toLowerCase(), scientificName.toLowerCase(), lugandaName.toLowerCase()].filter(Boolean),
      updatedAt: new Date().toISOString().slice(0, 10),
    };
    dispatch({
      type: 'add-herbal-record',
      record,
      audit: makeAudit('Herbal record submitted', `${record.commonName} (${record.scientificName}) -> submitted`),
    });
    setCommonName('');
    setScientificName('');
    setLugandaName('');
    setRunyankoleName('');
    setRutooroName('');
    setPlantDescription('');
    setPartsUsed('');
    setTraditionalUses('');
    setAvailableResearch('');
    setEvidenceLimitations('');
    setSafetyInfo('');
    setVetGuidance('');
    setReferences('');
    setError('');
    setFeedback(`${record.commonName} submitted for botanical, evidence, and safety review.`);
    selectTab('review');
  };

  const applyReviewStatus = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!reviewTarget) return;
    dispatch({
      type: 'update-herbal-status',
      recordId: reviewTarget.id,
      reviewStatus: nextStatus,
      reviewNotes: reviewNotes.trim() || undefined,
      audit: makeAudit('Herbal review status updated', `${reviewTarget.commonName} -> ${HERBAL_REVIEW_STATUS_META[nextStatus].label}`),
    });
    setFeedback(`${reviewTarget.commonName} updated to "${HERBAL_REVIEW_STATUS_META[nextStatus].label}".`);
    setReviewTarget(null);
    setReviewNotes('');
  };

  const submitResearch = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!projTitle.trim() || !projSummary.trim() || !projConsent || !projAttribution.trim() || !projBenefit.trim()) {
      setError('Complete title, summary, traditional knowledge informed consent, attribution, and benefit-sharing terms.');
      return;
    }
    const project: HerbalResearchProject = {
      id: makeRecordId('res-proj'),
      title: projTitle.trim(),
      leadName: actor?.fullName ?? 'Research Lead',
      collaborators: projCollab.split(',').map((s) => s.trim()).filter(Boolean),
      summary: projSummary.trim(),
      evidenceAttachmentRef: projAttachment.trim() || 'Protocol document pending upload',
      traditionalKnowledgeConsent: projConsent,
      confidentialityLevel: projConfidentiality,
      attributionPreference: projAttribution.trim(),
      benefitSharingAgreement: projBenefit.trim(),
      status: 'under_review',
      createdAt: new Date().toISOString().slice(0, 10),
    };
    dispatch({
      type: 'add-herbal-research',
      project,
      audit: makeAudit('Herbal research project submitted', project.title),
    });
    setProjTitle('');
    setProjSummary('');
    setProjAttachment('');
    setProjConsent(false);
    setProjAttribution('');
    setProjBenefit('');
    setError('');
    setFeedback(`Research project "${project.title}" recorded with consent & benefit-sharing terms.`);
  };

  const submitQuestion = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!farmerQuestionText.trim()) return;
    dispatch({
      type: 'ask-herbal-question',
      question: {
        id: makeRecordId('hq'),
        farmerName: `${actor?.fullName ?? state.settings.profileName} (${farmCtx.activeFarmName})`,
        question: farmerQuestionText.trim(),
        askedAt: `Today · ${currentTimeLabel()}`,
      },
      audit: makeAudit('Herbal farmer question submitted', farmerQuestionText.trim()),
    });
    setFarmerQuestionText('');
    setFeedback('Question sent to the Herbal Team queue.');
  };

  const answerQuestion = (questionId: string) => {
    const text = (replyDrafts[questionId] ?? '').trim();
    if (!text) return;
    dispatch({
      type: 'answer-herbal-question',
      questionId,
      response: text,
      respondedBy: actor?.fullName ?? 'Herbal Team',
      respondedAt: `Today · ${currentTimeLabel()}`,
      audit: makeAudit('Herbal farmer question answered', `${questionId} by ${actor?.fullName ?? 'Herbal Team'}`),
    });
    setReplyDrafts((prev) => ({ ...prev, [questionId]: '' }));
    setFeedback('Response posted to farmer question.');
  };

  const submitProduct = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const qty = Number(prodQty);
    const price = Number(prodPrice);
    if (!prodName.trim() || !prodSource.trim() || !prodBatch.trim() || !Number.isFinite(qty) || qty <= 0 || !Number.isFinite(price) || price <= 0) {
      setError('Complete product name, source, batch code, and valid positive quantity & price.');
      return;
    }
    const product: HerbalProduct = {
      id: makeRecordId('hprod'),
      name: prodName.trim(),
      category: prodCategory,
      source: prodSource.trim(),
      supplier: actor?.organizationName ?? actor?.fullName ?? 'Herbal Supplier',
      supplierUserId: actor?.userId ?? 'unknown',
      batchCode: prodBatch.trim(),
      processingMethod: prodProcessing.trim() || 'Standard botanical preparation',
      qualityEvidence: prodEvidence.trim() || 'Pending reviewer quality verification',
      regulatoryStatus: 'Unverified',
      approvedForListing: false,
      quantity: qty,
      unit: prodUnit.trim() || 'kg',
      unitPrice: price,
      inquiries: 0,
    };
    dispatch({
      type: 'add-herbal-product',
      product,
      audit: makeAudit('Herbal product submitted for review', `${product.name} (${product.batchCode})`),
    });
    setProdName('');
    setProdSource('');
    setProdBatch('');
    setProdProcessing('');
    setProdEvidence('');
    setError('');
    setFeedback(`${product.name} submitted in Unverified status awaiting reviewer approval before public marketplace listing.`);
  };

  const toggleProductApproval = (product: HerbalProduct, approved: boolean, regulatoryStatus: HerbalRegulatoryStatus) => {
    dispatch({
      type: 'approve-herbal-product',
      productId: product.id,
      approved,
      regulatoryStatus,
      audit: makeAudit('Herbal product authorization updated', `${product.name} -> ${approved ? 'Approved' : 'Unapproved'} (${regulatoryStatus})`),
    });
    setFeedback(`${product.name} updated (${regulatoryStatus}).`);
  };

  const requestMarketplaceProduct = (product: HerbalProduct) => {
    setInquiryCountMap((prev) => ({ ...prev, [product.id]: (prev[product.id] ?? 0) + 1 }));
    setFeedback(`Simulated purchase inquiry logged for "${product.name}" (Batch ${product.batchCode}). Direct fulfillment stays with ${product.supplier}.`);
  };

  const approvedCount = herbal.records.filter((r) => r.reviewStatus === 'approved_for_educational_publication').length;
  const approvedProdCount = herbal.products.filter((p) => p.approvedForListing).length;
  const activeCountryLangs = getLanguagesForCountry(state.settings.country ?? 'UG');
  const selectableLangs = Array.from(new Set([...activeCountryLangs, ...ALL_ACTIVE_LANGUAGES]));

  return (
    <div className="page-stack">
      <PageTitle
        eyebrow="FLOCKORA HERBAL NETWORK · KNOWLEDGE, PORTAL & MARKETPLACE"
        title={mode === 'farmer' ? 'Herbal & Natural Poultry Network' : 'Herbal Team Portal'}
        description="Active botanical stakeholder ecosystem uniting ethnoveterinary knowledge, scientific validation, multilingual Voice + Bird-Photo AI assistance, and traceable herbal products."
        action={
          <div className="row-actions">
            <Dropdown
              size="small"
              aria-label="Herbal Network language selector"
              value={`${langMeta.label} (${langMeta.nativeName})`}
              selectedOptions={[language]}
              onOptionSelect={(_, d) => {
                if (isSupportedLanguage(d.optionValue)) {
                  dispatch({ type: 'update-settings', settings: { language: d.optionValue } });
                }
              }}
            >
              {selectableLangs.map((code) => (
                <Option key={code} value={code} text={`${LANGUAGE_METADATA[code].label} (${LANGUAGE_METADATA[code].nativeName})`}>
                  {LANGUAGE_METADATA[code].label} ({LANGUAGE_METADATA[code].nativeName})
                </Option>
              ))}
            </Dropdown>
            <Badge appearance="tint" color="success" icon={<LeafTwoRegular />}>
              {approvedCount} Approved Herbs · {approvedProdCount} Verified Products
            </Badge>
          </div>
        }
      />

      <HeroPanel
        eyebrow="ETHNOBOTANICAL COLLABORATION · EVIDENCE & SAFETY FIRST"
        title="Active herbal stewardship with scientific accountability."
        description="Plant identification is never treated as proof of treatment effectiveness. Only records approved for educational publication appear in farmer guidance, Herbal AI Assistant, and LocalVoice."
        heroImage="images/herbal-mortar.jpg"
        statusLabel={`${approvedCount} Approved Herbs`}
        statusDetail={`${approvedProdCount} approved products · ${farmCtx.contextSummary}`}
        primaryAction={
          <Button appearance="primary" icon={<LocalLanguageRegular />} onClick={() => selectTab('assistant')}>
            Ask Herbal AI (Voice &amp; Photo)
          </Button>
        }
        secondaryAction={
          <Button appearance="secondary" icon={<ShoppingBagRegular />} onClick={() => selectTab('products')}>
            Explore Marketplace
          </Button>
        }
      />

      {/* 3 Interconnected Ecosystem Pillars */}
      <section className="hn-pillar-strip" aria-label="Three connected Herbal Network areas">
        <button
          type="button"
          className={activePillar === 'knowledge' ? 'hn-pillar-card hn-pillar-card--active' : 'hn-pillar-card'}
          onClick={() => selectTab('repository')}
        >
          <div>
            <strong style={{ display: 'block', fontSize: 14 }}>1. Knowledge &amp; Research</strong>
            <span style={{ fontSize: 12, opacity: 0.88 }}>
              Herbal Library, Plant ID, Voice/Image AI &amp; Trials
            </span>
          </div>
          <BookOpenRegular style={{ fontSize: 22 }} />
        </button>

        <button
          type="button"
          className={activePillar === 'portal' ? 'hn-pillar-card hn-pillar-card--active' : 'hn-pillar-card'}
          onClick={() => selectTab(mode === 'portal' ? 'dashboard' : 'questions')}
        >
          <div>
            <strong style={{ display: 'block', fontSize: 14 }}>2. Herbal Team Portal</strong>
            <span style={{ fontSize: 12, opacity: 0.88 }}>
              Practitioner Profiles, Consultations &amp; 8-Stage Review
            </span>
          </div>
          <PeopleCommunityRegular style={{ fontSize: 22 }} />
        </button>

        <button
          type="button"
          className={activePillar === 'marketplace' ? 'hn-pillar-card hn-pillar-card--active' : 'hn-pillar-card'}
          onClick={() => selectTab('products')}
        >
          <div>
            <strong style={{ display: 'block', fontSize: 14 }}>3. Herbal Marketplace</strong>
            <span style={{ fontSize: 12, opacity: 0.88 }}>
              Verified Botanicals, Batch Traceability &amp; Buyer Demand
            </span>
          </div>
          <ShoppingBagRegular style={{ fontSize: 22 }} />
        </button>
      </section>

      <MessageBar intent="warning">
        <WarningRegular />
        <MessageBarBody>
          <MessageBarTitle>Scientific &amp; Veterinary Safeguard</MessageBarTitle>
          Traditional uses are strictly distinguished from scientifically validated evidence. Unverified treatment claims and dosages are prohibited, and herbal records never replace qualified veterinary diagnosis or vaccination.
        </MessageBarBody>
      </MessageBar>

      {error ? <FormError>{error}</FormError> : null}
      {feedback ? <div className="inline-success" role="status">{feedback}</div> : null}

      <Card className="content-card">
        <div className="panel-color-bar panel-color-bar--purple">
          <span>FLOCKORA Herbal Knowledge, Team &amp; Marketplace Workspace</span>
          <Badge appearance="filled" color="success">{visibleRecords.length} records · {langMeta.label}</Badge>
        </div>
        <TabList
          selectedValue={activeTab}
          onTabSelect={(_, d) => selectTab(d.value as HerbalTab)}
          className="page-tabs"
          style={{ flexWrap: 'wrap' }}
        >
          {mode === 'portal' ? <Tab value="dashboard" icon={<LeafTwoRegular />}>Herbal Dashboard</Tab> : null}
          <Tab value="repository" icon={<BookOpenRegular />}>Knowledge Repository <Badge appearance="tint">{visibleRecords.length}</Badge></Tab>
          <Tab value="assistant" icon={<LocalLanguageRegular />}>Herbal AI Assistant</Tab>
          <Tab value="identify" icon={<CameraRegular />}>Herb Identification</Tab>
          {canSubmitHerb ? <Tab value="submit" icon={<AddRegular />}>Submit Herb Info</Tab> : null}
          {(canViewResearch || mode === 'portal') ? <Tab value="research" icon={<PeopleCommunityRegular />}>Research Projects <Badge appearance="tint">{herbal.researchProjects.length}</Badge></Tab> : null}
          <Tab value="products" icon={<ShoppingBagRegular />}>Product Management <Badge appearance="tint">{visibleProducts.length}</Badge></Tab>
          <Tab value="questions" icon={<ClipboardTaskRegular />}>Farmer Questions <Badge appearance="tint">{herbal.farmerQuestions.length}</Badge></Tab>
          {(canSubmitHerb || canReviewHerb) ? <Tab value="review" icon={<ShieldCheckmarkRegular />}>Review Status</Tab> : null}
          {(canSubmitHerb || canReviewHerb) ? <Tab value="history" icon={<HistoryRegular />}>Contribution History</Tab> : null}
        </TabList>

        {/* TAB 1: HERBAL TEAM PORTAL DASHBOARD (#1) */}
        {activeTab === 'dashboard' ? (
          <div className="page-stack" style={{ marginTop: 14 }}>
            <div className="metric-grid metric-grid--compact">
              <MetricTile label="Approved Educational Herbs" value={String(approvedCount)} icon={<CheckmarkRegular />} />
              <MetricTile label="Pending Review Records" value={String(herbal.records.filter((r) => r.reviewStatus !== 'approved_for_educational_publication' && r.reviewStatus !== 'withdrawn').length)} icon={<ShieldCheckmarkRegular />} accent />
              <MetricTile label="Active Research Projects" value={String(herbal.researchProjects.length)} icon={<PeopleCommunityRegular />} />
              <MetricTile label="Open Farmer Questions" value={String(herbal.farmerQuestions.filter((q) => !q.response).length)} icon={<ClipboardTaskRegular />} />
            </div>

            <Card className="content-card">
              <CardHeader
                header={<SectionHeading title="Registered Herbal Practitioners & Collectives" icon={<PeopleCommunityRegular />} />}
                description="Authorized herbal teams contributing verified ethnobotanical knowledge and traceable inputs."
              />
              <div className="record-list">
                {herbal.profiles.map((prof) => (
                  <Card key={prof.id} className="record-row">
                    <div className="record-row__main">
                      <strong>{prof.name} · {prof.collective}</strong>
                      <Caption1>Region: {prof.region} · Specialty: {prof.specialty}</Caption1>
                    </div>
                    <Badge appearance="tint" color={prof.charterAccepted ? 'success' : 'warning'}>
                      {prof.charterAccepted ? 'Charter Accepted' : 'Pending Charter'}
                    </Badge>
                  </Card>
                ))}
              </div>
            </Card>

            {canSubmitHerb ? (
              <Card className="content-card">
                <CardHeader
                  header={<SectionHeading title="Herbal Team Profile Registration" icon={<LeafTwoRegular />} />}
                  description="Register or update your herbal practitioner profile and collective attribution details."
                />
                <form className="page-form" onSubmit={saveProfile}>
                  <Field label="Collective / Organization" required><Input value={collective} onChange={(_, d) => setCollective(d.value)} placeholder="e.g. Central Uganda Herbal Practitioners" /></Field>
                  <Field label="Service Region" required><Input value={region} onChange={(_, d) => setRegion(d.value)} placeholder="e.g. Wakiso & Mukono" /></Field>
                  <Field label="Botanical / Poultry Specialty" required><Input value={specialty} onChange={(_, d) => setSpecialty(d.value)} placeholder="e.g. Leaf preparation & ethnoveterinary documentation" /></Field>
                  <Checkbox
                    checked={charterAccepted}
                    onChange={(_, d) => setCharterAccepted(d.checked === true)}
                    label="I acknowledge FLOCKORA evidence standards, safety disclaimers, and benefit-sharing attribution terms."
                  />
                  <Button type="submit" appearance="primary">Save Herbal Profile</Button>
                </form>
              </Card>
            ) : null}
          </div>
        ) : null}

        {/* TAB 2: MULTILINGUAL VOICE + BIRD IMAGE HERBAL AI ASSISTANT (#11) */}
        {activeTab === 'assistant' ? (
          <div className="hn-assistant-shell" style={{ marginTop: 14 }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
              <div>
                <Title3 style={{ margin: 0 }}>Herbal AI Assistant (Local Language, Voice &amp; Bird Image)</Title3>
                <Caption1>
                  Explain the bird’s condition by text or voice in <strong>{langMeta.label} ({langMeta.nativeName})</strong>, or upload a photo of the bird to retrieve strictly approved, evidence-separated herbal guidance.
                </Caption1>
              </div>
              {navigate ? (
                <Button size="small" appearance="outline" onClick={() => navigate('/localvoice?tab=herbal')}>
                  Open Full LocalVoice Hub
                </Button>
              ) : null}
            </div>

            <form className="page-form" onSubmit={handleRunHerbalAssistant}>
              <Field label={`Describe the bird's condition in ${langMeta.label} (${langMeta.nativeName})`}>
                <Textarea
                  value={assistantQuery}
                  onChange={(_, d) => setAssistantQuery(d.value)}
                  placeholder="e.g. Watery droppings and low appetite in House 1, or ask in Luganda (okunywa amazzi ga kigaji / emmere ya moringa)..."
                />
              </Field>

              <div className="filters-row" style={{ alignItems: 'end' }}>
                <Field label="Upload photo of bird (optional visual inspection)">
                  <input
                    type="file"
                    accept="image/*"
                    aria-label="Upload bird image for herbal consultation"
                    onChange={(e) => void handleBirdPhotoSelected(e.target.files?.[0] ?? null)}
                  />
                </Field>
                <div className="row-actions">
                  <Button
                    type="button"
                    appearance="secondary"
                    icon={<MicRegular />}
                    onClick={handleAssistantVoiceInput}
                  >
                    {assistantListening ? 'Listening…' : `Voice Input (${langMeta.label})`}
                  </Button>
                  <Button type="submit" appearance="primary" disabled={assistantBusy} icon={<LeafTwoRegular />}>
                    {assistantBusy ? 'Inspecting Bird Image…' : 'Recommend Approved Herbs'}
                  </Button>
                </div>
              </div>
            </form>

            {assistantBirdPreview ? (
              <Card className="content-card" style={{ padding: 12 }}>
                <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', alignItems: 'center' }}>
                  <img
                    src={assistantBirdPreview}
                    alt="Uploaded bird inspection preview"
                    style={{ width: 140, height: 100, objectFit: 'cover', borderRadius: 10, border: '1px solid #cbd5e1' }}
                  />
                  <div style={{ flex: 1, minWidth: 220 }}>
                    <strong>Uploaded Bird Image Context</strong>
                    <Body1 style={{ marginTop: 4 }}>{assistantBirdInspection?.visualNote}</Body1>
                  </div>
                </div>
              </Card>
            ) : null}

            {assistantResponse ? (
              <div className="page-stack">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                  <Badge appearance="filled" color="success">
                    Active Language: {assistantResponse.languageLabel}
                  </Badge>
                  <Button
                    size="small"
                    appearance="outline"
                    icon={<Speaker2Regular />}
                    onClick={() => speakTextInLanguage(assistantResponse.spokenScript)}
                  >
                    Listen in {langMeta.label}
                  </Button>
                </div>

                {assistantResponse.urgentVetWarning ? (
                  <MessageBar intent="error">
                    <HeartPulseRegular />
                    <MessageBarBody>
                      <MessageBarTitle>Urgent Veterinary Escalation Required</MessageBarTitle>
                      {assistantResponse.urgentVetWarning}
                    </MessageBarBody>
                  </MessageBar>
                ) : null}

                {assistantResponse.matches.map((match) => (
                  <Card key={match.record.id} className="content-card">
                    <div className="row-title">
                      <Title3>{match.localName} — <em>{match.record.scientificName}</em></Title3>
                      <Badge appearance="tint" color="success">Approved Educational Record</Badge>
                    </div>
                    <Caption1>{match.matchReason}</Caption1>
                    <div className="hn-knowledge-trio" style={{ marginTop: 8 }}>
                      <div className="hn-trio-tile hn-trio-tile--traditional">
                        <strong>Traditional Reported Use</strong>
                        <Body1>{match.traditionalSummary}</Body1>
                      </div>
                      <div className="hn-trio-tile hn-trio-tile--science">
                        <strong>Scientific Evidence &amp; Limitations</strong>
                        <Body1>{match.scientificSummary}</Body1>
                        <Caption1>{match.evidenceLimitations}</Caption1>
                      </div>
                      <div className="hn-trio-tile hn-trio-tile--safety">
                        <strong>Safety &amp; Veterinary Guidance</strong>
                        <Body1>{match.safetyNote}</Body1>
                        <Caption1>{match.vetGuidance}</Caption1>
                      </div>
                    </div>
                  </Card>
                ))}

                <Caption1>{assistantResponse.generalDisclaimer}</Caption1>
              </div>
            ) : null}
          </div>
        ) : null}

        {/* TAB 3: HERBAL KNOWLEDGE LIBRARY (#2, #10) */}
        {activeTab === 'repository' ? (
          <div className="page-stack" style={{ marginTop: 14 }}>
            <div className="hn-knowledge-trio" aria-label="Evidence classification guide">
              <div className="hn-trio-tile hn-trio-tile--traditional">
                <strong>1. Traditional Reported Uses</strong>
                <Caption1>Documented community and smallholder ethnobotanical observations.</Caption1>
              </div>
              <div className="hn-trio-tile hn-trio-tile--science">
                <strong>2. Scientific Evidence &amp; Limits</strong>
                <Caption1>Peer-reviewed findings separated from unproven cure or dosage claims.</Caption1>
              </div>
              <div className="hn-trio-tile hn-trio-tile--safety">
                <strong>3. LocalVoice &amp; Offline Access</strong>
                <Caption1>
                  {langMeta.label} ({langMeta.nativeName}) · {backendHealth?.reachable ? `Huawei Cloud (${backendHealth.obs_mode === 'huawei_obs' ? 'OBS' : 'Local'})` : (obsStatus?.modeLabel ?? 'Offline Pack Ready')}
                </Caption1>
              </div>
            </div>

            {/* Connected Page 2 Disease Signals + Offline Download Bar */}
            <Card className="content-card" style={{ background: '#f8fafc', border: '1px solid #cbd5e1' }}>
              <div className="split-row wrap-row">
                <div>
                  <strong>Connected Page 2 Disease Context &amp; Offline Knowledge Pack</strong>
                  <Caption1 style={{ display: 'block', marginTop: 2 }}>
                    Active alerts from Disease Surveillance: {page2DiseaseAlerts.map((d) => `${SYMPTOM_CATEGORY_LABELS[d.symptomCategory]}`).join(' · ')}
                  </Caption1>
                  {offlinePackSavedAt ? (
                    <Caption1 style={{ display: 'block', marginTop: 2, color: '#166534', fontWeight: 600 }}>
                      Saved Offline ({offlinePackSavedAt}) — available without internet connection.
                    </Caption1>
                  ) : null}
                </div>
                <div className="row-actions">
                  <Button size="small" appearance="primary" onClick={handleSaveOfflineHerbalPack}>
                    {offlinePackSavedAt ? 'Update Offline Pack' : 'Save Offline Knowledge Pack'}
                  </Button>
                  {navigate ? (
                    <Button size="small" appearance="outline" onClick={() => navigate('/disease-intelligence')}>
                      Open Page 2 Surveillance →
                    </Button>
                  ) : null}
                </div>
              </div>
            </Card>

            {/* Botanical Image Gallery & Searchable Category/Region Controls */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 10 }} aria-label="Verified Herb Image Gallery">
              {visibleRecords.filter((r) => r.imageUrl).map((gal) => (
                <button
                  key={`gal-${gal.id}`}
                  type="button"
                  onClick={() => setRepoSearch(gal.commonName.split('/')[0]!.trim())}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 10,
                    padding: 8,
                    borderRadius: 10,
                    border: '1px solid #dbe5de',
                    background: '#ffffff',
                    cursor: 'pointer',
                    textAlign: 'left',
                  }}
                >
                  <img
                    src={assetUrl(gal.imageUrl || 'images/card-herbs.jpg')}
                    alt={`${gal.commonName} (${gal.scientificName})`}
                    style={{ width: 44, height: 44, borderRadius: 8, objectFit: 'cover', flexShrink: 0 }}
                  />
                  <div style={{ minWidth: 0 }}>
                    <strong style={{ display: 'block', fontSize: 12.5 }}>{gal.localNames[language] || gal.commonName}</strong>
                    <small style={{ display: 'block', fontSize: 11, color: '#475569' }}><em>{gal.scientificName}</em></small>
                  </div>
                </button>
              ))}
            </div>

            <div className="filters-row" style={{ alignItems: 'end' }}>
              <Field label="Search herbs, scientific names, parts or uses">
                <Input
                  value={repoSearch}
                  onChange={(_, d) => setRepoSearch(d.value)}
                  placeholder="e.g. Kigaji, Azadirachta indica, Moringa, leaves..."
                />
              </Field>
              <Field label="Herb Category">
                <Dropdown
                  aria-label="Filter herbs by category"
                  value={
                    repoCategory === 'all'
                      ? 'All Categories'
                      : repoCategory === 'digestive'
                        ? 'Gut & Digestive Support'
                        : repoCategory === 'biosecurity'
                          ? 'Biosecurity & Sanitation'
                          : 'Nutritional Leaf Supplement'
                  }
                  selectedOptions={[repoCategory]}
                  onOptionSelect={(_, d) => {
                    if (d.optionValue) setRepoCategory(d.optionValue as typeof repoCategory);
                  }}
                >
                  <Option value="all" text="All Categories">All Categories</Option>
                  <Option value="digestive" text="Gut & Digestive Support">Gut &amp; Digestive Support</Option>
                  <Option value="biosecurity" text="Biosecurity & Sanitation">Biosecurity &amp; Sanitation</Option>
                  <Option value="nutrition" text="Nutritional Leaf Supplement">Nutritional Leaf Supplement</Option>
                </Dropdown>
              </Field>
              <Field label="Availability Region">
                <Dropdown
                  aria-label="Filter herbs by availability region"
                  value={
                    repoRegion === 'all'
                      ? 'All Regions'
                      : repoRegion === 'Fort Portal'
                        ? 'Fort Portal (Kabarole) & Western'
                        : 'Wakiso & Kampala'
                  }
                  selectedOptions={[repoRegion]}
                  onOptionSelect={(_, d) => {
                    if (d.optionValue) setRepoRegion(d.optionValue as typeof repoRegion);
                  }}
                >
                  <Option value="all" text="All Regions">All Regions</Option>
                  <Option value="Fort Portal" text="Fort Portal (Kabarole) & Western">Fort Portal (Kabarole) &amp; Western</Option>
                  <Option value="Wakiso" text="Wakiso & Kampala">Wakiso &amp; Kampala</Option>
                </Dropdown>
              </Field>
            </div>

            <div className="record-list" aria-label="Filtered herbal knowledge results">
              {filteredRepositoryRecords.map((rec) => {
                const statusMeta = HERBAL_REVIEW_STATUS_META[rec.reviewStatus];
                const isScientificSupport =
                  rec.reviewStatus === 'approved_for_educational_publication' &&
                  rec.scientificValidationLevel !== 'traditional_requires_research';
                const localizedTrad = resolveLocalizedText(language, rec.traditionalReportedUses).text;
                const localizedSafety = resolveLocalizedText(language, rec.safetyInformation).text;
                const localizedVet = resolveLocalizedText(language, rec.veterinaryGuidance).text;
                return (
                  <Card key={rec.id} className="content-card">
                    <div className="row-title">
                      <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
                        <img
                          src={assetUrl(rec.imageUrl || 'images/card-herbs.jpg')}
                          alt={`${rec.commonName} (${rec.scientificName})`}
                          style={{ width: 64, height: 64, borderRadius: 12, objectFit: 'cover', flexShrink: 0 }}
                        />
                        <div>
                          <Title3>{rec.commonName} (<em>{rec.scientificName}</em>)</Title3>
                          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 4 }}>
                            <Badge appearance="filled" color={isScientificSupport ? 'success' : 'warning'} style={{ height: 'auto', padding: '2px 8px' }}>
                              {isScientificSupport ? 'Scientifically Supported Educational Reference' : 'Traditional Practice — Requires Research'}
                            </Badge>
                            <Badge appearance="tint" color="informative">
                              {rec.availabilityRegion ?? 'Wakiso & Kampala'} · {rec.availabilityStatus ?? 'Locally available'}
                            </Badge>
                          </div>
                        </div>
                      </div>
                      <div className="row-actions">
                        <Button
                          size="small"
                          appearance="outline"
                          icon={<Speaker2Regular />}
                          onClick={() => speakTextInLanguage(`${rec.commonName}. ${localizedTrad} ${localizedSafety} ${localizedVet}`)}
                        >
                          Listen ({langMeta.label})
                        </Button>
                        <Badge appearance="tint" color={statusMeta.color}>{statusMeta.label}</Badge>
                      </div>
                    </div>
                    <Caption1>
                      Local names: EN={rec.localNames.en ?? '—'} · LG={rec.localNames.lg ?? '—'} · NYN={rec.localNames.nyn ?? '—'} · TTJ={rec.localNames.ttj ?? '—'}
                    </Caption1>
                    <Caption1>
                      Contributor: {rec.contributorName} · Parts &amp; prep focus: {rec.plantPartsUsed.join(', ') || 'Not specified'} · Updated {rec.updatedAt}
                    </Caption1>
                    <Body1 style={{ marginTop: 6 }}><strong>Plant description:</strong> {rec.plantDescription}</Body1>
                    <div className="hn-knowledge-trio" style={{ marginTop: 8 }}>
                      <div className="hn-trio-tile hn-trio-tile--traditional">
                        <strong>Traditional Application</strong>
                        <Body1>{localizedTrad}</Body1>
                      </div>
                      <div className="hn-trio-tile hn-trio-tile--science">
                        <strong>Research &amp; Limitations</strong>
                        <Body1>{resolveLocalizedText(language, rec.availableResearch).text}</Body1>
                        <Caption1>{resolveLocalizedText(language, rec.evidenceLimitations).text}</Caption1>
                      </div>
                      <div className="hn-trio-tile hn-trio-tile--safety">
                        <strong>Safety &amp; Vet Guidance</strong>
                        <Body1>{localizedSafety}</Body1>
                        <Caption1>{localizedVet}</Caption1>
                      </div>
                    </div>
                    {rec.references.length > 0 ? <Caption1 style={{ marginTop: 6 }}>References: {rec.references.join(' | ')}</Caption1> : null}
                    {rec.reviewNotes ? <Caption1>Reviewer note: {rec.reviewNotes}</Caption1> : null}
                    {canReviewHerb ? (
                      <div className="hero-actions" style={{ marginTop: 8 }}>
                        <Button
                          size="small"
                          appearance="primary"
                          onClick={() => {
                            setReviewTarget(rec);
                            setNextStatus(rec.reviewStatus);
                            setReviewNotes(rec.reviewNotes ?? '');
                          }}
                        >
                          Update Review Status
                        </Button>
                      </div>
                    ) : null}
                  </Card>
                );
              })}
            </div>

            {/* Approved Herbal Suppliers, Researchers & Veterinary Experts Directory */}
            <Card className="content-card" style={{ background: '#f6fcf8', border: '1px solid #cce3d3' }}>
              <strong>Connected Herbal Suppliers, Research Institutions &amp; Veterinary Reviewers</strong>
              <Caption1 style={{ display: 'block', marginTop: 4 }}>
                Suppliers: {herbal.profiles.map((p) => `${p.name} (${p.region})`).join(' · ')} ·
                Research Leads: Makerere University Animal Science, UNCRI, Mountains of the Moon University (Fort Portal) ·
                Veterinary Review: Dr. Sarah Kigozi (Reg. UG-VET-0442)
              </Caption1>
            </Card>
          </div>
        ) : null}

        {/* TAB 4: HERB IDENTIFICATION UPLOAD (#3) */}
        {activeTab === 'identify' ? (
          <div className="page-stack" style={{ marginTop: 14 }}>
            <CardHeader
              header={<SectionHeading title="Botanical Specimen Identification Upload" icon={<CameraRegular />} />}
              description="Upload a clear leaf, root, or bark photo for botanical assessment by the Herbal Team. Identification alone does not validate veterinary efficacy."
            />
            <form className="page-form" onSubmit={submitHerbIdentification}>
              <div className="filters-row">
                <Field label="Candidate plant / common name" required>
                  <Input value={idCommonGuess} onChange={(_, d) => setIdCommonGuess(d.value)} placeholder="e.g. Kigaji / Bitter leaf" />
                </Field>
                <Field label={`Local name in ${langMeta.label}`}>
                  <Input value={idLocalName} onChange={(_, d) => setIdLocalName(d.value)} placeholder="Enter local community name" />
                </Field>
              </div>
              <Field label="Plant image (leaf, flower, stem, or dried sample)">
                <input
                  type="file"
                  accept="image/*"
                  aria-label="Upload plant image for identification"
                  onChange={(e) => void handleIdentifyPhotoUpload(e.target.files?.[0] ?? null)}
                />
              </Field>
              {idPlantPhoto ? (
                <img
                  src={idPlantPhoto}
                  alt="Plant specimen preview"
                  style={{ width: 180, height: 130, objectFit: 'cover', borderRadius: 12, border: '1px solid #cbd5e1' }}
                />
              ) : null}
              <Field label="Observed morphological traits & harvest area" required>
                <Textarea value={idMorphology} onChange={(_, d) => setIdMorphology(d.value)} placeholder="Describe leaf shape, sap color, aroma, height, and where harvested..." />
              </Field>
              <Button type="submit" appearance="primary" icon={<CameraRegular />}>
                Submit Plant for Identification Assessment
              </Button>
            </form>
          </div>
        ) : null}

        {activeTab === 'submit' && canSubmitHerb ? (
          <form className="page-form" style={{ marginTop: 14 }} onSubmit={submitHerbRecord}>
            <CardHeader header={<SectionHeading title="Submit Herbal Knowledge Record" icon={<AddRegular />} />} description="New submissions enter 'Submitted' status and must pass identification, evidence, and safety review before publication." />
            <Field label="Common name" required><Input value={commonName} onChange={(_, d) => setCommonName(d.value)} placeholder="e.g. Pawpaw leaf" /></Field>
            <Field label="Scientific name" required><Input value={scientificName} onChange={(_, d) => setScientificName(d.value)} placeholder="e.g. Carica papaya" /></Field>
            <div className="filters-row">
              <Field label="Luganda name"><Input value={lugandaName} onChange={(_, d) => setLugandaName(d.value)} /></Field>
              <Field label="Runyankole name"><Input value={runyankoleName} onChange={(_, d) => setRunyankoleName(d.value)} /></Field>
              <Field label="Rutooro name"><Input value={rutooroName} onChange={(_, d) => setRutooroName(d.value)} /></Field>
            </div>
            <Field label="Plant description" required><Textarea value={plantDescription} onChange={(_, d) => setPlantDescription(d.value)} /></Field>
            <Field label="Plant parts traditionally used (comma-separated)"><Input value={partsUsed} onChange={(_, d) => setPartsUsed(d.value)} placeholder="Leaves, seeds" /></Field>
            <Field label="Traditional reported poultry applications" required><Textarea value={traditionalUses} onChange={(_, d) => setTraditionalUses(d.value)} /></Field>
            <Field label="Available research"><Textarea value={availableResearch} onChange={(_, d) => setAvailableResearch(d.value)} /></Field>
            <Field label="Evidence limitations"><Textarea value={evidenceLimitations} onChange={(_, d) => setEvidenceLimitations(d.value)} /></Field>
            <Field label="Safety considerations" required><Textarea value={safetyInfo} onChange={(_, d) => setSafetyInfo(d.value)} /></Field>
            <Field label="Veterinary guidance"><Textarea value={vetGuidance} onChange={(_, d) => setVetGuidance(d.value)} /></Field>
            <Field label="References (semicolon-separated)"><Input value={references} onChange={(_, d) => setReferences(d.value)} /></Field>
            <Button type="submit" appearance="primary" icon={<AddRegular />}>Submit Herbal Record</Button>
          </form>
        ) : null}

        {activeTab === 'research' ? (
          <div className="page-stack" style={{ marginTop: 14 }}>
            <CardHeader
              header={<SectionHeading title="Herbal Research Network" icon={<PeopleCommunityRegular />} />}
              description="Collaborative projects across local herb teams, universities, veterinary professionals, laboratories, and development organizations."
            />
            {herbal.researchProjects.map((proj) => (
              <Card key={proj.id} className="content-card">
                <div className="row-title">
                  <Title3>{proj.title}</Title3>
                  <Badge appearance="tint" color={proj.status === 'approved_publication' ? 'success' : 'informative'}>{proj.status.replace('_', ' ')}</Badge>
                </div>
                <Caption1>Lead: {proj.leadName} · Collaborators: {proj.collaborators.join(', ')}</Caption1>
                <Body1 style={{ marginTop: 6 }}>{proj.summary}</Body1>
                <Caption1>Evidence ref: {proj.evidenceAttachmentRef} · Confidentiality: {proj.confidentialityLevel}</Caption1>
                <Caption1>Attribution: {proj.attributionPreference}</Caption1>
                <Caption1>Benefit-sharing: {proj.benefitSharingAgreement}</Caption1>
                <Badge appearance="outline" style={{ marginTop: 6 }}>
                  {proj.traditionalKnowledgeConsent ? 'Informed consent verified' : 'Consent pending'}
                </Badge>
              </Card>
            ))}

            {canCreateResearch ? (
              <Card className="content-card">
                <Title3>Propose Collaborative Research Project</Title3>
                <form className="page-form" style={{ marginTop: 10 }} onSubmit={submitResearch}>
                  <Field label="Project title" required><Input value={projTitle} onChange={(_, d) => setProjTitle(d.value)} /></Field>
                  <Field label="Collaborating institutions (comma-separated)"><Input value={projCollab} onChange={(_, d) => setProjCollab(d.value)} /></Field>
                  <Field label="Research summary & methodology" required><Textarea value={projSummary} onChange={(_, d) => setProjSummary(d.value)} /></Field>
                  <Field label="Evidence / protocol document reference"><Input value={projAttachment} onChange={(_, d) => setProjAttachment(d.value)} placeholder="e.g. Lab-Report-2026.pdf" /></Field>
                  <Field label="Confidentiality level">
                    <Dropdown
                      value={projConfidentiality}
                      selectedOptions={[projConfidentiality]}
                      onOptionSelect={(_, d) => setProjConfidentiality((d.optionValue as HerbalResearchProject['confidentialityLevel']) ?? 'consortium')}
                    >
                      <Option value="restricted" text="Restricted">Restricted</Option>
                      <Option value="consortium" text="Consortium">Consortium</Option>
                      <Option value="public_summary" text="Public summary">Public summary</Option>
                    </Dropdown>
                  </Field>
                  <Field label="Traditional knowledge attribution preference" required><Input value={projAttribution} onChange={(_, d) => setProjAttribution(d.value)} /></Field>
                  <Field label="Agreed benefit-sharing arrangement" required><Textarea value={projBenefit} onChange={(_, d) => setProjBenefit(d.value)} /></Field>
                  <Checkbox
                    checked={projConsent}
                    onChange={(_, d) => setProjConsent(d.checked === true)}
                    label="Traditional knowledge ownership and informed consent confirmed with contributing herbal team."
                  />
                  <Button type="submit" appearance="primary">Submit Research Project</Button>
                </form>
              </Card>
            ) : null}
          </div>
        ) : null}

        {/* TAB 7: e-CHARAK-INSPIRED HERBAL MARKETPLACE & TRACEABILITY (#5, #9) */}
        {activeTab === 'products' ? (
          <div className="page-stack" style={{ marginTop: 14 }}>
            <CardHeader
              header={<SectionHeading title="Herbal Marketplace & Batch Traceability" icon={<ShoppingBagRegular />} />}
              description="Verified raw botanicals and processed materials with source plot, supplier, batch code, processing method, and regulatory status."
            />

            <div className="hn-showcase-grid" aria-label="Verified botanical products showcase">
              <div className="hn-highlight-banner">
                <Badge appearance="filled" color="warning">e-Botanical Exchange</Badge>
                <strong style={{ fontSize: 17 }}>Latest Verified Items</strong>
                <span style={{ fontSize: 12.5, opacity: 0.92 }}>
                  {approvedProdCount} reviewer-approved botanical listings with full farm-to-coop batch traceability.
                </span>
                <button type="button" className="hn-view-pill" onClick={() => selectTab('questions')}>
                  Post Buyer Request →
                </button>
              </div>

              {visibleProducts.map((prod) => (
                <article key={prod.id} className="hn-product-card">
                  <img
                    src={assetUrl(prod.category === 'raw_botanical' ? 'images/card-herbs.jpg' : 'images/herbal-mortar.jpg')}
                    alt={prod.name}
                    className="hn-product-thumb"
                  />
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                    <Badge appearance="tint" color={prod.approvedForListing ? 'success' : 'warning'}>
                      {prod.approvedForListing ? prod.regulatoryStatus : 'Unverified / Pending review'}
                    </Badge>
                    <Caption1>Batch {prod.batchCode}</Caption1>
                  </div>
                  <strong style={{ fontSize: 13.5, color: '#102619' }}>{prod.name}</strong>
                  <Caption1>Source: {prod.source} · Supplier: {prod.supplier}</Caption1>
                  <strong style={{ fontSize: 14, color: '#15803d' }}>
                    UGX {prod.unitPrice.toLocaleString()} / {prod.unit} ({prod.quantity} avail)
                  </strong>

                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 4 }}>
                    <button type="button" className="hn-view-pill" onClick={() => setTraceProduct(prod)}>
                      View Traceability
                    </button>
                    {prod.approvedForListing ? (
                      <Button size="small" appearance="primary" onClick={() => requestMarketplaceProduct(prod)}>
                        Request ({inquiryCountMap[prod.id] ?? 0})
                      </Button>
                    ) : null}
                    {canApproveProduct ? (
                      prod.approvedForListing ? (
                        <Button size="small" appearance="secondary" onClick={() => toggleProductApproval(prod, false, 'Unverified')}>
                          Withdraw approval
                        </Button>
                      ) : (
                        <Button
                          size="small"
                          appearance="primary"
                          onClick={() =>
                            toggleProductApproval(
                              prod,
                              true,
                              prod.category === 'approved_veterinary_herbal' ? 'Approved veterinary herbal' : 'Safety & quality reviewed',
                            )
                          }
                        >
                          Approve Listing
                        </Button>
                      )
                    ) : null}
                  </div>
                </article>
              ))}
            </div>

            {canCreateProduct ? (
              <Card className="content-card">
                <Title3>Submit Herbal Product for Review</Title3>
                <form className="page-form" style={{ marginTop: 10 }} onSubmit={submitProduct}>
                  <Field label="Product name" required><Input value={prodName} onChange={(_, d) => setProdName(d.value)} /></Field>
                  <Field label="Category">
                    <Dropdown
                      value={PRODUCT_CATEGORY_LABELS[prodCategory]}
                      selectedOptions={[prodCategory]}
                      onOptionSelect={(_, d) => setProdCategory((d.optionValue as HerbalProductCategory) ?? 'processed_botanical')}
                    >
                      {(Object.keys(PRODUCT_CATEGORY_LABELS) as HerbalProductCategory[]).map((cat) => (
                        <Option key={cat} value={cat} text={PRODUCT_CATEGORY_LABELS[cat]}>
                          {PRODUCT_CATEGORY_LABELS[cat]}
                        </Option>
                      ))}
                    </Dropdown>
                  </Field>
                  <div className="filters-row">
                    <Field label="Botanical source" required><Input value={prodSource} onChange={(_, d) => setProdSource(d.value)} /></Field>
                    <Field label="Batch code" required><Input value={prodBatch} onChange={(_, d) => setProdBatch(d.value)} /></Field>
                  </div>
                  <Field label="Processing method"><Input value={prodProcessing} onChange={(_, d) => setProdProcessing(d.value)} /></Field>
                  <Field label="Quality evidence"><Input value={prodEvidence} onChange={(_, d) => setProdEvidence(d.value)} /></Field>
                  <div className="filters-row">
                    <Field label="Quantity" required><Input type="number" min={1} value={prodQty} onChange={(_, d) => setProdQty(d.value)} /></Field>
                    <Field label="Unit" required><Input value={prodUnit} onChange={(_, d) => setProdUnit(d.value)} /></Field>
                    <Field label="Unit Price (UGX)" required><Input type="number" min={1} value={prodPrice} onChange={(_, d) => setProdPrice(d.value)} /></Field>
                  </div>
                  <Button type="submit" appearance="primary">Submit Product for Review</Button>
                </form>
              </Card>
            ) : null}
          </div>
        ) : null}

        {activeTab === 'questions' ? (
          <div className="page-stack" style={{ marginTop: 14 }}>
            <form className="page-form" onSubmit={submitQuestion}>
              <Field label={`Ask the Herbal Team (${farmCtx.activeFarmName})`}>
                <Textarea value={farmerQuestionText} onChange={(_, d) => setFarmerQuestionText(d.value)} placeholder="Ask about plant identification, drying, storage, or safety..." />
              </Field>
              <Button type="submit" appearance="primary">Submit Question</Button>
            </form>
            <div className="record-list">
              {herbal.farmerQuestions.map((q) => (
                <Card key={q.id} className="content-card">
                  <strong>{q.farmerName} · {q.askedAt}</strong>
                  <Body1>{q.question}</Body1>
                  {q.response ? (
                    <MessageBar intent="success" style={{ marginTop: 8 }}>
                      <MessageBarBody>
                        <strong>{q.respondedBy} ({q.respondedAt}):</strong> {q.response}
                      </MessageBarBody>
                    </MessageBar>
                  ) : canSubmitHerb || canReviewHerb ? (
                    <div className="filters-row" style={{ marginTop: 8 }}>
                      <Input
                        value={replyDrafts[q.id] ?? ''}
                        onChange={(_, d) => setReplyDrafts((prev) => ({ ...prev, [q.id]: d.value }))}
                        placeholder="Write evidence-grounded herbal response..."
                      />
                      <Button appearance="primary" onClick={() => answerQuestion(q.id)}>Post Response</Button>
                    </div>
                  ) : (
                    <Caption1>Awaiting herbal team response.</Caption1>
                  )}
                </Card>
              ))}
            </div>
          </div>
        ) : null}

        {activeTab === 'review' ? (
          <div className="record-list" style={{ marginTop: 14 }}>
            <Caption1>Track all 8 approval workflow statuses from submission through safety review and publication approval.</Caption1>
            {herbal.records.map((r) => {
              const meta = HERBAL_REVIEW_STATUS_META[r.reviewStatus];
              return (
                <Card key={r.id} className="record-row">
                  <div className="record-row__main">
                    <strong>{r.commonName} ({r.scientificName})</strong>
                    <Caption1>Contributor: {r.contributorName} · Updated {r.updatedAt}</Caption1>
                  </div>
                  <div className="row-actions">
                    <Badge appearance="tint" color={meta.color}>{meta.label}</Badge>
                    {canReviewHerb ? (
                      <Button
                        size="small"
                        appearance="secondary"
                        onClick={() => {
                          setReviewTarget(r);
                          setNextStatus(r.reviewStatus);
                          setReviewNotes(r.reviewNotes ?? '');
                        }}
                      >
                        Review
                      </Button>
                    ) : null}
                  </div>
                </Card>
              );
            })}
          </div>
        ) : null}

        {activeTab === 'history' ? (
          <div className="record-list" style={{ marginTop: 14 }}>
            <Caption1>Contributions authored by or assigned to {actor?.fullName ?? 'current user'} ({myRecords.length} record(s)):</Caption1>
            {myRecords.length === 0 ? (
              <Body1>No assigned or authored herbal submissions yet.</Body1>
            ) : (
              myRecords.map((r) => (
                <Card key={r.id} className="record-row">
                  <div className="record-row__main">
                    <strong>{r.commonName} ({r.scientificName})</strong>
                    <Caption1>Status: {HERBAL_REVIEW_STATUS_META[r.reviewStatus].label} · Updated {r.updatedAt}</Caption1>
                  </div>
                  <Badge appearance="tint" color={HERBAL_REVIEW_STATUS_META[r.reviewStatus].color}>
                    {HERBAL_REVIEW_STATUS_META[r.reviewStatus].label}
                  </Badge>
                </Card>
              ))
            )}
          </div>
        ) : null}
      </Card>

      {/* Batch Traceability Dialog (#9) */}
      <AppDialog
        open={traceProduct !== null}
        title={`Batch Traceability · ${traceProduct?.name ?? ''}`}
        description="Verified supply-chain origin, supplier accountability, processing method, and regulatory status."
        onClose={() => setTraceProduct(null)}
        actions={
          <Button appearance="primary" onClick={() => setTraceProduct(null)}>Close</Button>
        }
      >
        {traceProduct ? (
          <div style={{ display: 'grid', gap: 8 }}>
            <div><strong>Batch Code:</strong> {traceProduct.batchCode}</div>
            <div><strong>Category:</strong> {PRODUCT_CATEGORY_LABELS[traceProduct.category]}</div>
            <div><strong>Botanical Source / Origin:</strong> {traceProduct.source}</div>
            <div><strong>Supplier Collective:</strong> {traceProduct.supplier}</div>
            <div><strong>Processing Method:</strong> {traceProduct.processingMethod}</div>
            <div><strong>Quality Evidence:</strong> {traceProduct.qualityEvidence}</div>
            <div>
              <strong>Regulatory Status:</strong>{' '}
              <Badge appearance="tint" color={traceProduct.approvedForListing ? 'success' : 'warning'}>
                {traceProduct.regulatoryStatus}
              </Badge>
            </div>
            <div><strong>Inventory &amp; Price:</strong> {traceProduct.quantity} {traceProduct.unit} · UGX {traceProduct.unitPrice.toLocaleString()}</div>
          </div>
        ) : null}
      </AppDialog>

      <AppDialog
        open={reviewTarget !== null}
        title={`Review Status · ${reviewTarget?.commonName ?? ''}`}
        description="Plant identification must not be treated as proof of treatment effectiveness. Advance status only after checking botanical identity, evidence limitations, and safety."
        onClose={() => setReviewTarget(null)}
        actions={null}
      >
        {reviewTarget ? (
          <form className="dialog-form" onSubmit={applyReviewStatus}>
            <Field label="Review status" required>
              <Dropdown
                value={HERBAL_REVIEW_STATUS_META[nextStatus].label}
                selectedOptions={[nextStatus]}
                onOptionSelect={(_, d) => {
                  if (d.optionValue) setNextStatus(d.optionValue as HerbalReviewStatus);
                }}
              >
                {ALL_STATUSES.map((st) => (
                  <Option key={st} value={st} text={HERBAL_REVIEW_STATUS_META[st].label}>
                    {HERBAL_REVIEW_STATUS_META[st].label}
                  </Option>
                ))}
              </Dropdown>
            </Field>
            <Field label="Reviewer notes">
              <Textarea value={reviewNotes} onChange={(_, d) => setReviewNotes(d.value)} placeholder="Document botanical ID, evidence limitations, or safety findings" />
            </Field>
            <div className="dialog-actions">
              <Button appearance="secondary" type="button" onClick={() => setReviewTarget(null)}>Cancel</Button>
              <Button appearance="primary" type="submit">Update Status</Button>
            </div>
          </form>
        ) : null}
      </AppDialog>

      <ValueChainStrip />
    </div>
  );
}

function MetricTile({ label, value, icon, accent = false }: { label: string; value: string; icon: ReactNode; accent?: boolean }) {
  return (
    <Card className={accent ? 'metric-card metric-card--accent' : 'metric-card'}>
      <div className="metric-summary">
        <span className="metric-icon">{icon}</span>
        <div>
          <div className="metric-value">{value}</div>
          <Caption1 className="metric-note">{label}</Caption1>
        </div>
      </div>
    </Card>
  );
}
