import {
  Avatar,
  Badge,
  Button,
  Dropdown,
  FluentProvider,
  Option,
  Tab,
  TabList,
  Text,
} from '@fluentui/react-components';
import {
  AlertRegular,
  ArrowDownloadRegular,
  ArrowSyncRegular,
  BookOpenRegular,
  BuildingRegular,
  ChartMultipleRegular,
  ChevronDownRegular,
  ChevronRightRegular,
  CodeRegular,
  DataBarVerticalRegular,
  DeviceEqRegular,
  DocumentBulletListRegular,
  FoodEggRegular,
  GlobeLocationRegular,
  GlobeRegular,
  HeartPulseRegular,
  HomeRegular,
  LeafTwoRegular,
  LocalLanguageRegular,
  PeopleCommunityRegular,
  PeopleRegular,
  PersonSettingsRegular,
  QuestionCircleRegular,
  SearchRegular,
  SettingsRegular,
  ShieldCheckmarkRegular,
  ShoppingBagRegular,
  SignOutRegular,
  VehicleTruckProfileRegular,
  VideoClipRegular,
  WalletRegular,
  WeatherMoonRegular,
  WeatherSunnyRegular,
  WifiOffRegular,
} from '@fluentui/react-icons';
import { MotionConfig, motion, useReducedMotion } from 'motion/react';
import { useEffect, useMemo, useState, type ReactElement, type ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import type { CountryCode, Language, ThemePreference } from '../api/types';
import {
  ALL_ACTIVE_LANGUAGES,
  COUNTRY_OPTIONS,
  LANGUAGE_METADATA,
  getLanguagesForCountry,
  isSupportedCountry,
  isSupportedLanguage,
  t,
  type TranslationKey,
} from '../i18n/translations';
import { ROLE_DEFINITIONS } from '../rbac/matrix';
import { getPortalForRole, type PortalNavGroup, type PortalNavItem } from '../rbac/portals';
import type { RoleId } from '../rbac/types';
import { useAuth } from '../state/AuthProvider';
import { useFarm } from '../state/FarmProvider';
import { darkTheme, lightTheme } from '../theme';
import { DataStateSwitcher } from './DataStateSwitcher';

function assetUrl(path: string): string {
  const base = import.meta.env.BASE_URL || '/';
  return `${base.replace(/\/$/, '')}/${path.replace(/^\//, '')}`;
}

function iconForNavItem(id: string): ReactElement {
  if (id === 'overview') return <HomeRegular />;
  if (id === 'flocks') return <PeopleRegular />;
  if (id === 'eggs') return <FoodEggRegular />;
  if (id === 'houses') return <BuildingRegular />;
  if (id === 'vision' || id === 'vision-egg' || id === 'cv-flock' || id === 'cv-egg' || id === 'cv-cameras' || id === 'cv-history') return <VideoClipRegular />;
  if (id === 'predict') return <ChartMultipleRegular />;
  if (id === 'alerts' || id === 'disease-community') return <AlertRegular />;
  if (id === 'farm-geo') return <GlobeLocationRegular />;
  if (id === 'weather') return <WeatherSunnyRegular />;
  if (id === 'analytics' || id === 'gov-analytics' || id === 'res-analytics') return <DataBarVerticalRegular />;
  if (id === 'reports' || id === 'gov-reports') return <DocumentBulletListRegular />;
  if (id === 'localvoice' || id === 'localvoice-offline' || id === 'lv-assistant' || id === 'lv-voice' || id === 'lv-langs') return <LocalLanguageRegular />;
  if (id.includes('herbal') || id === 'vet-herbal' || id === 'res-herbal' || id === 'lv-herbal' || id === 'market-herbs') return <LeafTwoRegular />;
  if (id === 'circular-fertilizer' || id === 'circular-biogas') return <LeafTwoRegular />;
  if (id === 'circular-hub' || id === 'circular-manure' || id === 'circular-partners') return <ArrowSyncRegular />;
  if (id.includes('vet') || id === 'ft-health' || id === 'disease-intel' || id === 'gov-disease') return <HeartPulseRegular />;
  if (id.includes('market') || id.includes('buyer') || id.includes('supplier') || id.includes('hatchery')) return <ShoppingBagRegular />;
  if (id === 'knowledge' || id === 'lv-knowledge') return <BookOpenRegular />;
  if (id === 'cooperative' || id === 'connect-coop') return <PeopleCommunityRegular />;
  if (id === 'sensors' || id === 'admin-devices') return <DeviceEqRegular />;
  if (id === 'finance' || id === 'ft-finance' || id.startsWith('fin-') || id.startsWith('fcc-')) return <WalletRegular />;
  if (id === 'traceability' || id === 'ft-traceability' || id === 'ft-identity' || id === 'connect-permissions') return <ShieldCheckmarkRegular />;
  if (id === 'partners' || id === 'admin-partners' || id === 'connect-institutions' || id === 'connect-integrations') return <BuildingRegular />;
  if (id === 'sync' || id === 'admin-sync') return <ArrowSyncRegular />;
  if (id.startsWith('log-')) return <VehicleTruckProfileRegular />;
  if (id.startsWith('dev-') || id === 'connect-apis') return <CodeRegular />;
  if (id.startsWith('admin')) return <PersonSettingsRegular />;
  if (id === 'settings' || id === 'admin-settings') return <SettingsRegular />;
  return <HomeRegular />;
}

function isDarkPreference(preference: ThemePreference, systemDark: boolean): boolean {
  return preference === 'dark' || (preference === 'system' && systemDark);
}

function resolveNavLabel(item: PortalNavItem, language: Language): string {
  if (item.translationKey) {
    return t(language, item.translationKey as TranslationKey);
  }
  return item.label;
}

function groupHasActiveRoute(group: PortalNavGroup, pathname: string, search: string): boolean {
  const normPath = pathname === '/overview' ? '/' : pathname;
  const full = `${normPath}${search}`;
  return group.items.some((item) => {
    if (item.route === full) return true;
    return !item.route.includes('?') && item.route === normPath && !search;
  });
}

function NavigationGroup({
  group,
  isOpen,
  onToggle,
  onNavigate,
}: {
  group: PortalNavGroup;
  isOpen: boolean;
  onToggle: () => void;
  onNavigate?: () => void;
}) {
  const { state } = useFarm();
  const location = useLocation();
  const navigate = useNavigate();
  const normPath = location.pathname === '/overview' ? '/' : location.pathname;
  const currentFull = `${normPath}${location.search}`;
  const selectedRoute =
    group.items.find((item) => item.route === currentFull)?.route
    ?? group.items.find((item) => !item.route.includes('?') && item.route === normPath && !location.search)?.route
    ?? '';

  return (
    <section className="nav-group" aria-label={group.label}>
      <button
        type="button"
        className="nav-group__toggle"
        aria-expanded={isOpen}
        onClick={onToggle}
      >
        <span className="nav-group__label">
          {group.translationKey ? t(state.settings.language, group.translationKey as TranslationKey) : group.label}
        </span>
        <span className="nav-group__chevron" aria-hidden="true">
          {isOpen ? <ChevronDownRegular /> : <ChevronRightRegular />}
        </span>
      </button>
      {isOpen ? (
        <TabList
          vertical
          selectedValue={selectedRoute}
          className="navigation-tabs"
          onTabSelect={(_, data) => {
            const item = group.items.find((entry) => entry.route === data.value);
            if (item) {
              navigate(item.route);
              onNavigate?.();
            }
          }}
        >
          {group.items.map((item) => (
            <Tab
              key={item.id}
              value={item.route}
              icon={iconForNavItem(item.id)}
              onClick={() => {
                navigate(item.route);
                onNavigate?.();
              }}
            >
              {resolveNavLabel(item, state.settings.language)}
            </Tab>
          ))}
        </TabList>
      ) : null}
    </section>
  );
}

interface EcosystemSidebarTile {
  id: string;
  title: string;
  subtitle: string;
  image: string;
  route: string;
  tag: string;
}

const ECOSYSTEM_GALLERY_ITEMS: EcosystemSidebarTile[] = [
  {
    id: 'eco-vision',
    title: 'Computer Vision',
    subtitle: 'Flock & Egg AI Counting',
    image: 'images/vision-detected.jpg',
    route: '/portal/vision',
    tag: 'ModelArts AI',
  },
  {
    id: 'eco-voice',
    title: 'LocalVoice AI',
    subtitle: 'Multilingual Acoustics',
    image: 'images/voice-phone.jpg',
    route: '/localvoice',
    tag: 'MindSpore',
  },
  {
    id: 'eco-herbal',
    title: 'Herbal Network',
    subtitle: 'Ethnovet Repository',
    image: 'images/herbal-mortar.jpg',
    route: '/portal/herbal-network',
    tag: 'Validated Herbs',
  },
  {
    id: 'eco-connect',
    title: 'Credit Coin (FCC)',
    subtitle: 'Collateral-Free Loans',
    image: 'images/card-connect.jpg',
    route: '/credit-coin',
    tag: '1 FCC = UGX 1',
  },
  {
    id: 'eco-disease',
    title: 'Disease Intel',
    subtitle: 'Geo Early Warning',
    image: 'images/hero-chickens.jpg',
    route: '/disease-intelligence',
    tag: 'Surveillance',
  },
  {
    id: 'eco-security',
    title: 'Cloud Security',
    subtitle: '14-Role RBAC & Audit',
    image: 'images/server-shield.jpg',
    route: '/admin/security',
    tag: 'IAM + WAF',
  },
  {
    id: 'eco-cameras',
    title: 'Coop Cameras',
    subtitle: 'Edge Telemetry Feeds',
    image: 'images/card-camera.jpg',
    route: '/portal/vision',
    tag: 'Atlas Edge',
  },
  {
    id: 'eco-marketplace',
    title: 'Marketplace',
    subtitle: 'Buyers & Poultry Inputs',
    image: 'images/sidebar-rooster.jpg',
    route: '/marketplace',
    tag: 'Value Chain',
  },
  {
    id: 'eco-botanical',
    title: 'Botanical Lab',
    subtitle: 'Herb Identification',
    image: 'images/card-herbs.jpg',
    route: '/portal/herbal-network',
    tag: 'OBS Research',
  },
  {
    id: 'eco-field-voice',
    title: 'Voice Co-Pilot',
    subtitle: 'Offline Audio Alerts',
    image: 'images/card-mic.jpg',
    route: '/localvoice',
    tag: 'Luganda / Runyoro',
  },
];

function MainNavigation({ groups, onNavigate }: { groups: PortalNavGroup[]; onNavigate?: () => void }) {
  const location = useLocation();
  const navigate = useNavigate();
  const { actor, signOut } = useAuth();
  const isChiefAdminView =
    actor?.activeRoleId === 'platform_super_admin' || location.pathname.startsWith('/admin');
  const [spotlightIndex, setSpotlightIndex] = useState(0);
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = {};
    groups.forEach((g, idx) => {
      initial[g.id] = idx === 0 || groupHasActiveRoute(g, location.pathname, location.search);
    });
    return initial;
  });

  useEffect(() => {
    setOpenGroups((prev) => {
      const next = { ...prev };
      let changed = false;
      for (const g of groups) {
        if (groupHasActiveRoute(g, location.pathname, location.search) && !next[g.id]) {
          next[g.id] = true;
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  }, [groups, location.pathname, location.search]);

  return (
    <nav className="sidebar-nav" aria-label="Main navigation">
      <div className="sidebar-groups">
        {groups.map((group) => (
          <NavigationGroup
            key={group.id}
            group={group}
            isOpen={Boolean(openGroups[group.id])}
            onToggle={() => setOpenGroups((prev) => ({ ...prev, [group.id]: !prev[group.id] }))}
            onNavigate={onNavigate}
          />
        ))}
      </div>

      <div className="sidebar-utilities">
        <button type="button" className="sidebar-util-btn" onClick={() => { navigate('/settings'); onNavigate?.(); }}>
          <SettingsRegular />
          <span>Settings</span>
        </button>
        <button type="button" className="sidebar-util-btn" onClick={() => { navigate('/knowledge'); onNavigate?.(); }}>
          <QuestionCircleRegular />
          <span>Help &amp; Support</span>
        </button>
        <button
          type="button"
          className="sidebar-util-btn"
          onClick={() => {
            if (actor) signOut();
            navigate('/auth');
            onNavigate?.();
          }}
        >
          <SignOutRegular />
          <span>{actor ? 'Logout' : 'Sign In / Sign Up'}</span>
        </button>
      </div>

      <section
        className={isChiefAdminView ? 'sidebar-eco-gallery sidebar-eco-gallery--admin' : 'sidebar-eco-gallery'}
        aria-label="FLOCKORA System Ecosystem Showcase"
      >
        <div className="sidebar-eco-header">
          <span className="sidebar-eco-eyebrow">SYSTEM ECOSYSTEM</span>
          <span className="sidebar-eco-count">
            {isChiefAdminView ? `${ECOSYSTEM_GALLERY_ITEMS.length} Modules` : 'Connected'}
          </span>
        </div>

        {(() => {
          const spotlight = ECOSYSTEM_GALLERY_ITEMS[spotlightIndex % ECOSYSTEM_GALLERY_ITEMS.length]!;
          const gridItems = isChiefAdminView
            ? ECOSYSTEM_GALLERY_ITEMS.filter((item) => item.id !== spotlight.id)
            : ECOSYSTEM_GALLERY_ITEMS.slice(0, 4);
          return (
            <>
              <button
                type="button"
                className="sidebar-eco-spotlight"
                onClick={() => {
                  navigate(spotlight.route);
                  onNavigate?.();
                }}
              >
                <img
                  src={assetUrl(spotlight.image)}
                  alt={`${spotlight.title} — ${spotlight.subtitle}`}
                  className="sidebar-eco-spotlight-img"
                />
                <div className="sidebar-eco-spotlight-scrim">
                  <span className="sidebar-eco-pill">{spotlight.tag}</span>
                  <strong>{spotlight.title}</strong>
                  <span>{spotlight.subtitle}</span>
                </div>
              </button>

              {isChiefAdminView ? (
                <div className="sidebar-eco-dots" role="tablist" aria-label="Spotlight module selector">
                  {ECOSYSTEM_GALLERY_ITEMS.map((item, idx) => (
                    <button
                      key={`dot-${item.id}`}
                      type="button"
                      className={idx === spotlightIndex % ECOSYSTEM_GALLERY_ITEMS.length ? 'sidebar-eco-dot sidebar-eco-dot--active' : 'sidebar-eco-dot'}
                      aria-label={`Spotlight ${item.title}`}
                      onClick={() => setSpotlightIndex(idx)}
                    />
                  ))}
                </div>
              ) : null}

              <div className="sidebar-eco-mosaic">
                {gridItems.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className="sidebar-eco-tile"
                    title={`${item.title}: ${item.subtitle}`}
                    onClick={() => {
                      navigate(item.route);
                      onNavigate?.();
                    }}
                  >
                    <img
                      src={assetUrl(item.image)}
                      alt={item.title}
                      className="sidebar-eco-tile-img"
                      loading="lazy"
                    />
                    <div className="sidebar-eco-tile-scrim">
                      <span className="sidebar-eco-tile-tag">{item.tag}</span>
                      <strong>{item.title}</strong>
                    </div>
                  </button>
                ))}
              </div>
            </>
          );
        })()}
      </section>
    </nav>
  );
}

interface SearchResultItem {
  id: string;
  label: string;
  category: string;
  route: string;
}

function HeaderBar({
  toggleTheme,
  isDark,
  flatNavItems,
  mobileMenuOpen,
  onToggleMobileMenu,
}: {
  toggleTheme: () => void;
  isDark: boolean;
  flatNavItems: PortalNavItem[];
  mobileMenuOpen: boolean;
  onToggleMobileMenu: () => void;
}) {
  const { state, dispatch } = useFarm();
  const { actor, switchRole } = useAuth();
  const navigate = useNavigate();
  const language = state.settings.language;
  const portal = actor ? getPortalForRole(actor.activeRoleId) : null;
  const openAlerts = state.extension.alerts.filter((a) => a.status !== 'Acknowledged');

  const [searchQuery, setSearchQuery] = useState('');
  const [alertsOpen, setAlertsOpen] = useState(false);

  const searchResults = useMemo<SearchResultItem[]>(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    const items: SearchResultItem[] = [];
    for (const nav of flatNavItems) {
      if (nav.label.toLowerCase().includes(q)) {
        items.push({ id: `nav-${nav.id}`, label: nav.label, category: 'Page', route: nav.route });
      }
    }
    for (const flock of state.flocks) {
      if (flock.id.toLowerCase().includes(q) || flock.breed.toLowerCase().includes(q) || flock.house.toLowerCase().includes(q)) {
        items.push({ id: `flock-${flock.id}`, label: `${flock.id} · ${flock.breed} (${flock.birds} birds)`, category: 'Flock', route: '/flocks' });
      }
    }
    for (const partner of state.partners) {
      if (partner.name.toLowerCase().includes(q) || partner.category.toLowerCase().includes(q)) {
        items.push({ id: `partner-${partner.id}`, label: `${partner.name} (${partner.category})`, category: 'Partner', route: '/partners' });
      }
    }
    for (const herb of state.extension.herbalNetwork?.records ?? []) {
      if (herb.commonName.toLowerCase().includes(q) || herb.scientificName.toLowerCase().includes(q)) {
        items.push({ id: `herb-${herb.id}`, label: `${herb.commonName} (${herb.scientificName})`, category: 'Herb', route: '/herbal' });
      }
    }
    return items.slice(0, 7);
  }, [searchQuery, flatNavItems, state.flocks, state.partners, state.extension.herbalNetwork]);

  return (
    <header className="app-header">
      <div className="header-brand-zone">
        <button
          type="button"
          className="mobile-drawer-toggle"
          aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
          aria-expanded={mobileMenuOpen}
          onClick={onToggleMobileMenu}
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
            <line x1="3" y1="6" x2="21" y2="6" />
            <line x1="3" y1="12" x2="21" y2="12" />
            <line x1="3" y1="18" x2="21" y2="18" />
          </svg>
        </button>
        <button
          type="button"
          className="brand-link"
          onClick={() => navigate(portal ? portal.homeRoute : '/auth')}
          aria-label="FLOCKORA portal home"
        >
          <img src={assetUrl('images/flockora-logo.jpg')} alt="FLOCKORA" className="brand-emblem" />
          <span className="brand-text-col">
            <span className="brand-name">FLOCKORA</span>
            <span className="brand-tagline">Connect • Innovate • Thrive</span>
          </span>
        </button>
      </div>

      <div className="header-main-zone">
        <div className="header-search-wrap">
          <SearchRegular className="header-search-icon" aria-hidden="true" />
          <input
            type="search"
            className="header-search-input"
            placeholder="Search anything..."
            aria-label="Search anything in FLOCKORA"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && searchResults.length > 0) {
                navigate(searchResults[0]!.route);
                setSearchQuery('');
              }
            }}
          />
          {searchResults.length > 0 ? (
            <div className="header-search-results" role="listbox" aria-label="Search suggestions">
              {searchResults.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className="header-search-item"
                  onClick={() => {
                    navigate(item.route);
                    setSearchQuery('');
                  }}
                >
                  <span>{item.label}</span>
                  <Badge appearance="tint" color="brand" size="small">{item.category}</Badge>
                </button>
              ))}
            </div>
          ) : null}
        </div>

        <div className="header-actions">
          <div className="header-lang-pill" aria-label="Select country and active languages">
            <GlobeRegular className="header-lang-icon" />
            <Dropdown
              size="small"
              aria-label="Country"
              className="header-country-dropdown"
              style={{ minWidth: 86 }}
              value={COUNTRY_OPTIONS.find((c) => c.code === (state.settings.country ?? 'UG'))?.name ?? 'Uganda'}
              selectedOptions={[state.settings.country ?? 'UG']}
              onOptionSelect={(_, d) => {
                if (isSupportedCountry(d.optionValue)) {
                  const nextCountry: CountryCode = d.optionValue;
                  const langs = getLanguagesForCountry(nextCountry);
                  const nextLang = langs.includes(language) ? language : langs[0]!;
                  dispatch({ type: 'update-settings', settings: { country: nextCountry, language: nextLang } });
                }
              }}
            >
              {COUNTRY_OPTIONS.map((c) => (
                <Option key={c.code} value={c.code} text={c.name}>
                  {c.name} ({c.languages.length})
                </Option>
              ))}
            </Dropdown>
            <span style={{ color: '#cbd5e1', userSelect: 'none' }}>|</span>
            <Dropdown
              size="small"
              aria-label="Language"
              className="header-lang-dropdown"
              value={LANGUAGE_METADATA[language]?.label ?? 'English'}
              selectedOptions={[language]}
              onOptionSelect={(_, d) => {
                if (isSupportedLanguage(d.optionValue)) {
                  dispatch({ type: 'update-settings', settings: { language: d.optionValue } });
                }
              }}
            >
              {Array.from(
                new Set([
                  ...getLanguagesForCountry(state.settings.country ?? 'UG'),
                  ...ALL_ACTIVE_LANGUAGES,
                ]),
              ).map((code) => {
                const inCountry = getLanguagesForCountry(state.settings.country ?? 'UG').includes(code);
                return (
                  <Option key={code} value={code} text={LANGUAGE_METADATA[code].label}>
                    {LANGUAGE_METADATA[code].label}{inCountry ? ` · ${state.settings.country ?? 'UG'}` : ''}
                  </Option>
                );
              })}
            </Dropdown>
          </div>

          <div className="header-bell-wrap">
            <button
              type="button"
              className="header-bell-btn"
              aria-label={`Notifications (${openAlerts.length} open)`}
              onClick={() => setAlertsOpen((v) => !v)}
            >
              <AlertRegular />
              {openAlerts.length > 0 ? (
                <span className="header-bell-badge">{openAlerts.length}</span>
              ) : null}
            </button>
            {alertsOpen ? (
              <div className="header-alerts-popover" role="dialog" aria-label="Open farm alerts">
                <div className="header-alerts-head">
                  <strong>Farm Alerts ({openAlerts.length})</strong>
                  <Button size="small" appearance="subtle" onClick={() => { setAlertsOpen(false); navigate('/alerts'); }}>
                    View all
                  </Button>
                </div>
                {openAlerts.length === 0 ? (
                  <Text size={200} className="muted-copy">No open alerts.</Text>
                ) : (
                  openAlerts.slice(0, 4).map((alert) => (
                    <button
                      key={alert.id}
                      type="button"
                      className="header-alert-item"
                      onClick={() => {
                        setAlertsOpen(false);
                        navigate('/alerts');
                      }}
                    >
                      <span className="header-alert-title">{alert.title}</span>
                      <Badge size="small" color={alert.severity === 'High' ? 'danger' : 'warning'}>{alert.severity}</Badge>
                    </button>
                  ))
                )}
              </div>
            ) : null}
          </div>

          <Button
            appearance="subtle"
            size="small"
            className="header-theme-btn"
            aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
            title={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
            icon={isDark ? <WeatherSunnyRegular /> : <WeatherMoonRegular />}
            onClick={toggleTheme}
          />

          <div className="header-user-pill">
            {actor?.avatarDataUrl ? (
              <img
                src={actor.avatarDataUrl}
                alt={actor.fullName}
                className="header-avatar"
              />
            ) : (
              <Avatar name={actor ? actor.fullName : 'Guest'} size={36} color="brand" />
            )}
            <div className="header-user-meta">
              <button
                type="button"
                className="header-user-name-btn"
                onClick={() => navigate('/auth')}
                aria-label="Sign In / Sign Up"
              >
                {actor ? actor.fullName : 'Sign In / Sign Up'}
              </button>
              {actor && actor.approvedRoleIds.length > 1 ? (
                <Dropdown
                  size="small"
                  aria-label="Switch active role workspace"
                  className="header-role-select"
                  value={ROLE_DEFINITIONS[actor.activeRoleId].name}
                  selectedOptions={[actor.activeRoleId]}
                  onOptionSelect={(_, d) => {
                    if (d.optionValue && d.optionValue in ROLE_DEFINITIONS) {
                      const nextRole = d.optionValue as RoleId;
                      const res = switchRole(nextRole);
                      if (res.ok) navigate(getPortalForRole(nextRole).homeRoute);
                    }
                  }}
                >
                  {actor.approvedRoleIds.map((rId) => (
                    <Option key={rId} value={rId} text={ROLE_DEFINITIONS[rId].name}>
                      {ROLE_DEFINITIONS[rId].name}
                    </Option>
                  ))}
                </Dropdown>
              ) : (
                <button
                  type="button"
                  className="header-user-role-btn"
                  onClick={() => navigate('/auth')}
                >
                  {actor ? ROLE_DEFINITIONS[actor.activeRoleId].name : 'Guest · Switch role'}
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}

function RouteTransition({ children }: { children: ReactNode }) {
  const location = useLocation();
  const reduceMotion = useReducedMotion();
  return (
    <motion.div
      key={location.pathname}
      className="route-content"
      initial={{ opacity: 0, y: reduceMotion ? 0 : 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: reduceMotion ? 0 : 0.2, ease: [0.4, 0, 0.2, 1] }}
    >
      {children}
    </motion.div>
  );
}

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export function AppShell({ children }: { children: ReactNode }) {
  const { state, setTheme } = useFarm();
  const { actor, can } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [systemDark, setSystemDark] = useState(() => window.matchMedia('(prefers-color-scheme: dark)').matches);
  const [networkOnline, setNetworkOnline] = useState(() => (typeof navigator !== 'undefined' ? navigator.onLine : true));
  const [offlineReady, setOfflineReady] = useState(false);
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const isDark = isDarkPreference(state.settings.theme, systemDark);
  const resolvedTheme = isDark ? darkTheme : lightTheme;

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname, location.search]);

  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const updateSystemTheme = (event: MediaQueryListEvent) => setSystemDark(event.matches);
    media.addEventListener('change', updateSystemTheme);

    const onOnline = () => setNetworkOnline(true);
    const onOffline = () => setNetworkOnline(false);
    const onOfflineReady = () => setOfflineReady(true);
    const onBeforeInstall = (ev: Event) => {
      ev.preventDefault();
      setInstallPrompt(ev as BeforeInstallPromptEvent);
    };

    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    window.addEventListener('flockora-pwa-offline-ready', onOfflineReady);
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    return () => {
      media.removeEventListener('change', updateSystemTheme);
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('flockora-pwa-offline-ready', onOfflineReady);
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
    };
  }, []);

  const authorizedGroups = useMemo<PortalNavGroup[]>(() => {
    if (!actor) {
      return [
        {
          id: 'auth',
          label: 'Access',
          items: [{ id: 'auth', label: 'Sign in & Portals', route: '/auth', requiredResource: 'local_voice', requiredAction: 'view' }],
        },
      ];
    }
    const portal = getPortalForRole(actor.activeRoleId);
    return portal.navGroups
      .map((group) => ({
        ...group,
        items: group.items.filter((item) => can(item.requiredAction, item.requiredResource).allowed),
      }))
      .filter((group) => group.items.length > 0);
  }, [actor, can]);

  const flatItems = useMemo(() => authorizedGroups.flatMap((group) => group.items), [authorizedGroups]);
  const currentFull = `${location.pathname === '/overview' ? '/' : location.pathname}${location.search}`;
  const selectedMobileRoute =
    flatItems.find((item) => item.route === currentFull)?.route
    ?? flatItems.find((item) => item.route === location.pathname)?.route
    ?? '';

  const toggleTheme = () => {
    const nextPreference: ThemePreference = isDark ? 'light' : 'dark';
    setTheme(nextPreference);
  };

  return (
    <FluentProvider theme={resolvedTheme}>
      <div className={isDark ? 'app app--dark' : 'app'}>
      <MotionConfig reducedMotion="user">
        <div className="app-frame">
          <HeaderBar
            toggleTheme={toggleTheme}
            isDark={isDark}
            flatNavItems={flatItems}
            mobileMenuOpen={mobileMenuOpen}
            onToggleMobileMenu={() => setMobileMenuOpen((v) => !v)}
          />
          {(!networkOnline || state.settings.offlineMode || offlineReady || installPrompt) ? (
            <div className="pwa-status-strip" role="status">
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                {!networkOnline || state.settings.offlineMode ? <WifiOffRegular /> : <ShieldCheckmarkRegular />}
                <span>
                  {!networkOnline || state.settings.offlineMode
                    ? 'Offline Mode Active — Cached PWA shell & local storage keep all farm records operational.'
                    : 'FLOCKORA PWA ready for offline installation · Local storage active.'}
                </span>
              </div>
              {installPrompt ? (
                <Button
                  size="small"
                  appearance="primary"
                  icon={<ArrowDownloadRegular />}
                  onClick={() => {
                    void installPrompt.prompt().then(() => setInstallPrompt(null));
                  }}
                >
                  Install FLOCKORA App
                </Button>
              ) : null}
            </div>
          ) : null}
          <div className="app-workspace">
            {mobileMenuOpen ? (
              <div
                className="mobile-drawer-backdrop"
                aria-hidden="true"
                onClick={() => setMobileMenuOpen(false)}
              />
            ) : null}
            <aside className={mobileMenuOpen ? 'app-sidebar app-sidebar--drawer-open' : 'app-sidebar'}>
              <div className="mobile-drawer-header">
                <strong style={{ color: '#ffffff', fontSize: 15 }}>FLOCKORA Menu</strong>
                <Button size="small" appearance="subtle" style={{ color: '#ffffff' }} onClick={() => setMobileMenuOpen(false)}>
                  Close ✕
                </Button>
              </div>
              <MainNavigation groups={authorizedGroups} onNavigate={() => setMobileMenuOpen(false)} />
            </aside>
            <TabList
              vertical={false}
              className="mobile-navigation"
              selectedValue={selectedMobileRoute}
              aria-label="Mobile main navigation"
              onTabSelect={(_, data) => {
                const item = flatItems.find((entry) => entry.route === data.value);
                if (item) navigate(item.route);
              }}
            >
              {flatItems.map((item) => (
                <MobileNavigationTab
                  key={item.id}
                  route={item.route}
                  icon={iconForNavItem(item.id)}
                  label={resolveNavLabel(item, state.settings.language)}
                />
              ))}
            </TabList>
            <main className="app-main" id="main-content">
              <RouteTransition>{children}</RouteTransition>
            </main>
          </div>
          <DataStateSwitcher />
        </div>
      </MotionConfig>
      </div>
    </FluentProvider>
  );
}

function MobileNavigationTab({ route, icon, label }: { route: string; icon: ReactElement; label: string }) {
  const navigate = useNavigate();
  return <Tab value={route} icon={icon} onClick={() => navigate(route)} aria-label={label}>{label}</Tab>;
}
