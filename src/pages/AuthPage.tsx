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
  MessageBar,
  MessageBarBody,
  MessageBarTitle,
  Option,
  Tab,
  TabList,
  Title3,
} from '@fluentui/react-components';
import {
  CameraRegular,
  GlobeRegular,
  KeyResetRegular,
  LockClosedRegular,
  PersonAddRegular,
  PersonSwapRegular,
  ShieldCheckmarkRegular,
  SignOutRegular,
  WarningRegular,
} from '@fluentui/react-icons';
import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import type { CountryCode, Language } from '../api/types';
import {
  COUNTRY_OPTIONS,
  LANGUAGE_METADATA,
  getLanguagesForCountry,
  isSupportedCountry,
  isSupportedLanguage,
} from '../i18n/translations';
import { ROLE_DEFINITIONS } from '../rbac/matrix';
import { getPortalForRole } from '../rbac/portals';
import type { RoleId } from '../rbac/types';
import { useAuth } from '../state/AuthProvider';
import { useFarm } from '../state/FarmProvider';
import { resizeProfilePhoto } from '../utils/imageUpload';
import { FormError, HeroPanel, PageTitle, SectionHeading } from '../components/PagePrimitives';

type AuthTab = 'signin' | 'signup' | 'recover';

const REGISTRABLE_ROLES = (Object.keys(ROLE_DEFINITIONS) as RoleId[]).filter(
  (id) => id !== 'platform_super_admin',
);

