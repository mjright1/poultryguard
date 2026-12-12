import {
  Avatar,
  Badge,
  Button,
  Card,
  Dropdown,
  FluentProvider,
  Option,
  Tab,
  TabList,
  Text,
  Toolbar,
  ToolbarButton,
} from '@fluentui/react-components';
import {
  ArrowDownloadRegular,
  ArrowSyncRegular,
  AlertRegular,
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
  HeartPulseRegular,
  HomeRegular,
  LeafTwoRegular,
  LocalLanguageRegular,
  PeopleRegular,
  PeopleCommunityRegular,
  PersonSettingsRegular,
  PersonSwapRegular,
  SettingsRegular,
  ShoppingBagRegular,
  ShieldCheckmarkRegular,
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
import type { Language, ThemePreference } from '../api/types';
import { t, type TranslationKey } from '../i18n/translations';
import { ROLE_DEFINITIONS } from '../rbac/matrix';
import { getPortalForRole, type PortalNavGroup, type PortalNavItem } from '../rbac/portals';
import type { RoleId } from '../rbac/types';
import { useAuth } from '../state/AuthProvider';
import { useFarm } from '../state/FarmProvider';
import { darkTheme, lightTheme } from '../theme';
import { DataStateSwitcher } from './DataStateSwitcher';

function iconForNavItem(id: string): ReactElement {
  if (id === 'overview') return <HomeRegular />;
  if (id === 'flocks') return <PeopleRegular />;
  if (id === 'eggs') return <FoodEggRegular />;
  if (id === 'houses') return <BuildingRegular />;
  if (id === 'vision') return <VideoClipRegular />;
  if (id === 'predict') return <ChartMultipleRegular />;
  if (id === 'alerts') return <AlertRegular />;
  if (id === 'farm-geo') return <GlobeLocationRegular />;
  if (id === 'weather') return <WeatherSunnyRegular />;
  if (id === 'analytics' || id === 'gov-analytics' || id === 'res-analytics') return <DataBarVerticalRegular />;
  if (id === 'reports' || id === 'gov-reports') return <DocumentBulletListRegular />;
  if (id === 'localvoice') return <LocalLanguageRegular />;
  if (id.includes('herbal') || id === 'vet-herbal' || id === 'res-herbal') return <LeafTwoRegular />;
  if (id.includes('vet')) return <HeartPulseRegular />;
  if (id.includes('market') || id.includes('buyer') || id.includes('supplier') || id.includes('hatchery')) return <ShoppingBagRegular />;
  if (id === 'knowledge') return <BookOpenRegular />;
  if (id === 'cooperative') return <PeopleCommunityRegular />;
  if (id === 'sensors') return <DeviceEqRegular />;
  if (id === 'finance' || id.startsWith('fin-')) return <WalletRegular />;
  if (id === 'traceability') return <ShieldCheckmarkRegular />;
  if (id === 'partners' || id === 'admin-partners') return <BuildingRegular />;
  if (id === 'sync') return <ArrowSyncRegular />;
  if (id.startsWith('log-')) return <VehicleTruckProfileRegular />;
  if (id.startsWith('dev-')) return <CodeRegular />;
  if (id.startsWith('admin')) return <PersonSettingsRegular />;
  if (id === 'settings') return <SettingsRegular />;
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
    const itemPath = item.route.split('?')[0];
    return item.route === full || itemPath === normPath;
  });
}

function NavigationGroup({
  group,
  isOpen,
  onToggle,
}: {
  group: PortalNavGroup;
  isOpen: boolean;
  onToggle: () => void;
}) {
  const { state } = useFarm();
  const location = useLocation();
  const navigate = useNavigate();
  const currentFull = `${location.pathname === '/overview' ? '/' : location.pathname}${location.search}`;
  const selectedRoute =
    group.items.find((item) => item.route === currentFull)?.route
    ?? group.items.find((item) => item.route.split('?')[0] === (location.pathname === '/overview' ? '/' : location.pathname))?.route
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
            if (item) navigate(item.route);
          }}
        >
          {group.items.map((item) => (
            <Tab key={item.id} value={item.route} icon={iconForNavItem(item.id)} onClick={() => navigate(item.route)}>
              {resolveNavLabel(item, state.settings.language)}
            </Tab>
          ))}
        </TabList>
      ) : null}
    </section>
  );
}

function MainNavigation({ groups }: { groups: PortalNavGroup[] }) {
  const location = useLocation();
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
      {groups.map((group) => (
        <NavigationGroup
          key={group.id}
          group={group}
          isOpen={Boolean(openGroups[group.id])}
          onToggle={() => setOpenGroups((prev) => ({ ...prev, [group.id]: !prev[group.id] }))}
        />
      ))}
      <CardStatus />
    </nav>
  );
}

function CardStatus() {
  const { state } = useFarm();
  const { actor } = useAuth();
  const queuedCount = state.syncQueue.filter((item) => item.status === 'Queued').length;
  return (
    <Card className="farm-status-card">
      <div className="status-card__title">
        <span className="status-dot" aria-hidden="true" />
        <Text weight="semibold">{actor ? ROLE_DEFINITIONS[actor.activeRoleId].name : 'Signed out'}</Text>
        <Badge appearance="filled" color={state.settings.offlineMode ? 'warning' : 'success'}>
          {state.settings.offlineMode ? t(state.settings.language, 'offlineMode') : 'Local RBAC'}
        </Badge>
      </div>
      <Text size={200}>{queuedCount} updates waiting · Connect • Innovate • Thrive</Text>
    </Card>
  );
}

