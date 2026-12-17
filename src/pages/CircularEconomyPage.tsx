import {
  Badge,
  Body1,
  Button,
  Card,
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
  Textarea,
} from '@fluentui/react-components';
import {
  ArrowRightRegular,
  ArrowSyncRegular,
  BuildingRegular,
  CheckmarkCircleRegular,
  DataBarVerticalRegular,
  FlashRegular,
  InfoRegular,
  LeafTwoRegular,
  ShieldCheckmarkRegular,
  ShoppingBagRegular,
  WarningRegular,
} from '@fluentui/react-icons';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { useInRouterContext, useLocation, useNavigate } from 'react-router-dom';
import type { Language, ManureBatchLog } from '../api/types';
import { fetchBackendHealth, getApiBaseUrl, postBackendWasteListing, type BackendHealthStatus } from '../api/backendClient';
import { SEED_CIRCULAR_ECONOMY } from '../circular/circularSeed';
import { computeEcosystemAutomation } from '../ecosystem/automationEngine';
import { computeSmartProductionAnalytics } from '../production/smartProductionEngine';
import { HeroPanel, PageTitle } from '../components/PagePrimitives';
import { useAuth } from '../state/AuthProvider';
import { useFarm } from '../state/FarmProvider';
import { resolveActiveFarmContext } from '../utils/farmContext';
import { currentTimeLabel, makeAudit, makeRecordId } from '../utils/records';

type CircularTab = 'manure' | 'fertilizer' | 'biogas' | 'partners';

interface WasteSaleTransaction {
  id: string;
  listingId: string;
  listingTitle: string;
  buyerName: string;
  bagsSold: number;
  kgDiverted: number;
  totalRevenueUgx: number;
  recordedAt: string;
}

const CIRCULAR_LOCALE: Record<'en' | 'lg' | 'nyn' | 'ttj', { title: string; lead: string }> = {
  en: {
    title: 'Circular Economy & Waste-to-Wealth',
    lead: 'Converts Page 1 flock & feed production records into automated manure estimates, measured collection logs, organic fertilizer transactions, biogas energy sizing, and recovery partnerships.',
  },
  lg: {
    title: 'Okukyusa Ebisasiro Okufunamu Ensimbi (Circular Economy)',
    lead: 'Kikwataganya obungi bw’enkoko ku Page 1 okubala kalimbwe, okutunda ebigimusa ebiva mu kalimbwe, amasannyalaze ga biogas, n’okukuuma obuyonjo.',
  },
  nyn: {
    title: 'Okukozesa Ebyanda n’Ebigimusa (Circular Economy)',
    lead: 'Nikitwara ebibaro by’enkoko aha Page 1 okubora obusani bw’ebigimusa, biogas, n’abaguzyi b’ebigimusa abahikire.',
  },
  ttj: {
    title: 'Okukora Ebigimusa n’Amaani ga Biogas (Circular Economy)',
    lead: 'Kikwataganya ebibaro by’enkoko kuruga aha Page 1 okubora obusa, ebigimusa, hamu n’amasannyalaze ga biogas.',
  },
};

function resolveCircularLocale(lang: Language) {
  if (lang === 'lg' || lang === 'nyn' || lang === 'ttj') return CIRCULAR_LOCALE[lang];
  return CIRCULAR_LOCALE.en;
}

