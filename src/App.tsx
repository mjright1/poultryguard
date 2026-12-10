import { Suspense, lazy } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from './components/AppShell';
import { FarmProvider } from './state/FarmProvider';
import { Body1, Skeleton, SkeletonItem } from '@fluentui/react-components';

const OverviewPage = lazy(() => import('./pages/OverviewPage').then((module) => ({ default: module.OverviewPage })));
const FlocksPage = lazy(() => import('./pages/FlocksPage').then((module) => ({ default: module.FlocksPage })));
const EggsPage = lazy(() => import('./pages/EggsPage').then((module) => ({ default: module.EggsPage })));
const PredictPage = lazy(() => import('./pages/PredictPage').then((module) => ({ default: module.PredictPage })));
const TraceabilityPage = lazy(() => import('./pages/TraceabilityPage').then((module) => ({ default: module.TraceabilityPage })));
const PartnersPage = lazy(() => import('./pages/PartnersPage').then((module) => ({ default: module.PartnersPage })));
const SyncPage = lazy(() => import('./pages/SyncPage').then((module) => ({ default: module.SyncPage })));
const SettingsPage = lazy(() => import('./pages/SettingsPage').then((module) => ({ default: module.SettingsPage })));
const HousesPage = lazy(() => import('./pages/AdditionalPages').then((module) => ({ default: module.HousesPage })));
const AlertsPage = lazy(() => import('./pages/AdditionalPages').then((module) => ({ default: module.AlertsPage })));
const FarmGeoPage = lazy(() => import('./pages/AdditionalPages').then((module) => ({ default: module.FarmGeoPage })));
const WeatherPage = lazy(() => import('./pages/AdditionalPages').then((module) => ({ default: module.WeatherPage })));
const ReportsPage = lazy(() => import('./pages/AdditionalPages').then((module) => ({ default: module.ReportsPage })));
const AnalyticsPage = lazy(() => import('./pages/AdditionalPages').then((module) => ({ default: module.AnalyticsPage })));
const MarketPage = lazy(() => import('./pages/AdditionalPages').then((module) => ({ default: module.MarketPage })));
const KnowledgePage = lazy(() => import('./pages/AdditionalPages').then((module) => ({ default: module.KnowledgePage })));
const CooperativePage = lazy(() => import('./pages/AdditionalPages').then((module) => ({ default: module.CooperativePage })));
const SensorsPage = lazy(() => import('./pages/AdditionalPages').then((module) => ({ default: module.SensorsPage })));
const FinancePage = lazy(() => import('./pages/AdditionalPages').then((module) => ({ default: module.FinancePage })));
const AdminPage = lazy(() => import('./pages/AdditionalPages').then((module) => ({ default: module.AdminPage })));

export default function App() {
  return (
    <FarmProvider>
      <AppShell>
        <Suspense fallback={<div className="route-loading"><Skeleton><SkeletonItem size={24} /><SkeletonItem size={16} /><SkeletonItem size={16} /></Skeleton><Body1>Opening farm workspace…</Body1></div>}>
          <Routes>
            <Route path="/" element={<OverviewPage />} />
            <Route path="/overview" element={<OverviewPage />} />
            <Route path="/flocks" element={<FlocksPage />} />
            <Route path="/houses" element={<HousesPage />} />
            <Route path="/eggs" element={<EggsPage />} />
            <Route path="/predict" element={<PredictPage />} />
            <Route path="/alerts" element={<AlertsPage />} />
            <Route path="/farm-geo" element={<FarmGeoPage />} />
            <Route path="/weather" element={<WeatherPage />} />
            <Route path="/reports" element={<ReportsPage />} />
            <Route path="/analytics" element={<AnalyticsPage />} />
            <Route path="/market" element={<MarketPage />} />
            <Route path="/knowledge" element={<KnowledgePage />} />
            <Route path="/cooperative" element={<CooperativePage />} />
            <Route path="/sensors" element={<SensorsPage />} />
            <Route path="/finance" element={<FinancePage />} />
            <Route path="/traceability" element={<TraceabilityPage />} />
            <Route path="/partners" element={<PartnersPage />} />
            <Route path="/sync" element={<SyncPage />} />
            <Route path="/admin" element={<AdminPage />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </AppShell>
    </FarmProvider>
  );
}
