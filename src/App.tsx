import { Suspense, lazy } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from './components/AppShell';
import { ProtectedRoute } from './components/ProtectedRoute';
import { getPortalForRole } from './rbac/portals';
import { AuthProvider, useAuth } from './state/AuthProvider';
import { FarmProvider } from './state/FarmProvider';
import { Body1, Skeleton, SkeletonItem } from '@fluentui/react-components';

const OverviewPage = lazy(() => import('./pages/OverviewPage').then((module) => ({ default: module.OverviewPage })));
const SmartProductionPage = lazy(() => import('./pages/SmartProductionPage').then((module) => ({ default: module.SmartProductionPage })));
const MasterDashboardPage = lazy(() => import('./pages/MasterDashboardPage').then((module) => ({ default: module.MasterDashboardPage })));
const FarmManagementPage = lazy(() => import('./pages/FarmManagementPage').then((module) => ({ default: module.FarmManagementPage })));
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
const AuthPage = lazy(() => import('./pages/AuthPage').then((module) => ({ default: module.AuthPage })));
const AdminPortalPage = lazy(() => import('./pages/AdminPortalPage').then((module) => ({ default: module.AdminPortalPage })));
const PortalWorkspacePage = lazy(() => import('./pages/PortalWorkspacePage').then((module) => ({ default: module.PortalWorkspacePage })));
const VisionCentrePage = lazy(() => import('./pages/VisionCentrePage').then((module) => ({ default: module.VisionCentrePage })));
const LocalVoicePage = lazy(() => import('./pages/LocalVoicePage').then((module) => ({ default: module.LocalVoicePage })));
const HerbalNetworkPage = lazy(() => import('./pages/HerbalNetworkPage').then((module) => ({ default: module.HerbalNetworkPage })));
const DeveloperPortalPage = lazy(() => import('./pages/DeveloperPortalPage').then((module) => ({ default: module.DeveloperPortalPage })));
const DiseaseIntelligencePage = lazy(() => import('./pages/DiseaseIntelligencePage').then((module) => ({ default: module.DiseaseIntelligencePage })));
const FlockoraCreditCoinPage = lazy(() => import('./pages/FlockoraCreditCoinPage').then((module) => ({ default: module.FlockoraCreditCoinPage })));
const CircularEconomyPage = lazy(() => import('./pages/CircularEconomyPage').then((module) => ({ default: module.CircularEconomyPage })));

