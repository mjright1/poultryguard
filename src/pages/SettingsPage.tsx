import {
  Avatar,
  Badge,
  Body1,
  Button,
  Card,
  CardHeader,
  Caption1,
  Dropdown,
  Field,
  Input,
  Option,
  Switch,
  Tab,
  TabList,
  Title3,
} from '@fluentui/react-components';
import {
  ArrowResetRegular,
  GlobeRegular,
  PersonRegular,
  SettingsRegular,
  ShieldCheckmarkRegular,
} from '@fluentui/react-icons';
import { useEffect, useState } from 'react';
import { api } from '../api';
import type { CountryCode, FarmSettings, Language, ThemePreference } from '../api/types';
import {
  COUNTRY_OPTIONS,
  LANGUAGE_METADATA,
  getLanguagesForCountry,
  t,
} from '../i18n/translations';
import { useFarm } from '../state/FarmProvider';
import { AppDialog } from '../components/AppDialog';
import { HeroPanel, PageTitle, SectionHeading } from '../components/PagePrimitives';

type SettingsTab = 'regional' | 'preferences' | 'profile' | 'data';

function isLanguage(value: string | undefined): value is Language {
  return value === 'en' || value === 'lg' || value === 'nyn' || value === 'ttj';
}

function isCountry(value: string | undefined): value is CountryCode {
  return value === 'UG' || value === 'KE' || value === 'TZ' || value === 'RW';
}

function isTheme(value: string | undefined): value is ThemePreference {
  return value === 'light' || value === 'dark' || value === 'system';
}