export function AuthPage() {
  const {
    actor,
    users,
    cloudSyncStatus,
    refreshCloudDirectory,
    signInAsDemoUser,
    signInWithCredentials,
    requestAccountRecovery,
    completeAccountRecovery,
    signOut,
    switchRole,
    registerAccount,
  } = useAuth();
  const { state, dispatch } = useFarm();
  const navigate = useNavigate();

  const [authTab, setAuthTab] = useState<AuthTab>('signup');

  // Sign In state
  const [loginEmail, setLoginEmail] = useState('samuel@kawempefarm.demo');
  const [loginPassword, setLoginPassword] = useState('');

  // Sign Up state (with user photo & country -> automatic language list)
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [organizationName, setOrganizationName] = useState('');
  const [requestedRoleId, setRequestedRoleId] = useState<RoleId>('farmer');
  const [selectedCountry, setSelectedCountry] = useState<CountryCode>(state.settings.country ?? 'UG');
  const [preferredLanguage, setPreferredLanguage] = useState<Language>(state.settings.language ?? 'en');
  const [avatarPreview, setAvatarPreview] = useState<string | undefined>(undefined);

  // Recovery state
  const [recoverEmail, setRecoverEmail] = useState('');
  const [recoverCode, setRecoverCode] = useState('');
  const [recoverNewPassword, setRecoverNewPassword] = useState('');
  const [recoverConfirm, setRecoverConfirm] = useState('');
  const [issuedDemoCode, setIssuedDemoCode] = useState<string | null>(null);

  const [feedback, setFeedback] = useState<{ ok: boolean; message: string } | null>(null);

  const countryInfo = COUNTRY_OPTIONS.find((c) => c.code === selectedCountry) ?? COUNTRY_OPTIONS[0]!;
  const countryLanguages = getLanguagesForCountry(selectedCountry);

  const handleCountryChange = (nextCountry: CountryCode) => {
    setSelectedCountry(nextCountry);
    const langs = getLanguagesForCountry(nextCountry);
    const nextLang = langs.includes(preferredLanguage) ? preferredLanguage : langs[0]!;
    setPreferredLanguage(nextLang);
    dispatch({ type: 'update-settings', settings: { country: nextCountry, language: nextLang } });
  };

  const handleLanguagePick = (nextLang: Language) => {
    setPreferredLanguage(nextLang);
    dispatch({ type: 'update-settings', settings: { country: selectedCountry, language: nextLang } });
  };

  const handlePhotoSelected = async (file: File | null) => {
    if (!file) return;
    try {
      const compressed = await resizeProfilePhoto(file);
      setAvatarPreview(compressed);
      setFeedback({ ok: true, message: `Photo "${file.name}" ready for your profile.` });
    } catch (err) {
      setFeedback({ ok: false, message: err instanceof Error ? err.message : 'Unable to process image.' });
    }
  };

  const handleSignIn = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const res = await signInWithCredentials(loginEmail, loginPassword);
    setFeedback(res);
    if (res.ok) {
      if (res.homeRoute) {
        navigate(res.homeRoute);
      } else {
        const target = users.find((u) => u.email.toLowerCase() === loginEmail.trim().toLowerCase());
        if (target) navigate(getPortalForRole(target.activeRoleId).homeRoute);
      }
    }
  };

  const handleRegister = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (password && password !== confirmPassword) {
      setFeedback({ ok: false, message: 'Password and Confirm Password do not match.' });
      return;
    }
    const result = await registerAccount({
      fullName,
      email,
      password: password || undefined,
      requestedRoleId,
      organizationName,
      country: selectedCountry,
      preferredLanguage,
      avatarDataUrl: avatarPreview,
    });
    setFeedback(result);
    if (result.ok) {
      dispatch({ type: 'update-settings', settings: { country: selectedCountry, language: preferredLanguage } });
      setFullName('');
      setEmail('');
      setPassword('');
      setConfirmPassword('');
      setOrganizationName('');
      setAvatarPreview(undefined);
      if (result.homeRoute) {
        navigate(result.homeRoute);
      }
    }
  };

  const handleRequestRecovery = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const res = await requestAccountRecovery(recoverEmail);
    setFeedback(res);
    setIssuedDemoCode(res.demoCode ?? null);
  };

  const handleCompleteRecovery = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (recoverNewPassword !== recoverConfirm) {
      setFeedback({ ok: false, message: 'New password and confirmation do not match.' });
      return;
    }
    const res = await completeAccountRecovery(recoverEmail, recoverCode, recoverNewPassword);
    setFeedback(res);
    if (res.ok) {
      setIssuedDemoCode(null);
      setRecoverCode('');
      setRecoverNewPassword('');
      setRecoverConfirm('');
      setLoginEmail(recoverEmail);
      setAuthTab('signin');
    }
  };

  const handleDemoSwitch = (userId: string) => {
    const res = signInAsDemoUser(userId);
    setFeedback(res);
    if (res.ok) {
      const target = users.find((u) => u.userId === userId);
      if (target) {
        navigate(getPortalForRole(target.activeRoleId).homeRoute);
      }
    }
  };

  return (
    <div className="page-stack">
      <PageTitle
        eyebrow="FLOCKORA · IDENTITY, COUNTRY & ACCESS"
        title="Sign In, Sign Up & Account Recovery"
        description="Create your stakeholder account with your own profile photo, choose your country to activate its languages, or switch roles."
        action={
          actor ? (
            <Button appearance="secondary" icon={<SignOutRegular />} onClick={signOut}>
              Sign out
            </Button>
          ) : null
        }
      />

      <HeroPanel
        eyebrow="USER-FRIENDLY ACCESS · RBAC PROTECTED"
        title={actor ? `Signed in as ${actor.fullName}` : 'Welcome to FLOCKORA'}
        description={
          actor
            ? `Active role: ${ROLE_DEFINITIONS[actor.activeRoleId].name} · Portal: ${getPortalForRole(actor.activeRoleId).title}.`
            : 'Sign in to your account, register with your own photo and country languages, or recover an existing account.'
        }
        statusLabel={actor ? ROLE_DEFINITIONS[actor.activeRoleId].name : 'Guest Access'}
        statusDetail={countryInfo.name}
        primaryAction={
          actor ? (
            <Button appearance="primary" onClick={() => navigate(getPortalForRole(actor.activeRoleId).homeRoute)}>
              Open {getPortalForRole(actor.activeRoleId).title}
            </Button>
          ) : (
            <Button appearance="primary" onClick={() => setAuthTab('signin')}>Sign In</Button>
          )
        }
        secondaryAction={
          <Button appearance="secondary" onClick={() => setAuthTab('recover')}>Recover Account</Button>
        }
      />

      {feedback ? (
        feedback.ok ? (
          <div className="inline-success" role="status">{feedback.message}</div>
        ) : (
          <FormError>{feedback.message}</FormError>
        )
      ) : null}

      {cloudSyncStatus.checked ? (
        <MessageBar
          intent={cloudSyncStatus.persistent ? 'success' : cloudSyncStatus.reachable ? 'warning' : 'info'}
        >
          <MessageBarBody>
            <MessageBarTitle>
              {cloudSyncStatus.persistent
                ? `Cross-Device Cloud Directory Active (${cloudSyncStatus.storageMode})`
                : cloudSyncStatus.reachable
                  ? 'Cloud API Connected (Ephemeral Memory Fallback)'
                  : 'Offline / Local Device Mode'}
            </MessageBarTitle>
            {cloudSyncStatus.persistent
              ? ' Accounts, approvals, password resets, and profiles sync automatically across laptops, phones, and tablets.'
              : cloudSyncStatus.reachable
                ? ' Attach Upstash Redis or PostgreSQL storage in Vercel to make accounts persist permanently across devices and cold starts.'
                : ' Reconnect to the deployed FLOCKORA Cloud URL to sync registrations and sign in across different gadgets.'}
          </MessageBarBody>
          <Button size="small" appearance="subtle" onClick={() => void refreshCloudDirectory()}>
            Sync Directory
          </Button>
        </MessageBar>
      ) : null}

      {actor && actor.approvedRoleIds.length > 1 ? (
        <Card className="content-card">
          <CardHeader
            header={<SectionHeading title="Controlled multi-role switching" icon={<PersonSwapRegular />} />}
            description="Switch your active workspace role without signing out."
          />
          <div className="hero-actions">
            {actor.approvedRoleIds.map((roleId) => (
              <Button
                key={roleId}
                appearance={actor.activeRoleId === roleId ? 'primary' : 'secondary'}
                onClick={() => {
                  const res = switchRole(roleId);
                  setFeedback(res);
                  if (res.ok) navigate(getPortalForRole(roleId).homeRoute);
                }}
              >
                {ROLE_DEFINITIONS[roleId].name}
              </Button>
            ))}
          </div>
        </Card>
      ) : null}

      <div className="content-grid content-grid--two">
        {/* Left: User-friendly Sign In / Sign Up / Recover Tabs */}
        <Card className="content-card">
          <TabList
            selectedValue={authTab}
            onTabSelect={(_, d) => setAuthTab(d.value as AuthTab)}
            className="page-tabs"
          >
            <Tab value="signin" icon={<LockClosedRegular />}>Sign In</Tab>
            <Tab value="signup" icon={<PersonAddRegular />}>Sign Up</Tab>
            <Tab value="recover" icon={<KeyResetRegular />}>Recover Account</Tab>
          </TabList>

          {authTab === 'signin' ? (
            <form className="page-form" style={{ marginTop: 14 }} onSubmit={(e) => void handleSignIn(e)}>
              <CardHeader
                header={<SectionHeading title="Sign In to Your Account" icon={<LockClosedRegular />} />}
                description="Seeded demo profiles accept password 'flockora-demo', or use your registered password."
              />
              <Field label="Email address" required>
                <Input type="email" value={loginEmail} onChange={(_, d) => setLoginEmail(d.value)} placeholder="you@farm.org" />
              </Field>
              <Field label="Password" required>
                <Input type="password" value={loginPassword} onChange={(_, d) => setLoginPassword(d.value)} placeholder="Enter password" />
              </Field>
              <div className="hero-actions">
                <Button type="submit" appearance="primary" icon={<LockClosedRegular />}>Sign In</Button>
                <Button type="button" appearance="subtle" onClick={() => { setRecoverEmail(loginEmail); setAuthTab('recover'); }}>
                  Forgot password?
                </Button>
              </div>
            </form>
          ) : null}

          {authTab === 'signup' ? (
            <form className="page-form" style={{ marginTop: 14 }} onSubmit={(e) => void handleRegister(e)}>
              <CardHeader
                header={<SectionHeading title="Create Stakeholder Account" icon={<PersonAddRegular />} />}
                description="Farmers activate immediately across devices. Other stakeholder entities require Administrator approval."
              />

              {/* Profile Photo Picker */}
              <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap', padding: '10px 12px', border: '1px solid var(--line)', borderRadius: 12, background: '#f8fbf9' }}>
                <Avatar
                  name={fullName || 'New User'}
                  image={avatarPreview ? { src: avatarPreview } : undefined}
                  size={56}
                  color="brand"
                />
                <div style={{ display: 'grid', gap: 4, flex: 1 }}>
                  <strong style={{ fontSize: 13 }}>Profile Photo (Optional)</strong>
                  <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                    <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, cursor: 'pointer', fontSize: 12.5, fontWeight: 600, color: '#14532d' }}>
                      <CameraRegular />
                      <span>Upload photo</span>
                      <input
                        type="file"
                        accept="image/*"
                        aria-label="Upload profile photo"
                        style={{ display: 'none' }}
                        onChange={(e) => void handlePhotoSelected(e.target.files?.[0] ?? null)}
                      />
                    </label>
                    {avatarPreview ? (
                      <Button size="small" appearance="subtle" onClick={() => setAvatarPreview(undefined)}>
                        Remove
                      </Button>
                    ) : null}
                  </div>
                </div>
              </div>

              <Field label="Full name" required>
                <Input value={fullName} onChange={(_, d) => setFullName(d.value)} placeholder="e.g. Sarah Namazzi" />
              </Field>
              <Field label="Email address" required>
                <Input type="email" value={email} onChange={(_, d) => setEmail(d.value)} placeholder="name@organization.org" />
              </Field>
              <Field label="Organization / Farm name">
                <Input value={organizationName} onChange={(_, d) => setOrganizationName(d.value)} placeholder="Optional organization or farm" />
              </Field>

              {/* Country -> Automatic Languages in that Country */}
              <div className="filters-row">
                <Field label="Which country are you from?" required>
                  <Dropdown
                    aria-label="Country of origin"
                    value={countryInfo.name}
                    selectedOptions={[selectedCountry]}
                    onOptionSelect={(_, data) => {
                      if (isSupportedCountry(data.optionValue)) {
                        handleCountryChange(data.optionValue);
                      }
                    }}
                  >
                    {COUNTRY_OPTIONS.map((c) => (
                      <Option key={c.code} value={c.code} text={c.name}>
                        {c.name} ({c.languages.length} languages)
                      </Option>
                    ))}
                  </Dropdown>
                </Field>

                <Field label="Preferred active language" required>
                  <Dropdown
                    aria-label="Preferred active language"
                    value={LANGUAGE_METADATA[preferredLanguage].label}
                    selectedOptions={[preferredLanguage]}
                    onOptionSelect={(_, data) => {
                      if (isSupportedLanguage(data.optionValue)) {
                        handleLanguagePick(data.optionValue);
                      }
                    }}
                  >
                    {countryLanguages.map((code) => (
                      <Option key={code} value={code} text={LANGUAGE_METADATA[code].label}>
                        {LANGUAGE_METADATA[code].label} ({LANGUAGE_METADATA[code].nativeName})
                      </Option>
                    ))}
                  </Dropdown>
                </Field>
              </div>

              <div style={{ padding: '10px 12px', borderRadius: 10, background: '#eff7f1', border: '1px solid #cce3d3', display: 'grid', gap: 6 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12.5, fontWeight: 700, color: '#14532d' }}>
                  <GlobeRegular />
                  <span>Active languages detected in {countryInfo.name} ({countryLanguages.length}):</span>
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  {countryLanguages.map((langCode) => (
                    <Button
                      key={langCode}
                      size="small"
                      type="button"
                      appearance={preferredLanguage === langCode ? 'primary' : 'outline'}
                      onClick={() => handleLanguagePick(langCode)}
                    >
                      {LANGUAGE_METADATA[langCode].label}
                    </Button>
                  ))}
                </div>
              </div>

              <Field
                label="Requested role"
                required
                hint={
                  requestedRoleId === 'farmer'
                    ? 'Farmer accounts activate immediately with no admin approval wait.'
                    : 'Non-farmer entities require Administrator approval. Platform Super Administrator cannot be requested via self-registration.'
                }
              >
                <Dropdown
                  aria-label="Requested role"
                  value={ROLE_DEFINITIONS[requestedRoleId].name}
                  selectedOptions={[requestedRoleId]}
                  onOptionSelect={(_, data) => {
                    if (data.optionValue && data.optionValue in ROLE_DEFINITIONS) {
                      setRequestedRoleId(data.optionValue as RoleId);
                    }
                  }}
                >
                  {REGISTRABLE_ROLES.map((roleId) => (
                    <Option key={roleId} value={roleId} text={ROLE_DEFINITIONS[roleId].name}>
                      {ROLE_DEFINITIONS[roleId].name}
                    </Option>
                  ))}
                </Dropdown>
              </Field>
              <div className="filters-row">
                <Field label="Password (8+ chars)">
                  <Input type="password" value={password} onChange={(_, d) => setPassword(d.value)} placeholder="Minimum 8 characters" />
                </Field>
                <Field label="Confirm password">
                  <Input type="password" value={confirmPassword} onChange={(_, d) => setConfirmPassword(d.value)} placeholder="Re-enter password" />
                </Field>
              </div>
              <Body1 className="page-description">
                {requestedRoleId === 'farmer' ? 'Immediate workspace upon sign up: ' : 'Target portal upon Admin approval: '}
                <strong>{getPortalForRole(requestedRoleId).title}</strong>
              </Body1>
              <Button type="submit" appearance="primary" icon={<PersonAddRegular />}>
                {requestedRoleId === 'farmer' ? 'Create Farmer Account' : 'Submit registration for approval'}
              </Button>
            </form>
          ) : null}

          {authTab === 'recover' ? (
            <div className="page-stack" style={{ marginTop: 14 }}>
              <CardHeader
                header={<SectionHeading title="Recover Your Account" icon={<KeyResetRegular />} />}
                description="Generate a time-limited recovery code to reset your password."
              />
              <MessageBar intent="info">
                <WarningRegular />
                <MessageBarBody>
                  <MessageBarTitle>Offline / Local Recovery Mode</MessageBarTitle>
                  When offline or without an SMTP/SMN server, the 6-digit recovery code is displayed directly on screen for demonstration.
                </MessageBarBody>
              </MessageBar>
              <form className="page-form" onSubmit={(e) => void handleRequestRecovery(e)}>
                <Field label="Registered email address" required>
                  <Input type="email" value={recoverEmail} onChange={(_, d) => setRecoverEmail(d.value)} placeholder="samuel@kawempefarm.demo" />
                </Field>
                <Button type="submit" appearance="secondary" icon={<KeyResetRegular />}>
                  Send Recovery Code
                </Button>
              </form>

              {issuedDemoCode ? (
                <div className="inline-success" role="status">
                  Demo Recovery Code: <strong>{issuedDemoCode}</strong> (expires in 15 minutes)
                </div>
              ) : null}

              <form className="page-form" onSubmit={(e) => void handleCompleteRecovery(e)}>
                <Field label="6-digit recovery code" required>
                  <Input value={recoverCode} onChange={(_, d) => setRecoverCode(d.value)} placeholder="Enter 6-digit code" />
                </Field>
                <div className="filters-row">
                  <Field label="New password (8+ chars)" required>
                    <Input type="password" value={recoverNewPassword} onChange={(_, d) => setRecoverNewPassword(d.value)} />
                  </Field>
                  <Field label="Confirm new password" required>
                    <Input type="password" value={recoverConfirm} onChange={(_, d) => setRecoverConfirm(d.value)} />
                  </Field>
                </div>
                <Button type="submit" appearance="primary" icon={<KeyResetRegular />}>
                  Reset Password
                </Button>
              </form>
            </div>
          ) : null}
        </Card>

        {/* Right: Quick Demo Portal Switcher */}
        <Card className="content-card">
          <CardHeader
            header={<SectionHeading title="Quick Stakeholder Portal Switcher" icon={<ShieldCheckmarkRegular />} />}
            description="Jump directly into any active stakeholder portal to review role-scoped menus and permissions."
          />
          <div className="record-list" style={{ maxHeight: 540, overflowY: 'auto' }}>
            {users.map((user) => {
              const roleDef = ROLE_DEFINITIONS[user.activeRoleId];
              const portal = getPortalForRole(user.activeRoleId);
              const isCurrent = actor?.userId === user.userId;
              return (
                <Card key={user.userId} className="record-row">
                  <Avatar
                    name={user.fullName}
                    image={user.avatarDataUrl ? { src: user.avatarDataUrl } : undefined}
                    size={36}
                    color="brand"
                  />
                  <div className="record-row__main">
                    <div className="row-title">
                      <strong>{user.fullName}</strong>
                      <Badge appearance="tint" color={user.status === 'active' ? 'success' : user.status === 'pending_approval' ? 'warning' : 'danger'}>
                        {user.status.replace('_', ' ')}
                      </Badge>
                    </div>
                    <Caption1>{user.email} {user.organizationName ? `· ${user.organizationName}` : ''}</Caption1>
                    <Caption1>
                      Role: <strong>{roleDef.name}</strong> · Portal: {portal.title}
                    </Caption1>
                  </div>
                  <Button
                    appearance={isCurrent ? 'secondary' : 'primary'}
                    disabled={isCurrent}
                    onClick={() => handleDemoSwitch(user.userId)}
                  >
                    {isCurrent ? 'Current session' : 'Enter portal'}
                  </Button>
                </Card>
              );
            })}
          </div>
        </Card>
      </div>

      <Card className="content-card">
        <Title3>Security Enforcement Guarantees</Title3>
        <Body1>
          Hiding navigation items alone is not security. Direct navigation to restricted routes or cross-farm IDs triggers <strong>403 · Access Restricted</strong> and logs an immutable audit event.
        </Body1>
      </Card>
    </div>
  );
}