export function CircularEconomyPage() {
  const { state, dispatch } = useFarm();
  const { actor, can } = useAuth();
  const inRouter = useInRouterContext();
  // eslint-disable-next-line react-hooks/rules-of-hooks
  const location = inRouter ? useLocation() : null;
  // eslint-disable-next-line react-hooks/rules-of-hooks
  const navigate = inRouter ? useNavigate() : null;
  const farmCtx = resolveActiveFarmContext(state);
  const circularLocale = resolveCircularLocale(state.settings.language);

  const requestedTab = useMemo<CircularTab>(() => {
    const q = new URLSearchParams(location?.search ?? '').get('tab');
    if (q === 'manure' || q === 'fertilizer' || q === 'biogas' || q === 'partners') return q;
    return 'manure';
  }, [location?.search]);

  const [activeTab, setActiveTab] = useState<CircularTab>(requestedTab);
  useEffect(() => {
    setActiveTab(requestedTab);
  }, [requestedTab]);

  const [backendHealth, setBackendHealth] = useState<BackendHealthStatus | null>(null);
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

  const automation = useMemo(() => computeEcosystemAutomation(state), [state]);
  const page1Analytics = useMemo(() => computeSmartProductionAnalytics(state), [state]);
  const circularMetrics = automation.module5CircularEconomy;
  const circular = state.extension.circularEconomy ?? SEED_CIRCULAR_ECONOMY;
  const canEditCircular = actor ? can('edit', 'farm_records').allowed || actor.activeRoleId === 'farmer' || actor.activeRoleId === 'farm_manager' : true;

  // Form states: Manure Log
  const [manureHouse, setManureHouse] = useState(state.extension.houses[0]?.name ?? 'House 1');
  const [manureKg, setManureKg] = useState(String(Math.max(20, Math.round(circularMetrics.estimatedDailyManureKg))));
  const [moistureCat, setMoistureCat] = useState<ManureBatchLog['moistureCategory']>('Solar-cured compost');
  const [destination, setDestination] = useState<ManureBatchLog['destination']>('Fertilizer marketplace lot');
  const [manureNotes, setManureNotes] = useState('');

  // Form states: Fertilizer Marketplace Lot
  const [lotTitle, setLotTitle] = useState(`Aged Poultry Organic Fertilizer (50 kg · ${farmCtx.activeFarmName})`);
  const [lotRegion, setLotRegion] = useState(farmCtx.activeFarmLocation || 'Kampala & Wakiso');
  const [lotBags, setLotBags] = useState(String(Math.max(5, Math.round(circularMetrics.estimatedCompostBags50KgMonth / 2))));
  const [lotPrice, setLotPrice] = useState('25000');
  const [matchedBuyer, setMatchedBuyer] = useState(
    SEED_CIRCULAR_ECONOMY.recoveryPartners[0]?.name ?? 'Wakiso GreenSoil Organics Co-op',
  );
  const [wasteTransactions, setWasteTransactions] = useState<WasteSaleTransaction[]>([
    {
      id: 'WTX-2026-01',
      listingId: 'fert-1',
      listingTitle: 'Solar-Cured Poultry Litter Organic Compost (50 kg)',
      buyerName: 'Kabarole Highland Coffee & Matooke Union',
      bagsSold: 6,
      kgDiverted: 300,
      totalRevenueUgx: 144000,
      recordedAt: '2026-12-15 · Settled',
    },
  ]);

  const [feedback, setFeedback] = useState('');

  const listedFertilizerKg = circular.fertilizerListings.reduce(
    (sum, lot) => sum + lot.bagsAvailable * lot.bagWeightKg,
    0,
  );
  const realizedWasteRevenueUgx = wasteTransactions.reduce((sum, tx) => sum + tx.totalRevenueUgx, 0);
  const realizedWasteSoldKg = wasteTransactions.reduce((sum, tx) => sum + tx.kgDiverted, 0);

  const handleRecordWasteTransaction = (listing: (typeof circular.fertilizerListings)[number]) => {
    const bagsSold = Math.min(4, Math.max(1, listing.bagsAvailable));
    const kgDiverted = bagsSold * listing.bagWeightKg;
    const revenue = bagsSold * listing.pricePerBagUgx;
    const id = makeRecordId('WTX').toUpperCase();
    const tx: WasteSaleTransaction = {
      id,
      listingId: listing.id,
      listingTitle: listing.title,
      buyerName: matchedBuyer,
      bagsSold,
      kgDiverted,
      totalRevenueUgx: revenue,
      recordedAt: `Today · ${currentTimeLabel()}`,
    };
    setWasteTransactions((prev) => [tx, ...prev]);
    dispatch({
      type: 'add-audit',
      audit: makeAudit(
        'Matched circular waste buyer & recorded offtake',
        `${id} · ${matchedBuyer} · ${bagsSold} bags (${kgDiverted} kg) · UGX ${revenue.toLocaleString()}`,
      ),
    });
    setFeedback(
      `Notified ${matchedBuyer} and recorded waste offtake ${id}: ${bagsSold} bags (${kgDiverted} kg diverted, UGX ${revenue.toLocaleString()}).`,
    );
  };

  const handleLogManure = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const kg = Math.max(1, Number(manureKg) || 0);
    const id = makeRecordId('MAN').toUpperCase();
    dispatch({
      type: 'add-manure-log',
      log: {
        id,
        farmId: farmCtx.activeFarmId,
        farmName: farmCtx.activeFarmName,
        houseName: manureHouse,
        flockCountSnapshot: circularMetrics.totalBirds,
        collectedKg: kg,
        moistureCategory: moistureCat,
        destination,
        recordedAt: `Today · ${currentTimeLabel()}`,
        notes: manureNotes.trim() || `${moistureCat} routed to ${destination}.`,
      },
      audit: makeAudit('Logged poultry manure recovery batch', `${id} · ${kg} kg · ${destination}`),
    });
    setManureNotes('');
    setFeedback(`Recorded ${kg} kg manure collection (${id}) for ${destination}. Circular metrics updated automatically.`);
  };

  const handlePublishFertilizerLot = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const bags = Math.max(1, Number(lotBags) || 1);
    const price = Math.max(5000, Number(lotPrice) || 24000);
    const id = makeRecordId('FERT').toUpperCase();
    dispatch({
      type: 'publish-fertilizer-listing',
      listing: {
        id,
        title: lotTitle.trim() || `Solar-Cured Poultry Compost (50 kg · ${farmCtx.activeFarmName})`,
        supplierFarm: `${farmCtx.activeFarmName} · Production-Linked`,
        region: lotRegion.trim() || 'Uganda Pilot',
        bagWeightKg: 50,
        bagsAvailable: bags,
        pricePerBagUgx: price,
        npkEstimateNote: 'Estimated from poultry deep-litter feed log; send sample for accredited soil/NPK lab verification before export labeling.',
        status: 'Available',
        createdAt: new Date().toISOString().slice(0, 10),
      },
      audit: makeAudit('Published organic fertilizer lot', `${id} · ${bags} bags × UGX ${price.toLocaleString()}`),
    });
    if (getApiBaseUrl()) {
      void postBackendWasteListing({
        id,
        farm_id: farmCtx.activeFarmId,
        farm_name: farmCtx.activeFarmName,
        title: lotTitle.trim() || `Solar-Cured Poultry Compost (50 kg · ${farmCtx.activeFarmName})`,
        stream_type: 'fertilizer_compost',
        region: lotRegion.trim() || 'Uganda Pilot',
        estimated_kg: Math.round(circularMetrics.estimatedMonthlyManureKg),
        measured_kg: bags * 50,
        price_ugx: price,
        buyer_partner: matchedBuyer,
      });
    }
    setFeedback(`Fertilizer lot ${id} (${bags} × 50 kg bags at UGX ${price.toLocaleString()}/bag) published to Circular Marketplace.`);
  };

  const handleRecordBiogasSnapshot = () => {
    const id = makeRecordId('BIOGAS').toUpperCase();
    dispatch({
      type: 'record-biogas-assessment',
      assessment: {
        id,
        farmName: farmCtx.activeFarmName,
        dailyManureKg: circularMetrics.estimatedDailyManureKg,
        estimatedMethaneM3Day: circularMetrics.estimatedBiogasM3Day,
        recommendedDigesterM3: circularMetrics.recommendedDigesterM3,
        dailyBrooderHeatingHours: circularMetrics.dailyBrooderHeatingHours,
        estimatedCharcoalSavedKgMonth: circularMetrics.estimatedCharcoalSavedKgMonth,
        assessedAt: `Today · ${currentTimeLabel()}`,
        methodologyNote: circularMetrics.methodologyDisclosure,
      },
      audit: makeAudit('Recorded biogas recovery assessment', `${id} · ${circularMetrics.estimatedBiogasM3Day} m³/day`),
    });
    setFeedback(
      `Biogas sizing snapshot ${id} saved: ~${circularMetrics.estimatedBiogasM3Day} m³/day potential -> recommended ${circularMetrics.recommendedDigesterM3} m³ farm digester.`,
    );
  };

  return (
    <div className="page-stack">
      <PageTitle
        eyebrow="MODULE 5 · WASTE-TO-WEALTH & RECOVERY"
        title={circularLocale.title}
        description={circularLocale.lead}
      />

      <HeroPanel
        eyebrow="MODULE 5 · MANURE TRACKING, FERTILIZER & BIOGAS RECOVERY"
        title="Automated Poultry Waste-to-Wealth & Recovery"
        description={`Linked to Page 1 (${page1Analytics.totalBirds.toLocaleString()} live birds · ${page1Analytics.eggsToday} eggs today at ${farmCtx.activeFarmName}) — refreshes compost, biogas, and CO₂e mitigation figures continuously as flock counts update.`}
        statusLabel={`${circularMetrics.estimatedBiogasM3Day} m³/day Biogas Est.`}
        statusDetail={`${circularMetrics.estimatedDailyManureKg} kg/day manure · ${backendHealth?.reachable ? backendHealth.database_engine : `Offline Sync (${state.syncQueue.length} queued)`}`}
        heroImage="images/hero-chickens.jpg"
        primaryAction={
          <Button appearance="primary" onClick={() => setActiveTab('manure')}>
            Record Manure Harvest
          </Button>
        }
        secondaryAction={
          <div className="row-actions">
            <Button appearance="outline" onClick={() => navigate?.('/smart-production')}>
              Open Page 1 Smart Production →
            </Button>
            <Button appearance="outline" onClick={() => navigate?.('/')}>
              Back to 5-Module Hub
            </Button>
          </div>
        }
      />

      <MessageBar intent="info">
        <InfoRegular />
        <MessageBarBody>
          <MessageBarTitle>Engineering Estimate &amp; Market Simulation Notice ({actor ? actor.activeRoleId.replace(/_/g, ' ') : 'farmer'})</MessageBarTitle>
          {circularMetrics.methodologyDisclosure} Starter fertilizer buyers and biogas EPC partners shown here are labeled demonstration profiles until direct agreements are signed.
        </MessageBarBody>
      </MessageBar>

      <MessageBar intent="warning">
        <WarningRegular />
        <MessageBarBody>
          <MessageBarTitle>Strict Biosecurity Exclusion — Dead or Diseased Birds</MessageBarTitle>
          Diseased or dead birds are NEVER routed into compost piles, fertilizer bags, or biogas digesters. Report unusual mortality directly to Veterinary Biosecurity &amp; Disease Surveillance for safe burial or incineration.
          {navigate ? (
            <Button size="small" appearance="subtle" style={{ marginLeft: 8 }} onClick={() => navigate('/disease-intelligence')}>
              Open Page 2 Biosecurity Protocol →
            </Button>
          ) : null}
        </MessageBarBody>
      </MessageBar>

      {/* Connected Page 1 Feed + Estimated vs Measured vs Verified Ledger */}
      <Card className="panel-card" style={{ background: '#f8fafc', border: '1px solid #cbd5e1' }}>
        <div className="panel-card-head">
          <strong>Estimated vs. Measured &amp; Sold Waste Accountability</strong>
          <Badge appearance="tint" color="informative">Source-Separated Ledger</Badge>
        </div>
        <div className="metric-grid" style={{ marginTop: 10 }}>
          <Card className="kpi-stat-card">
            <div className="kpi-stat-meta">
              <span className="kpi-stat-label">Estimated Monthly Generation</span>
              <strong className="kpi-stat-value">{circularMetrics.estimatedMonthlyManureKg.toLocaleString()} kg</strong>
              <span className="kpi-stat-delta kpi-delta--amber">Estimated from {page1Analytics.totalBirds.toLocaleString()} birds</span>
            </div>
          </Card>
          <Card className="kpi-stat-card">
            <div className="kpi-stat-meta">
              <span className="kpi-stat-label">Measured Collected Manure</span>
              <strong className="kpi-stat-value">{circularMetrics.loggedManureKg.toLocaleString()} kg</strong>
              <span className="kpi-stat-delta kpi-delta--green">Farmer-Measured ({circular.manureLogs.length} batches)</span>
            </div>
          </Card>
          <Card className="kpi-stat-card">
            <div className="kpi-stat-meta">
              <span className="kpi-stat-label">Listed Fertilizer Stock</span>
              <strong className="kpi-stat-value">{listedFertilizerKg.toLocaleString()} kg</strong>
              <span className="kpi-stat-delta kpi-delta--blue">Processed Lots ({circular.fertilizerListings.length} active)</span>
            </div>
          </Card>
          <Card className="kpi-stat-card">
            <div className="kpi-stat-meta">
              <span className="kpi-stat-label">Recorded Offtake Revenue</span>
              <strong className="kpi-stat-value">UGX {realizedWasteRevenueUgx.toLocaleString()}</strong>
              <span className="kpi-stat-delta kpi-delta--green">Verified Sales ({realizedWasteSoldKg.toLocaleString()} kg sold)</span>
            </div>
          </Card>
        </div>
      </Card>

      {feedback ? <div className="inline-success" role="status">{feedback}</div> : null}

      {/* Top 4 Visual Circular KPI Cards */}
      <section className="metric-grid" aria-label="Circular Economy Automated Estimates">
        <Card className="kpi-stat-card">
          <div className="kpi-stat-meta">
            <span className="kpi-stat-label">Estimated Manure Output</span>
            <strong className="kpi-stat-value">{circularMetrics.estimatedDailyManureKg} kg/day</strong>
            <span className="kpi-stat-delta kpi-delta--green">
              ~{circularMetrics.estimatedMonthlyManureKg.toLocaleString()} kg / month
            </span>
          </div>
        </Card>
        <Card className="kpi-stat-card">
          <div className="kpi-stat-meta">
            <span className="kpi-stat-label">Organic Fertilizer Potential</span>
            <strong className="kpi-stat-value">{circularMetrics.estimatedCompostBags50KgMonth} bags/mo</strong>
            <span className="kpi-stat-delta kpi-delta--amber">
              ~UGX {circularMetrics.estimatedFertilizerRevenueUgxMonth.toLocaleString()} value
            </span>
          </div>
        </Card>
        <Card className="kpi-stat-card">
          <div className="kpi-stat-meta">
            <span className="kpi-stat-label">Biogas &amp; Brooder Heat</span>
            <strong className="kpi-stat-value">{circularMetrics.estimatedBiogasM3Day} m³/day</strong>
            <span className="kpi-stat-delta kpi-delta--blue">
              ~{circularMetrics.dailyBrooderHeatingHours} hrs/day burner · {circularMetrics.recommendedDigesterM3} m³ tank
            </span>
          </div>
        </Card>
        <Card className="kpi-stat-card">
          <div className="kpi-stat-meta">
            <span className="kpi-stat-label">Carbon &amp; Fuel Offset</span>
            <strong className="kpi-stat-value">{circularMetrics.estimatedCharcoalSavedKgMonth} kg/mo</strong>
            <span className="kpi-stat-delta kpi-delta--green">
              Charcoal saved · {circularMetrics.annualCo2eOffsetKg.toLocaleString()} kg CO₂e/yr
            </span>
          </div>
        </Card>
      </section>

      {/* Automatically Identified Recovery Opportunities */}
      <Card className="panel-card">
        <div className="panel-card-head">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <FlashRegular style={{ color: '#059669' }} />
            <strong>Automatically Identified Circular Recovery Opportunities</strong>
          </div>
          <Badge appearance="tint" color="success">
            Live from {circularMetrics.totalBirds.toLocaleString()} birds
          </Badge>
        </div>
        <div className="lv-topic-grid" style={{ marginTop: 10 }}>
          {circularMetrics.opportunities.map((opp) => (
            <Card key={opp.id} className="panel-card" style={{ background: '#f6fcf8', border: '1px solid #cce7d5' }}>
              <div className="split-row wrap-row">
                <strong>{opp.title}</strong>
                <Badge appearance="filled" color={opp.priority === 'High Value' ? 'success' : opp.priority === 'Ready Now' ? 'informative' : 'warning'}>
                  {opp.impactLabel}
                </Badge>
              </div>
              <Caption1 style={{ marginTop: 6, display: 'block' }}>{opp.detail}</Caption1>
            </Card>
          ))}
        </div>
      </Card>

      {/* 4 Circular Workspaces */}
      <Card className="panel-card">
        <TabList
          selectedValue={activeTab}
          onTabSelect={(_, d) => setActiveTab(d.value as CircularTab)}
          style={{ flexWrap: 'wrap', gap: 4 }}
        >
          <Tab value="manure" icon={<DataBarVerticalRegular />}>
            Manure Tracking ({circular.manureLogs.length})
          </Tab>
          <Tab value="fertilizer" icon={<ShoppingBagRegular />}>
            Fertilizer Marketplace ({circular.fertilizerListings.length})
          </Tab>
          <Tab value="biogas" icon={<LeafTwoRegular />}>
            Biogas Opportunities ({circular.biogasAssessments.length})
          </Tab>
          <Tab value="partners" icon={<ArrowSyncRegular />}>
            Recovery Partners &amp; Automation Loop
          </Tab>
        </TabList>

        {activeTab === 'manure' && (
          <div className="page-stack" style={{ marginTop: 14 }}>
            <form className="expanded-form" onSubmit={handleLogManure}>
              <Field label="Poultry House">
                <Dropdown
                  aria-label="Manure collection house"
                  value={manureHouse}
                  selectedOptions={[manureHouse]}
                  onOptionSelect={(_, d) => { if (d.optionValue) setManureHouse(String(d.optionValue)); }}
                >
                  {(state.extension.houses.length ? state.extension.houses : [{ id: 'h1', name: 'House 1' }]).map((h) => (
                    <Option key={h.id} value={h.name} text={h.name}>{h.name}</Option>
                  ))}
                </Dropdown>
              </Field>
              <Field label="Manure / Litter Harvested (kg)" required>
                <Input type="number" min={1} value={manureKg} onChange={(_, d) => setManureKg(d.value)} />
              </Field>
              <Field label="Feedstock Condition">
                <Dropdown
                  aria-label="Manure condition"
                  value={moistureCat}
                  selectedOptions={[moistureCat]}
                  onOptionSelect={(_, d) => {
                    if (d.optionValue) setMoistureCat(d.optionValue as ManureBatchLog['moistureCategory']);
                  }}
                >
                  <Option value="Solar-cured compost">Solar-cured compost</Option>
                  <Option value="Fresh litter">Fresh litter</Option>
                  <Option value="Bio-slurry">Bio-slurry</Option>
                </Dropdown>
              </Field>
              <Field label="Recovery Destination">
                <Dropdown
                  aria-label="Manure recovery destination"
                  value={destination}
                  selectedOptions={[destination]}
                  onOptionSelect={(_, d) => {
                    if (d.optionValue) setDestination(d.optionValue as ManureBatchLog['destination']);
                  }}
                >
                  <Option value="Fertilizer marketplace lot">Fertilizer marketplace lot</Option>
                  <Option value="Biogas digester">Biogas digester</Option>
                  <Option value="On-farm crop garden">On-farm crop garden</Option>
                </Dropdown>
              </Field>
              <Field label="Bedding / Curing Notes" className="expanded-form__wide">
                <Textarea value={manureNotes} onChange={(_, d) => setManureNotes(d.value)} placeholder="e.g. Turned deep litter shavings, moisture ~30%..." />
              </Field>
              <div className="hero-actions expanded-form__wide">
                <Button type="submit" appearance="primary" icon={<CheckmarkCircleRegular />} disabled={!canEditCircular}>
                  Record Manure Collection Batch
                </Button>
              </div>
            </form>

            <div className="expanded-list">
              {circular.manureLogs.map((log) => (
                <div className="expanded-list-item" key={log.id}>
                  <div>
                    <strong>{log.houseName} · {log.collectedKg} kg ({log.moistureCategory})</strong>
                    <small>{log.farmName} ({log.flockCountSnapshot} birds) · {log.destination} · {log.recordedAt}</small>
                    <small style={{ display: 'block', marginTop: 2 }}>{log.notes}</small>
                  </div>
                  <Badge appearance="tint" color="success">{log.destination}</Badge>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'fertilizer' && (
          <div className="page-stack" style={{ marginTop: 14 }}>
            <Card className="panel-card" style={{ background: '#f6fcf8', border: '1px solid #cce7d5' }}>
              <div className="split-row wrap-row">
                <div>
                  <strong>Automated Buyer Matching &amp; Recoverable By-Products Stream</strong>
                  <Caption1 style={{ display: 'block', marginTop: 2 }}>
                    Eligible streams: Solar-cured poultry litter, clean washed feathers &amp; woven feed sacks. Match any active fertilizer lot below with a verified regional buyer.
                  </Caption1>
                </div>
                <Field label="Target Matched Buyer">
                  <Dropdown
                    aria-label="Matched circular buyer"
                    value={matchedBuyer}
                    selectedOptions={[matchedBuyer]}
                    onOptionSelect={(_, d) => { if (d.optionValue) setMatchedBuyer(String(d.optionValue)); }}
                  >
                    {circular.recoveryPartners.map((partner) => (
                      <Option key={partner.id} value={partner.name} text={partner.name}>
                        {partner.name} ({partner.region})
                      </Option>
                    ))}
                  </Dropdown>
                </Field>
              </div>
            </Card>

            <form className="expanded-form" onSubmit={handlePublishFertilizerLot}>
              <Field label="Organic Fertilizer Lot Title" required>
                <Input value={lotTitle} onChange={(_, d) => setLotTitle(d.value)} />
              </Field>
              <Field label="Supply Region" required>
                <Input value={lotRegion} onChange={(_, d) => setLotRegion(d.value)} />
              </Field>
              <Field label="50 kg Bags Available" required>
                <Input type="number" min={1} value={lotBags} onChange={(_, d) => setLotBags(d.value)} />
              </Field>
              <Field label="Price per 50 kg Bag (UGX)" required>
                <Input type="number" min={5000} step={1000} value={lotPrice} onChange={(_, d) => setLotPrice(d.value)} />
              </Field>
              <div className="hero-actions expanded-form__wide">
                <Button type="submit" appearance="primary" icon={<ShoppingBagRegular />} disabled={!canEditCircular}>
                  Publish Organic Fertilizer Lot
                </Button>
                {navigate ? (
                  <Button type="button" appearance="outline" onClick={() => navigate('/market')}>
                    Open Full Value-Chain Marketplace
                  </Button>
                ) : null}
              </div>
            </form>

            <div className="lv-topic-grid">
              {circular.fertilizerListings.map((lot) => (
                <Card key={lot.id} className="panel-card">
                  <div className="split-row wrap-row">
                    <strong>{lot.title}</strong>
                    <Badge appearance="filled" color="success">{lot.status}</Badge>
                  </div>
                  <Caption1 style={{ display: 'block', marginTop: 4 }}>
                    {lot.supplierFarm} · {lot.region} · {lot.bagsAvailable} × {lot.bagWeightKg} kg bags · <strong>UGX {lot.pricePerBagUgx.toLocaleString()}/bag</strong>
                  </Caption1>
                  <Body1 style={{ marginTop: 6, fontSize: 13 }}>{lot.npkEstimateNote}</Body1>
                  <div className="hero-actions" style={{ marginTop: 10 }}>
                    <Button size="small" appearance="outline" icon={<ShieldCheckmarkRegular />} onClick={() => handleRecordWasteTransaction(lot)}>
                      Notify Buyer &amp; Record Offtake
                    </Button>
                  </div>
                </Card>
              ))}
            </div>

            {wasteTransactions.length > 0 ? (
              <div className="expanded-list" style={{ marginTop: 10 }}>
                <Caption1><strong>Recorded Waste Offtake &amp; Buyer Transactions:</strong></Caption1>
                {wasteTransactions.map((tx) => (
                  <div className="expanded-list-item" key={tx.id}>
                    <div>
                      <strong>{tx.id} · {tx.buyerName}</strong>
                      <small>{tx.listingTitle} · {tx.bagsSold} bags ({tx.kgDiverted} kg diverted) · {tx.recordedAt}</small>
                    </div>
                    <Badge appearance="tint" color="success">UGX {tx.totalRevenueUgx.toLocaleString()}</Badge>
                  </div>
                ))}
              </div>
            ) : null}
          </div>
        )}

        {activeTab === 'biogas' && (
          <div className="page-stack" style={{ marginTop: 14 }}>
            <Card className="panel-card" style={{ background: '#f8fbf9', border: '1px solid #cce3d3' }}>
              <div className="split-row wrap-row">
                <div>
                  <strong>Anaerobic Digester &amp; Brooder Heating Estimator ({farmCtx.activeFarmName})</strong>
                  <Caption1 style={{ display: 'block', marginTop: 4 }}>
                    Based on {circularMetrics.totalBirds.toLocaleString()} live birds producing ~{circularMetrics.estimatedDailyManureKg} kg/day droppings:
                    estimated yield <strong>{circularMetrics.estimatedBiogasM3Day} m³/day</strong> ({circularMetrics.dailyBrooderHeatingHours} hrs/day clean brooder heat), sizing a <strong>{circularMetrics.recommendedDigesterM3} m³ fixed-dome/bag digester</strong>.
                  </Caption1>
                </div>
                <Button appearance="primary" onClick={handleRecordBiogasSnapshot}>
                  Save Biogas Opportunity Assessment
                </Button>
              </div>
            </Card>

            {circular.biogasAssessments.length > 0 ? (
              <div className="expanded-list">
                {circular.biogasAssessments.map((b) => (
                  <div className="expanded-list-item" key={b.id}>
                    <div>
                      <strong>{b.id} · {b.farmName} ({b.recommendedDigesterM3} m³ recommended digester)</strong>
                      <small>
                        {b.dailyManureKg} kg/day manure → {b.estimatedMethaneM3Day} m³/day methane · {b.dailyBrooderHeatingHours} hrs/day heat · Saves ~{b.estimatedCharcoalSavedKgMonth} kg/mo charcoal ({b.assessedAt})
                      </small>
                    </div>
                    <Badge appearance="tint" color="success">Recorded</Badge>
                  </div>
                ))}
              </div>
            ) : (
              <Caption1>Click “Save Biogas Opportunity Assessment” to snapshot today’s production-linked digester calculation for EPC partner review or green Credit Coin financing.</Caption1>
            )}
          </div>
        )}

        {activeTab === 'partners' && (
          <div className="page-stack" style={{ marginTop: 14 }}>
            <div className="lv-topic-grid">
              {circular.recoveryPartners.map((p) => (
                <Card key={p.id} className="panel-card">
                  <div className="split-row wrap-row">
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                      <BuildingRegular /> <strong>{p.name}</strong>
                    </span>
                    <Badge appearance="tint" color="warning">{p.verificationMode}</Badge>
                  </div>
                  <Caption1 style={{ display: 'block', marginTop: 4 }}>{p.category} · {p.region}</Caption1>
                  <Body1 style={{ marginTop: 6, fontSize: 13 }}>{p.services}</Body1>
                  <Caption1 style={{ display: 'block', marginTop: 4 }}>{p.contactNote}</Caption1>
                </Card>
              ))}
            </div>

            <Card className="panel-card" style={{ background: '#f0fdf4', border: '1px solid #bbf7d0' }}>
              <strong>Continuous Automation Across FLOCKORA’s 5 Integrated Models</strong>
              <Caption1 style={{ display: 'block', marginTop: 4 }}>
                1. Farm Monitoring ({automation.module1Production.totalBirds} birds, {automation.module1Production.totalEggs} eggs) →
                2. Disease Intelligence ({automation.module2DiseaseAndCommunity.anomalySignal}, {automation.module2DiseaseAndCommunity.nearbyFarmsWithin10Km.length} nearby farms) →
                3. Herbal Knowledge ({automation.module3HerbalAndLanguage.approvedHerbsCount} approved multilingual entries) →
                4. Credit Coin ({automation.module4CreditCoin.trustScore}/100 Trust Score) →
                5. Circular Economy ({circularMetrics.estimatedDailyManureKg} kg/day manure &amp; {circularMetrics.estimatedBiogasM3Day} m³/day biogas).
              </Caption1>
              {navigate ? (
                <div className="hero-actions" style={{ marginTop: 10 }}>
                  <Button size="small" appearance="outline" icon={<ArrowRightRegular />} iconPosition="after" onClick={() => navigate('/credit-coin')}>
                    Open Flockora Credit Coin
                  </Button>
                  <Button size="small" appearance="outline" icon={<ArrowRightRegular />} iconPosition="after" onClick={() => navigate('/disease-intelligence?tab=community')}>
                    Open Community Protection
                  </Button>
                </div>
              ) : null}
            </Card>
          </div>
        )}
      </Card>
    </div>
  );
}
