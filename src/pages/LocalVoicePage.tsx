import {
  Badge,
  Body1,
  Button,
  Card,
  CardHeader,
  Caption1,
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
  CheckmarkRegular,
  DeleteRegular,
  HeartPulseRegular,
  LeafTwoRegular,
  LocalLanguageRegular,
  MicRegular,
  Speaker2Regular,
  WifiOffRegular,
} from '@fluentui/react-icons';
import { useEffect, useState, type FormEvent } from 'react';
import { useInRouterContext, useLocation } from 'react-router-dom';
import type { CountryCode, Language } from '../api/types';
import {
  COUNTRY_OPTIONS,
  LANGUAGE_METADATA,
  getLanguagesForCountry,
  isSupportedCountry,
  isSupportedLanguage,
  resolveLocalizedText,
  t,
} from '../i18n/translations';
import { askLocalVoice, type LocalVoiceQueryResult } from '../localvoice/assistantClient';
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
import { useFarm } from '../state/FarmProvider';
import { resolveActiveFarmContext } from '../utils/farmContext';
import { FormError, HeroPanel, PageTitle, SectionHeading } from '../components/PagePrimitives';

type LocalVoiceTab = 'assistant' | 'offline' | 'herbal';

interface BrowserSpeechRecognition {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
}

export function LocalVoicePage() {
  const { state, dispatch } = useFarm();
  const farmCtx = resolveActiveFarmContext(state);
  const language: Language = state.settings.language;
  const country: CountryCode = state.settings.country ?? 'UG';
  const availableLanguages = getLanguagesForCountry(country);

  const inRouter = useInRouterContext();
  // eslint-disable-next-line react-hooks/rules-of-hooks
  const routerLocation = inRouter ? useLocation() : null;
  const searchStr = routerLocation?.search ?? (typeof window !== 'undefined' ? window.location.search : '');

  const [activeTab, setActiveTab] = useState<LocalVoiceTab>('assistant');
  useEffect(() => {
    const tabParam = new URLSearchParams(searchStr).get('tab');
    if (tabParam === 'offline') setActiveTab('offline');
    else if (tabParam === 'herbal') setActiveTab('herbal');
    else if (tabParam === 'assistant' || tabParam === 'voice') setActiveTab('assistant');
  }, [searchStr]);
  const [topic, setTopic] = useState<LocalVoiceTopic>('feeding');
  const [question, setQuestion] = useState('');
  const [asking, setAsking] = useState(false);
  const [listening, setListening] = useState(false);
  const [result, setResult] = useState<LocalVoiceQueryResult | null>(null);
  const [error, setError] = useState('');
  const [savedOfflineIds, setSavedOfflineIds] = useState<string[]>([]);

  useEffect(() => {
    void loadSavedOfflinePackIds().then(setSavedOfflineIds);
  }, []);

  const langMeta = LANGUAGE_METADATA[language];
  const speechRecognitionCtor =
    typeof window !== 'undefined'
      ? ((window as unknown as { SpeechRecognition?: new () => BrowserSpeechRecognition; webkitSpeechRecognition?: new () => BrowserSpeechRecognition }).SpeechRecognition
        ?? (window as unknown as { webkitSpeechRecognition?: new () => BrowserSpeechRecognition }).webkitSpeechRecognition)
      : undefined;
  const voiceSupportedForLang = Boolean(langMeta.speechLocale && speechRecognitionCtor);
  const ttsSupportedForLang = Boolean(langMeta.speechLocale && typeof window !== 'undefined' && 'speechSynthesis' in window);

  const handleCountryChange = (nextCountry: CountryCode) => {
    const allowed = getLanguagesForCountry(nextCountry);
    const nextLanguage = allowed.includes(language) ? language : allowed[0]!;
    dispatch({ type: 'update-settings', settings: { country: nextCountry, language: nextLanguage } });
  };

  const handleLanguageChange = (nextLanguage: Language) => {
    dispatch({ type: 'update-settings', settings: { language: nextLanguage } });
  };

  const handleAsk = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!question.trim()) {
      setError(t(language, 'validationRequired'));
      return;
    }
    setError('');
    setAsking(true);
    const response = await askLocalVoice({
      question,
      topic,
      language,
      country,
      offlineMode: state.settings.offlineMode,
      herbalRecords: (state.extension.herbalNetwork ?? SEED_HERBAL_NETWORK).records,
    });
    setResult(response);
    setAsking(false);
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

  const speakAnswer = (text: string) => {
    if (!ttsSupportedForLang || !langMeta.speechLocale) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = langMeta.speechLocale;
    window.speechSynthesis.speak(utterance);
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

  const approvedHerbs = (state.extension.herbalNetwork ?? SEED_HERBAL_NETWORK).records.filter(
    (item) => item.reviewStatus === 'approved_for_educational_publication',
  );

  return (
    <div className="page-stack">
      <PageTitle
        eyebrow="STAGE 4 · LOCALVOICE MULTILINGUAL SYSTEM"
        title={t(language, 'localVoice')}
        description={t(language, 'localVoiceSubtitle')}
        action={
          <Badge appearance="tint" color={state.settings.offlineMode ? 'warning' : 'success'} icon={state.settings.offlineMode ? <WifiOffRegular /> : <LocalLanguageRegular />}>
            {langMeta.nativeName} · {COUNTRY_OPTIONS.find((c) => c.code === country)?.name}
          </Badge>
        }
      />

      <HeroPanel
        eyebrow="ENGLISH · LUGANDA · RUNYANKOLE · RUTOORO"
        title={t(language, 'localVoice')}
        description={t(language, 'vetDisclaimer')}
        heroImage="images/voice-phone.jpg"
        statusLabel={`${langMeta.nativeName} Active`}
        statusDetail={`${savedOfflineIds.length} offline packs saved · ${farmCtx.contextSummary}`}
        primaryAction={<Button appearance="primary" icon={<LocalLanguageRegular />} onClick={() => setActiveTab('assistant')}>{t(language, 'submitQuestion')}</Button>}
        secondaryAction={<Button appearance="secondary" icon={<BookOpenRegular />} onClick={() => setActiveTab('offline')}>{t(language, 'offlineResources')} ({savedOfflineIds.length})</Button>}
      />

      {/* Country -> Language selector */}
      <Card className="content-card">
        <div className="panel-color-bar panel-color-bar--blue">
          <span>Regional Language &amp; Country Localization</span>
          <Badge appearance="filled" color="informative">{langMeta.nativeName}</Badge>
        </div>
        <CardHeader
          header={<SectionHeading title={`${t(language, 'country')} & ${t(language, 'language')}`} icon={<LocalLanguageRegular />} />}
          description={t(language, 'onlineOnlyNotice')}
        />
        <div className="filters-row">
          <Field label={t(language, 'country')}>
            <Dropdown
              value={COUNTRY_OPTIONS.find((c) => c.code === country)?.name ?? 'Uganda'}
              selectedOptions={[country]}
              onOptionSelect={(_, d) => {
                if (isSupportedCountry(d.optionValue)) {
                  handleCountryChange(d.optionValue);
                }
              }}
            >
              {COUNTRY_OPTIONS.map((c) => (
                <Option key={c.code} value={c.code} text={c.name}>{c.name} ({c.languages.length} languages)</Option>
              ))}
            </Dropdown>
          </Field>
          <Field label={t(language, 'language')} hint={langMeta.voiceSupportNote}>
            <Dropdown
              value={langMeta.label}
              selectedOptions={[language]}
              onOptionSelect={(_, d) => {
                if (isSupportedLanguage(d.optionValue)) {
                  handleLanguageChange(d.optionValue);
                }
              }}
            >
              {availableLanguages.map((langCode) => (
                <Option key={langCode} value={langCode} text={LANGUAGE_METADATA[langCode].label}>
                  {LANGUAGE_METADATA[langCode].label} ({LANGUAGE_METADATA[langCode].nativeName})
                </Option>
              ))}
            </Dropdown>
          </Field>
        </div>
        <div style={{ marginTop: 12, display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 6 }}>
          <Caption1><strong>All languages in {COUNTRY_OPTIONS.find((c) => c.code === country)?.name}:</strong></Caption1>
          {availableLanguages.map((langCode) => (
            <Button
              key={langCode}
              size="small"
              appearance={language === langCode ? 'primary' : 'outline'}
              onClick={() => handleLanguageChange(langCode)}
            >
              {LANGUAGE_METADATA[langCode].label}
            </Button>
          ))}
        </div>
      </Card>

      {/* Mandatory Veterinary Guidance Banner */}
      <MessageBar intent="warning">
        <HeartPulseRegular />
        <MessageBarBody>
          <MessageBarTitle>{t(language, 'herbalGuidanceHeading')}</MessageBarTitle>
          {t(language, 'vetDisclaimer')} Acoustic respiratory stress screening ({getHuaweiServiceStatuses().find((s) => s.id === 'mindspore')?.modeLabel}) &amp; SIS ({getHuaweiServiceStatuses().find((s) => s.id === 'sis')?.modeLabel}) run only when live Huawei Cloud endpoints are connected.
        </MessageBarBody>
      </MessageBar>

      <Card className="content-card">
        <TabList
          selectedValue={activeTab}
          onTabSelect={(_, d) => {
            if (d.value === 'assistant' || d.value === 'offline' || d.value === 'herbal') {
              setActiveTab(d.value);
            }
          }}
          className="page-tabs"
        >
          <Tab value="assistant" icon={<LocalLanguageRegular />}>{t(language, 'submitQuestion')}</Tab>
          <Tab value="offline" icon={<BookOpenRegular />}>{t(language, 'offlineResources')} <Badge appearance="tint">{savedOfflineIds.length}</Badge></Tab>
          <Tab value="herbal" icon={<LeafTwoRegular />}>{t(language, 'herbalGuidanceHeading')} <Badge appearance="tint">{approvedHerbs.length}</Badge></Tab>
        </TabList>

        {activeTab === 'assistant' ? (
          <div style={{ marginTop: 14 }}>
            <form className="page-form" onSubmit={(e) => void handleAsk(e)}>
              <Field label="Topic">
                <Dropdown
                  value={resolveLocalizedText(language, LOCALVOICE_TOPICS.find((item) => item.id === topic)?.labels ?? {}).text}
                  selectedOptions={[topic]}
                  onOptionSelect={(_, d) => {
                    if (d.optionValue) setTopic(d.optionValue as LocalVoiceTopic);
                  }}
                >
                  {LOCALVOICE_TOPICS.map((item) => {
                    const labelText = resolveLocalizedText(language, item.labels).text;
                    return (
                      <Option key={item.id} value={item.id} text={labelText}>
                        {labelText}
                      </Option>
                    );
                  })}
                </Dropdown>
              </Field>
              <Field label={t(language, 'askQuestion')} required>
                <Textarea
                  value={question}
                  onChange={(_, d) => setQuestion(d.value)}
                  placeholder="e.g. How should I manage brooder temperature or clean water lines?"
                />
              </Field>
              {error ? <FormError>{error}</FormError> : null}
              <div className="hero-actions">
                <Button type="submit" appearance="primary" disabled={asking} icon={<LocalLanguageRegular />}>
                  {asking ? `${t(language, 'loading')}…` : t(language, 'submitQuestion')}
                </Button>
                <Button
                  type="button"
                  appearance="secondary"
                  icon={<MicRegular />}
                  disabled={!voiceSupportedForLang || listening}
                  onClick={startVoiceInput}
                  title={langMeta.voiceSupportNote}
                >
                  {listening ? 'Listening…' : t(language, 'voiceInput')}
                </Button>
                {!voiceSupportedForLang ? (
                  <Caption1>Voice input unavailable for {langMeta.label} on this browser — text input active.</Caption1>
                ) : null}
              </div>
            </form>

            {result ? (
              <Card className="content-card" style={{ marginTop: 16 }}>
                <div className="row-title">
                  <Badge appearance="tint" color={result.mode === 'online-ai-backend' ? 'success' : 'warning'}>
                    {result.mode === 'online-ai-backend' ? 'Online AI Backend' : 'Offline Grounded Retrieval'}
                  </Badge>
                  {ttsSupportedForLang ? (
                    <Button size="small" appearance="subtle" icon={<Speaker2Regular />} onClick={() => speakAnswer(result.answerText)}>
                      {t(language, 'readAloud')}
                    </Button>
                  ) : null}
                </div>
                <Caption1 style={{ marginTop: 4 }}>{result.statusNote}</Caption1>
                <Body1 style={{ whiteSpace: 'pre-line', marginTop: 10 }}>{result.answerText}</Body1>
                <MessageBar intent="warning" style={{ marginTop: 12 }}>
                  <MessageBarBody>{result.disclaimer}</MessageBarBody>
                </MessageBar>
              </Card>
            ) : null}
          </div>
        ) : null}

        {activeTab === 'offline' ? (
          <div className="record-list" style={{ marginTop: 14 }}>
            <Caption1>
              Save educational resources to this device (IndexedDB + local storage) for offline access without internet.
            </Caption1>
            {EDUCATIONAL_PACKS.map((pack) => {
              const isSaved = savedOfflineIds.includes(pack.id);
              const titleRes = resolveLocalizedText(language, pack.titles);
              const summaryRes = resolveLocalizedText(language, pack.summaries);
              const guidanceRes = resolveLocalizedText(language, pack.guidance);
              return (
                <Card key={pack.id} className="record-row">
                  <div className="record-row__main">
                    <div className="row-title">
                      <strong>{titleRes.text}</strong>
                      <Badge appearance="tint" color={isSaved ? 'success' : 'subtle'}>
                        {isSaved ? t(language, 'savedOffline') : 'Online / Not saved offline'}
                      </Badge>
                    </div>
                    <Body1>{summaryRes.text}</Body1>
                    <Caption1>{guidanceRes.text} · Source: {pack.referenceSource}</Caption1>
                  </div>
                  <Button
                    appearance={isSaved ? 'secondary' : 'primary'}
                    icon={isSaved ? <DeleteRegular /> : <ArrowDownloadRegular />}
                    onClick={() => void toggleOfflinePack(pack.id)}
                  >
                    {isSaved ? t(language, 'removeOffline') : t(language, 'saveOffline')}
                  </Button>
                </Card>
              );
            })}
          </div>
        ) : null}

        {activeTab === 'herbal' ? (
          <div className="record-list" style={{ marginTop: 14 }}>
            <Caption1>
              Showing only records with status <strong>Approved for educational publication</strong>. Unreviewed or restricted submissions are excluded from farmer retrieval.
            </Caption1>
            {approvedHerbs.map((herb) => (
              <Card key={herb.id} className="content-card">
                <div className="row-title">
                  <Title3>{herb.commonName} (<em>{herb.scientificName}</em>)</Title3>
                  <Badge appearance="tint" color="success" icon={<CheckmarkRegular />}>Approved for educational publication</Badge>
                </div>
                <Caption1>
                  Local name ({langMeta.label}): <strong>{resolveLocalizedText(language, herb.localNames).text}</strong> · Parts: {herb.plantPartsUsed.join(', ')} · Contributor: {herb.contributorName}
                </Caption1>
                <Body1 style={{ marginTop: 8 }}>
                  <strong>Traditional uses:</strong> {resolveLocalizedText(language, herb.traditionalReportedUses).text}
                </Body1>
                <Body1>
                  <strong>Available research:</strong> {resolveLocalizedText(language, herb.availableResearch).text}
                </Body1>
                <Body1>
                  <strong>Evidence limitations:</strong> {resolveLocalizedText(language, herb.evidenceLimitations).text}
                </Body1>
                <Body1>
                  <strong>Safety information:</strong> {resolveLocalizedText(language, herb.safetyInformation).text}
                </Body1>
                <Body1>
                  <strong>Veterinary guidance:</strong> {resolveLocalizedText(language, herb.veterinaryGuidance).text}
                </Body1>
                <Caption1 style={{ marginTop: 6 }}>References: {herb.references.join(' | ')}</Caption1>
              </Card>
            ))}
          </div>
        ) : null}
      </Card>
    </div>
  );
}