export function SettingsPage() {
  const { state, dispatch } = useFarm();
  const language = state.settings.language;
  const [activeTab, setActiveTab] = useState<SettingsTab>('regional');
  const [draft, setDraft] = useState<FarmSettings>(state.settings);
  const [saved, setSaved] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);

  useEffect(() => setDraft(state.settings), [state.settings]);

  const updateDraft = (settings: Partial<FarmSettings>) => {
    setDraft((current) => ({ ...current, ...settings }));
    setSaved(false);
  };

  const saveSettings = () => {
    if (!draft.profileName.trim() || !draft.farmName.trim()) {
      setSaved(false);
      return;
    }
    dispatch({ type: 'update-settings', settings: draft });
    setSaved(true);
  };

  const resetDemo = () => {
    const resetState = api.resetState();
    dispatch({ type: 'reset', state: resetState });
    setDraft(resetState.settings);
    setSaved(true);
    setResetOpen(false);
  };

  return (
    <div className="page-stack">
      <PageTitle
        eyebrow="WORKSPACE / PREFERENCES"
        title={t(language, 'settings')}
        description={t(language, 'settingsDescription')}
        action={<Badge appearance="tint" color="success" icon={<ShieldCheckmarkRegular />}>Saved on this device</Badge>}
      />
      <HeroPanel
        eyebrow="YOUR WORKSPACE"
        title="A setup that works for your farm."
        description="Choose your language and units, then keep updates available when the network is not."
        primaryAction={<Button appearance="primary" icon={<SettingsRegular />} onClick={saveSettings}>{t(language, 'saveSettings')}</Button>}
        secondaryAction={<Button appearance="secondary" icon={<ArrowResetRegular />} onClick={() => setActiveTab('data')}>Review local data</Button>}
      />
      <Card className="settings-profile-card">
        <Avatar name={draft.profileName} size={48} color="brand" />
        <div><Title3>{draft.profileName || 'Farm manager'}</Title3><Caption1>{draft.farmName} · Local browser profile</Caption1></div>
        <Badge appearance="tint" color="informative">{t(language, 'localOnly')}</Badge>
      </Card>
      <div className="content-grid content-grid--settings">
        <Card className="content-card settings-card">
          <CardHeader header={<SectionHeading title="Workspace preferences" icon={<SettingsRegular />} />} description="Changes are stored only in this browser." />
          <TabList selectedValue={activeTab} onTabSelect={(_, data) => {
            if (data.value === 'regional' || data.value === 'preferences' || data.value === 'profile' || data.value === 'data') setActiveTab(data.value);
          }} className="page-tabs settings-tabs">
            <Tab value="regional" icon={<GlobeRegular />}>Regional</Tab>
            <Tab value="preferences" icon={<SettingsRegular />}>Preferences</Tab>
            <Tab value="profile" icon={<PersonRegular />}>{t(language, 'profile')}</Tab>
            <Tab value="data" icon={<ArrowResetRegular />}>Local data</Tab>
          </TabList>

          {activeTab === 'regional' ? (
            <div className="settings-form">
              <Field label={t(language, 'country')}>
                <Dropdown
                  value={COUNTRY_OPTIONS.find((c) => c.code === (draft.country ?? 'UG'))?.name ?? 'Uganda'}
                  selectedOptions={[draft.country ?? 'UG']}
                  onOptionSelect={(_, data) => {
                    if (isCountry(data.optionValue)) {
                      const supported = getLanguagesForCountry(data.optionValue);
                      const nextLang = supported.includes(draft.language) ? draft.language : supported[0]!;
                      updateDraft({ country: data.optionValue, language: nextLang });
                    }
                  }}
                >
                  {COUNTRY_OPTIONS.map((c) => (
                    <Option key={c.code} value={c.code} text={c.name}>{c.name}</Option>
                  ))}
                </Dropdown>
              </Field>
              <Field label={t(language, 'language')} hint={LANGUAGE_METADATA[draft.language].voiceSupportNote}>
                <Dropdown
                  value={LANGUAGE_METADATA[draft.language].label}
                  selectedOptions={[draft.language]}
                  onOptionSelect={(_, data) => {
                    if (isLanguage(data.optionValue)) updateDraft({ language: data.optionValue });
                  }}
                >
                  {getLanguagesForCountry(draft.country ?? 'UG').map((langCode) => (
                    <Option key={langCode} value={langCode} text={LANGUAGE_METADATA[langCode].label}>
                      {LANGUAGE_METADATA[langCode].label}
                    </Option>
                  ))}
                </Dropdown>
              </Field>
              <Field label={t(language, 'units')}>
                <Dropdown value={draft.units === 'metric' ? t(language, 'metricUnits') : t(language, 'imperialUnits')} selectedOptions={[draft.units]} onOptionSelect={(_, data) => {
                  if (data.optionValue === 'metric' || data.optionValue === 'imperial') updateDraft({ units: data.optionValue });
                }}>
                  <Option value="metric" text={t(language, 'metricUnits')}>{t(language, 'metricUnits')}</Option><Option value="imperial" text={t(language, 'imperialUnits')}>{t(language, 'imperialUnits')}</Option>
                </Dropdown>
              </Field>
              <Caption1>Language and unit choices are kept on this device and can be changed whenever needed.</Caption1>
            </div>
          ) : null}
          {activeTab === 'preferences' ? (
            <div className="settings-form">
              <PreferenceRow
                title={t(language, 'notifications')}
                description="Reminders for collection reviews and farm tasks."
                checked={draft.notifications}
                onChange={(checked) => updateDraft({ notifications: checked })}
              />
              <PreferenceRow
                title={t(language, 'offlineMode')}
                description="Keep activity available when the connection is unavailable."
                checked={draft.offlineMode}
                onChange={(checked) => updateDraft({ offlineMode: checked })}
              />
              <Field label={t(language, 'appTheme')} hint="The header toggle switches between light and dark. Device mode follows your system.">
                <Dropdown value={draft.theme === 'system' ? t(language, 'themeSystem') : draft.theme === 'light' ? t(language, 'themeLight') : t(language, 'themeDark')} selectedOptions={[draft.theme]} onOptionSelect={(_, data) => {
                  if (isTheme(data.optionValue)) updateDraft({ theme: data.optionValue });
                }}>
                  <Option value="system" text={t(language, 'themeSystem')}>{t(language, 'themeSystem')}</Option>
                  <Option value="light" text={t(language, 'themeLight')}>{t(language, 'themeLight')}</Option>
                  <Option value="dark" text={t(language, 'themeDark')}>{t(language, 'themeDark')}</Option>
                </Dropdown>
              </Field>
            </div>
          ) : null}
          {activeTab === 'profile' ? (
            <div className="settings-form">
              <Field label="Farm manager name" required validationState={draft.profileName.trim() ? 'none' : 'warning'} validationMessage="Enter a local display name.">
                <Input value={draft.profileName} onChange={(_, data) => updateDraft({ profileName: data.value })} />
              </Field>
              <Field label="Farm name" required validationState={draft.farmName.trim() ? 'none' : 'warning'} validationMessage="Enter a local display name for this workspace.">
                <Input value={draft.farmName} onChange={(_, data) => updateDraft({ farmName: data.value })} />
              </Field>
              <Caption1>These display labels are stored in this browser only.</Caption1>
            </div>
          ) : null}
          {activeTab === 'data' ? (
            <div className="settings-form">
              <Card className="local-data-card">
                <div className="metric-icon"><ShieldCheckmarkRegular /></div>
                <div><strong>Workspace data</strong><Caption1>{state.flocks.length} flocks · {state.eggs.length} egg batches · {state.disclosures.length} disclosures · {state.syncQueue.length} sync records</Caption1></div>
              </Card>
              <Body1>Reset restores the original starter records and preferences, replacing changes stored in this browser. This cannot be undone.</Body1>
              <Button appearance="secondary" icon={<ArrowResetRegular />} onClick={() => setResetOpen(true)}>{t(language, 'resetDemo')}</Button>
            </div>
          ) : null}
          <div className="settings-savebar">
            {saved ? <span className="inline-success" role="status">Settings saved locally.</span> : <Caption1>Unsaved preference changes stay in this form until saved.</Caption1>}
            <Button appearance="primary" onClick={saveSettings}>{t(language, 'saveSettings')}</Button>
          </div>
        </Card>
        <Card className="settings-aside content-card">
          <CardHeader header={<SectionHeading title="Your workspace, your control" icon={<ShieldCheckmarkRegular />} />} description="FLOCKORA operations workspace" />
          <div className="setting-feature"><GlobeRegular /><div><strong>{t(language, 'language')}</strong><Caption1>English, Luganda, Runyankole, and Rutooro</Caption1></div></div>
          <div className="setting-feature"><SettingsRegular /><div><strong>Appearance</strong><Caption1>Light, dark, and device-preference themes</Caption1></div></div>
          <div className="setting-feature"><ShieldCheckmarkRegular /><div><strong>Local persistence</strong><Caption1>No network or provider integration. Reset anytime from Local data.</Caption1></div></div>
          <div className="notice-card notice-card--info"><Body1>This workspace stores your operational records on this device. Keep a separate production backup before expanding use.</Body1></div>
        </Card>
      </div>
      <div className="page-action-bar"><Caption1>Preference changes are written to local browser storage only.</Caption1><Button appearance="primary" onClick={saveSettings}>{t(language, 'saveSettings')}</Button></div>

      <AppDialog
        open={resetOpen}
        title="Reset workspace data?"
        description="This removes local changes and restores the original starter records and preferences on this browser."
        onClose={() => setResetOpen(false)}
        onConfirm={resetDemo}
        confirmLabel="Reset workspace data"
      >
        <Body1>This action cannot be undone. No server or other device is affected.</Body1>
      </AppDialog>
    </div>
  );
}

function PreferenceRow({ title, description, checked, onChange }: {
  title: string;
  description: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <div className="preference-row">
      <div><strong>{title}</strong><Caption1>{description}</Caption1></div>
      <Switch checked={checked} onChange={(_, data) => onChange(data.checked)} aria-label={title} />
    </div>
  );
}