function HomeRouter() {
  const { actor } = useAuth();
  if (!actor) return <Navigate to="/auth" replace />;
  const portal = getPortalForRole(actor.activeRoleId);
  if (portal.homeRoute !== '/') {
    return <Navigate to={portal.homeRoute} replace />;
  }
  return (
    <ProtectedRoute resource="farm_records">
      <OverviewPage />
    </ProtectedRoute>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <FarmProvider>
        <AppShell>
          <Suspense fallback={<div className="route-loading"><Skeleton><SkeletonItem size={24} /><SkeletonItem size={16} /><SkeletonItem size={16} /></Skeleton><Body1>Opening FLOCKORA workspace…</Body1></div>}>
            <Routes>
              <Route path="/" element={<HomeRouter />} />
              <Route path="/auth" element={<AuthPage />} />
              <Route path="/overview" element={<ProtectedRoute resource="farm_records"><OverviewPage /></ProtectedRoute>} />
              <Route path="/smart-production" element={<ProtectedRoute resource="farm_records"><SmartProductionPage /></ProtectedRoute>} />
              <Route path="/master-dashboard" element={<ProtectedRoute resource="local_voice"><MasterDashboardPage /></ProtectedRoute>} />
              <Route path="/dashboard" element={<ProtectedRoute resource="local_voice"><MasterDashboardPage /></ProtectedRoute>} />
              <Route path="/farms/:section?" element={<ProtectedRoute resource="farm_records"><FarmManagementPage /></ProtectedRoute>} />
              <Route path="/flocks" element={<ProtectedRoute resource="flock_records"><FlocksPage /></ProtectedRoute>} />
              <Route path="/houses" element={<ProtectedRoute resource="poultry_houses"><HousesPage /></ProtectedRoute>} />
              <Route path="/eggs" element={<ProtectedRoute resource="egg_ledger"><EggsPage /></ProtectedRoute>} />
              <Route path="/predict" element={<ProtectedRoute resource="production_intelligence"><PredictPage /></ProtectedRoute>} />
              <Route path="/disease-intelligence" element={<ProtectedRoute resource="local_voice"><DiseaseIntelligencePage /></ProtectedRoute>} />
              <Route path="/alerts" element={<ProtectedRoute resource="farm_records"><AlertsPage /></ProtectedRoute>} />
              <Route path="/farm-geo" element={<ProtectedRoute resource="farm_records"><FarmGeoPage /></ProtectedRoute>} />
              <Route path="/weather" element={<ProtectedRoute resource="farm_records"><WeatherPage /></ProtectedRoute>} />
              <Route path="/reports" element={<ProtectedRoute resource="production_intelligence"><ReportsPage /></ProtectedRoute>} />
              <Route path="/analytics" element={<ProtectedRoute resource="production_intelligence"><AnalyticsPage /></ProtectedRoute>} />
              <Route path="/market" element={<ProtectedRoute resource="marketplace"><MarketPage /></ProtectedRoute>} />
              <Route path="/knowledge" element={<ProtectedRoute resource="local_voice"><KnowledgePage /></ProtectedRoute>} />
              <Route path="/cooperative" element={<ProtectedRoute resource="farm_records"><CooperativePage /></ProtectedRoute>} />
              <Route path="/sensors" element={<ProtectedRoute resource="poultry_houses"><SensorsPage /></ProtectedRoute>} />
              <Route path="/finance" element={<ProtectedRoute resource="farm_records" action="export"><FinancePage /></ProtectedRoute>} />
              <Route path="/credit-coin" element={<ProtectedRoute resource="local_voice"><FlockoraCreditCoinPage /></ProtectedRoute>} />
              <Route path="/portal/credit-coin" element={<ProtectedRoute resource="local_voice"><FlockoraCreditCoinPage /></ProtectedRoute>} />
              <Route path="/circular-economy" element={<ProtectedRoute resource="farm_records"><CircularEconomyPage /></ProtectedRoute>} />
              <Route path="/portal/circular-economy" element={<ProtectedRoute resource="farm_records"><CircularEconomyPage /></ProtectedRoute>} />
              <Route path="/traceability" element={<ProtectedRoute resource="consent_sharing"><TraceabilityPage /></ProtectedRoute>} />
              <Route path="/partners" element={<ProtectedRoute resource="partner_directory"><PartnersPage /></ProtectedRoute>} />
              <Route path="/sync" element={<ProtectedRoute resource="sync_queue"><SyncPage /></ProtectedRoute>} />
              <Route path="/admin" element={<ProtectedRoute resource="rbac_users_roles"><AdminPortalPage /></ProtectedRoute>} />
              <Route path="/admin/:section" element={<ProtectedRoute resource="rbac_users_roles"><AdminPortalPage /></ProtectedRoute>} />
              <Route path="/portal/admin" element={<ProtectedRoute resource="rbac_users_roles"><AdminPortalPage /></ProtectedRoute>} />
              <Route path="/settings" element={<ProtectedRoute resource="local_voice"><SettingsPage /></ProtectedRoute>} />

              {/* Dedicated Stakeholder Portals & Modules */}
              <Route path="/vision" element={<ProtectedRoute resource="vision_sessions"><VisionCentrePage /></ProtectedRoute>} />
              <Route path="/portal/vision" element={<ProtectedRoute resource="vision_sessions"><VisionCentrePage /></ProtectedRoute>} />
              <Route path="/localvoice" element={<ProtectedRoute resource="local_voice"><LocalVoicePage /></ProtectedRoute>} />
              <Route path="/portal/localvoice" element={<ProtectedRoute resource="local_voice"><LocalVoicePage /></ProtectedRoute>} />
              <Route path="/herbal" element={<ProtectedRoute resource="herbal_knowledge"><HerbalNetworkPage mode="farmer" /></ProtectedRoute>} />
              <Route path="/portal/herbal-network" element={<ProtectedRoute resource="herbal_knowledge"><HerbalNetworkPage mode="farmer" /></ProtectedRoute>} />
              <Route path="/portal/herbal" element={<ProtectedRoute resource="herbal_knowledge"><HerbalNetworkPage mode="portal" /></ProtectedRoute>} />
              <Route path="/portal/veterinary" element={<ProtectedRoute resource="health_records"><PortalWorkspacePage portalId="veterinary" /></ProtectedRoute>} />
              <Route path="/portal/hatchery" element={<ProtectedRoute resource="hatchery_ops"><PortalWorkspacePage portalId="hatchery" /></ProtectedRoute>} />
              <Route path="/portal/supplier" element={<ProtectedRoute resource="supplier_ops"><PortalWorkspacePage portalId="supplier" /></ProtectedRoute>} />
              <Route path="/portal/buyer" element={<ProtectedRoute resource="buyer_ops"><PortalWorkspacePage portalId="buyer" /></ProtectedRoute>} />
              <Route path="/portal/financial" element={<ProtectedRoute resource="financial_portal"><PortalWorkspacePage portalId="financial" /></ProtectedRoute>} />
              <Route path="/portal/government" element={<ProtectedRoute resource="government_portal"><PortalWorkspacePage portalId="government" /></ProtectedRoute>} />
              <Route path="/portal/research" element={<ProtectedRoute resource="herbal_research"><PortalWorkspacePage portalId="research" /></ProtectedRoute>} />
              <Route path="/portal/logistics" element={<ProtectedRoute resource="logistics_deliveries"><PortalWorkspacePage portalId="logistics" /></ProtectedRoute>} />
              <Route path="/portal/developer" element={<ProtectedRoute resource="developer_integrations"><DeveloperPortalPage /></ProtectedRoute>} />

              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
        </AppShell>
      </FarmProvider>
    </AuthProvider>
  );
}