function HeaderBar({ toggleTheme, isDark }: { toggleTheme: () => void; isDark: boolean }) {
  const { state } = useFarm();
  const { actor, can, switchRole } = useAuth();
  const navigate = useNavigate();
  const language = state.settings.language;
  const portal = actor ? getPortalForRole(actor.activeRoleId) : null;
  const isSync = state.syncQueue.some((item) => item.status === 'Queued');
  const canViewSync = can('view', 'sync_queue').allowed;

  return (
    <header className="app-header">
      <Toolbar className="header-toolbar">
        <Button
          appearance="subtle"
          className="brand-link"
          onClick={() => navigate(portal ? portal.homeRoute : '/auth')}
          aria-label="FLOCKORA portal home"
        >
          <span className="brand-mark" aria-hidden="true"><FoodEggRegular /></span>
          <span className="brand-name">FLOCKORA</span>
        </Button>
        <div className="header-context">
          <Text weight="semibold">{portal ? portal.title : 'Authentication'}</Text>
          {actor && actor.approvedRoleIds.length > 1 ? (
            <Dropdown
              size="small"
              aria-label="Switch active role workspace"
              value={ROLE_DEFINITIONS[actor.activeRoleId].name}
              selectedOptions={[actor.activeRoleId]}
              onOptionSelect={(_, d) => {
                if (d.optionValue && d.optionValue in ROLE_DEFINITIONS) {
                  const nextRole = d.optionValue as RoleId;
                  const res = switchRole(nextRole);
                  if (res.ok) navigate(getPortalForRole(nextRole).homeRoute);
                }
              }}
              style={{ minWidth: 180 }}
            >
              {actor.approvedRoleIds.map((rId) => (
                <Option key={rId} value={rId} text={ROLE_DEFINITIONS[rId].name}>
                  {ROLE_DEFINITIONS[rId].name}
                </Option>
              ))}
            </Dropdown>
          ) : (
            <Badge appearance="tint" color="success" icon={<span className="status-dot" />}>
              {actor ? ROLE_DEFINITIONS[actor.activeRoleId].name : 'Guest'}
            </Badge>
          )}
        </div>
        <div className="header-actions">
          <Button
            appearance="subtle"
            icon={<PersonSwapRegular />}
            onClick={() => navigate('/auth')}
            aria-label="Sign in, Sign up, and Portals"
          >
            Sign In / Sign Up
          </Button>
          <ToolbarButton
            aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
            title={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
            icon={isDark ? <WeatherSunnyRegular /> : <WeatherMoonRegular />}
            onClick={toggleTheme}
          />
          {canViewSync ? (
            <Button
              appearance="subtle"
              icon={<ArrowSyncRegular />}
              className={isSync ? 'header-sync header-sync--pending' : 'header-sync'}
              onClick={() => navigate('/sync')}
            >
              {isSync ? `${state.syncQueue.filter((item) => item.status === 'Queued').length} queued` : 'Synced'}
            </Button>
          ) : null}
          <Button appearance="subtle" onClick={() => navigate('/auth')} aria-label="Active profile">
            <div className="profile-chip" style={{ borderInlineStart: 0, paddingInlineStart: 0 }}>
              <Avatar name={actor?.fullName ?? t(language, 'profile')} size={32} color="brand" />
              <span className="profile-chip__name">{actor ? actor.fullName.split(' ')[0] : 'Sign in'}</span>
            </div>
          </Button>
        </div>
      </Toolbar>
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
      initial={{ opacity: 0, y: reduceMotion ? 0 : 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: reduceMotion ? 0 : 0.22, ease: [0.4, 0, 0.2, 1] }}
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
  const isDark = isDarkPreference(state.settings.theme, systemDark);
  const resolvedTheme = isDark ? darkTheme : lightTheme;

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
    <FluentProvider theme={resolvedTheme} className={isDark ? 'app app--dark' : 'app'}>
      <MotionConfig reducedMotion="user">
        <div className="app-frame">
          <HeaderBar toggleTheme={toggleTheme} isDark={isDark} />
          {(!networkOnline || state.settings.offlineMode || offlineReady || installPrompt) ? (
            <div className="pwa-status-strip" role="status">
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                {!networkOnline || state.settings.offlineMode ? <WifiOffRegular /> : <ShieldCheckmarkRegular />}
                <span>
                  {!networkOnline || state.settings.offlineMode
                    ? 'Offline Mode Active — Cached PWA shell & local IndexedDB storage keep all farm records operational.'
                    : 'FLOCKORA PWA ready for offline installation · Local IndexedDB & localStorage active.'}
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
            <aside className="app-sidebar">
              <MainNavigation groups={authorizedGroups} />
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
              <footer className="app-footer">
                <span>FLOCKORA · The Intelligent Poultry Ecosystem · Connect • Innovate • Thrive</span>
                <span>{actor ? `${actor.fullName} (${ROLE_DEFINITIONS[actor.activeRoleId].name})` : 'Unauthenticated'} · Local RBAC Demo</span>
              </footer>
            </main>
          </div>
          <DataStateSwitcher />
        </div>
      </MotionConfig>
    </FluentProvider>
  );
}

function MobileNavigationTab({ route, icon, label }: { route: string; icon: ReactElement; label: string }) {
  const navigate = useNavigate();
  return <Tab value={route} icon={icon} onClick={() => navigate(route)} aria-label={label}>{label}</Tab>;
}
