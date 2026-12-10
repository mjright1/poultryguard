import {
  Avatar,
  Badge,
  Button,
  Card,
  FluentProvider,
  Tab,
  TabList,
  Text,
  Toolbar,
  ToolbarButton,
} from '@fluentui/react-components';
import {
  ArrowSyncRegular,
  AlertRegular,
  BookOpenRegular,
  BuildingRegular,
  ChartMultipleRegular,
  DataBarVerticalRegular,
  DeviceEqRegular,
  DocumentBulletListRegular,
  FoodEggRegular,
  GlobeLocationRegular,
  HomeRegular,
  PeopleRegular,
  PeopleCommunityRegular,
  PersonSettingsRegular,
  SettingsRegular,
  ShoppingBagRegular,
  ShieldCheckmarkRegular,
  WalletRegular,
  WeatherMoonRegular,
  WeatherSunnyRegular as WeatherSunnyIcon,
  WeatherSunnyRegular,
} from '@fluentui/react-icons';
import { MotionConfig, motion, useReducedMotion } from 'motion/react';
import { useEffect, useState, type ReactElement, type ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import type { ThemePreference } from '../api/types';
import { t, type TranslationKey } from '../i18n/translations';
import { useFarm } from '../state/FarmProvider';
import { darkTheme, lightTheme } from '../theme';
import { DataStateSwitcher } from './DataStateSwitcher';

const routeDefinitions = [
  { route: '/', key: 'overview' as const, icon: <HomeRegular /> },
  { route: '/flocks', key: 'flocks' as const, icon: <PeopleRegular /> },
  { route: '/eggs', key: 'eggs' as const, icon: <FoodEggRegular /> },
  { route: '/houses', key: 'houses' as const, icon: <BuildingRegular /> },
  { route: '/predict', key: 'predict' as const, icon: <ChartMultipleRegular /> },
  { route: '/alerts', key: 'alerts' as const, icon: <AlertRegular /> },
  { route: '/farm-geo', key: 'farmGeo' as const, icon: <GlobeLocationRegular /> },
  { route: '/weather', key: 'weather' as const, icon: <WeatherSunnyIcon /> },
  { route: '/analytics', key: 'analytics' as const, icon: <DataBarVerticalRegular /> },
  { route: '/reports', key: 'reports' as const, icon: <DocumentBulletListRegular /> },
  { route: '/market', key: 'market' as const, icon: <ShoppingBagRegular /> },
  { route: '/knowledge', key: 'knowledge' as const, icon: <BookOpenRegular /> },
  { route: '/cooperative', key: 'cooperative' as const, icon: <PeopleCommunityRegular /> },
  { route: '/sensors', key: 'sensors' as const, icon: <DeviceEqRegular /> },
  { route: '/finance', key: 'finance' as const, icon: <WalletRegular /> },
  { route: '/traceability', key: 'traceability' as const, icon: <ShieldCheckmarkRegular /> },
  { route: '/partners', key: 'partners' as const, icon: <BuildingRegular /> },
  { route: '/sync', key: 'sync' as const, icon: <ArrowSyncRegular /> },
  { route: '/admin', key: 'admin' as const, icon: <PersonSettingsRegular /> },
  { route: '/settings', key: 'settings' as const, icon: <SettingsRegular /> },
];

const navigationGroups = [
  { label: 'workspace' as const, routes: ['/', '/flocks', '/eggs', '/houses'] },
  { label: 'monitoring' as const, routes: ['/predict', '/alerts', '/farm-geo', '/weather', '/analytics', '/reports'] },
  { label: 'farmTools' as const, routes: ['/market', '/knowledge', '/cooperative', '/sensors', '/finance'] },
  { label: 'connections' as const, routes: ['/traceability', '/partners', '/sync'] },
  { label: 'administration' as const, routes: ['/admin', '/settings'] },
];

function isDarkPreference(preference: ThemePreference, systemDark: boolean): boolean {
  return preference === 'dark' || (preference === 'system' && systemDark);
}

function NavigationGroup({ routes, label }: { routes: string[]; label: TranslationKey }) {
  const { state } = useFarm();
  const location = useLocation();
  const navigate = useNavigate();
  const items = routeDefinitions.filter((item) => routes.includes(item.route));
  const selectedRoute = location.pathname === '/overview' ? '/' : location.pathname;
  return (
    <section className="nav-group" aria-label={label}>
      <Text className="nav-group__label" size={200} weight="semibold">{t(state.settings.language, label)}</Text>
      <TabList
        vertical
        selectedValue={selectedRoute}
        className="navigation-tabs"
        onTabSelect={(_, data) => {
          const route = routeDefinitions.find((item) => item.route === data.value);
          if (route) navigate(route.route);
        }}
      >
        {items.map((item) => (
          <Tab key={item.route} value={item.route} icon={item.icon} onClick={() => navigate(item.route)}>
            {t(state.settings.language, item.key)}
          </Tab>
        ))}
      </TabList>
    </section>
  );
}

function MainNavigation() {
  return (
    <nav className="sidebar-nav" aria-label="Main navigation">
      {navigationGroups.map((group) => (
        <NavigationGroup key={group.label} routes={group.routes} label={group.label} />
      ))}
      <CardStatus />
    </nav>
  );
}

function CardStatus() {
  const { state } = useFarm();
  const queuedCount = state.syncQueue.filter((item) => item.status === 'Queued').length;
  return (
    <Card className="farm-status-card">
      <div className="status-card__title">
        <span className="status-dot" aria-hidden="true" />
        <Text weight="semibold">{t(state.settings.language, 'farmStatus')}</Text>
        <Badge appearance="filled" color={state.settings.offlineMode ? 'warning' : 'success'}>
          {state.settings.offlineMode ? t(state.settings.language, 'offlineMode') : 'Online'}
        </Badge>
      </div>
      <Text size={200}>{queuedCount} updates waiting · saved on this device</Text>
    </Card>
  );
}

function HeaderBar({ toggleTheme, isDark }: { toggleTheme: () => void; isDark: boolean }) {
  const { state } = useFarm();
  const location = useLocation();
  const navigate = useNavigate();
  const currentRoute = routeDefinitions.find((item) => item.route === (location.pathname === '/overview' ? '/' : location.pathname));
  const language = state.settings.language;
  const isSync = state.syncQueue.some((item) => item.status === 'Queued');
  return (
    <header className="app-header">
      <Toolbar className="header-toolbar">
        <Button
          appearance="subtle"
          className="brand-link"
          onClick={() => navigate('/')}
          aria-label="PoultryGuard overview"
        >
          <span className="brand-mark" aria-hidden="true"><FoodEggRegular /></span>
          <span className="brand-name">PoultryGuard</span>
        </Button>
        <div className="header-context">
          <Text weight="semibold">{currentRoute ? t(language, currentRoute.key) : 'PoultryGuard'}</Text>
          <Badge appearance="tint" color="success" icon={<span className="status-dot" />}>
            {t(language, 'localOnly')}
          </Badge>
        </div>
        <div className="header-actions">
          <ToolbarButton
            aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
            title={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
            icon={isDark ? <WeatherSunnyRegular /> : <WeatherMoonRegular />}
            onClick={toggleTheme}
          />
          <Button
            appearance="subtle"
            icon={<ArrowSyncRegular />}
            className={isSync ? 'header-sync header-sync--pending' : 'header-sync'}
            onClick={() => navigate('/sync')}
          >
            {isSync ? `${state.syncQueue.filter((item) => item.status === 'Queued').length} queued` : 'Synced'}
          </Button>
          <div className="profile-chip">
            <Avatar name={state.settings.profileName} size={32} color="brand" />
            <span className="profile-chip__name">{state.settings.profileName.split(' ')[0]}</span>
          </div>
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

export function AppShell({ children }: { children: ReactNode }) {
  const { state, setTheme } = useFarm();
  const location = useLocation();
  const navigate = useNavigate();
  const selectedRoute = location.pathname === '/overview' ? '/' : location.pathname;
  const [systemDark, setSystemDark] = useState(() => window.matchMedia('(prefers-color-scheme: dark)').matches);
  const isDark = isDarkPreference(state.settings.theme, systemDark);
  const resolvedTheme = isDark ? darkTheme : lightTheme;

  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const updateSystemTheme = (event: MediaQueryListEvent) => setSystemDark(event.matches);
    media.addEventListener('change', updateSystemTheme);
    return () => media.removeEventListener('change', updateSystemTheme);
  }, []);

  const toggleTheme = () => {
    const nextPreference: ThemePreference = isDark ? 'light' : 'dark';
    setTheme(nextPreference);
  };

  return (
    <FluentProvider theme={resolvedTheme} className={isDark ? 'app app--dark' : 'app'}>
      <MotionConfig reducedMotion="user">
        <div className="app-frame">
          <HeaderBar toggleTheme={toggleTheme} isDark={isDark} />
          <div className="app-workspace">
            <aside className="app-sidebar">
              <MainNavigation />
            </aside>
            <TabList
              vertical={false}
              className="mobile-navigation"
              selectedValue={selectedRoute}
              aria-label="Mobile main navigation"
              onTabSelect={(_, data) => {
                const route = routeDefinitions.find((item) => item.route === data.value);
                if (route) navigate(route.route);
              }}
            >
              {routeDefinitions.map((item) => (
                <MobileNavigationTab key={item.route} route={item.route} icon={item.icon} label={t(state.settings.language, item.key)} />
              ))}
            </TabList>
            <main className="app-main" id="main-content">
              <RouteTransition>{children}</RouteTransition>
              <footer className="app-footer">
                <span>PoultryGuard · {state.settings.farmName}</span>
                <span>Fictional local records · No external connection</span>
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
