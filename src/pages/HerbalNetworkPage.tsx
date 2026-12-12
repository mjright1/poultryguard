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
  CheckmarkRegular,
  ClipboardTaskRegular,
  HistoryRegular,
  LeafTwoRegular,
  PeopleCommunityRegular,
  ShieldCheckmarkRegular,
  ShoppingBagRegular,
  WarningRegular,
} from '@fluentui/react-icons';
import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react';
import { useSearchParams } from 'react-router-dom';
import type {
  HerbalKnowledgeRecord,
  HerbalProduct,
  HerbalProductCategory,
  HerbalRegulatoryStatus,
  HerbalResearchProject,
  HerbalReviewStatus,
  Language,
} from '../api/types';
import { HERBAL_REVIEW_STATUS_META, SEED_HERBAL_NETWORK } from '../herbal/herbalSeed';
import { resolveLocalizedText } from '../i18n/translations';
import { useAuth } from '../state/AuthProvider';
import { useFarm } from '../state/FarmProvider';
import { resolveActiveFarmContext } from '../utils/farmContext';
import { currentTimeLabel, makeAudit, makeRecordId } from '../utils/records';
import { AppDialog } from '../components/AppDialog';
import { FormError, HeroPanel, PageTitle, SectionHeading } from '../components/PagePrimitives';

type HerbalTab = 'dashboard' | 'repository' | 'submit' | 'research' | 'products' | 'questions' | 'review' | 'history';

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

export function HerbalNetworkPage({ mode = 'portal' }: { mode?: 'portal' | 'farmer' }) {
  const { state, dispatch } = useFarm();
  const farmCtx = resolveActiveFarmContext(state);
  const { actor, can } = useAuth();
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
    if (raw === 'repository' || raw === 'submit' || raw === 'research' || raw === 'products' || raw === 'questions' || raw === 'review' || raw === 'history') {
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

  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');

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
    if (canReviewHerb || canViewResearch) return herbal.records;
    if (canSubmitHerb) {
      return herbal.records.filter(
        (r) => r.reviewStatus === 'approved_for_educational_publication' || r.contributorUserId === actor?.userId || r.assignedToUserId === actor?.userId,
      );
    }
    // Farmers and other consumers only see approved educational records
    return herbal.records.filter((r) => r.reviewStatus === 'approved_for_educational_publication');
  }, [herbal.records, canReviewHerb, canViewResearch, canSubmitHerb, actor?.userId]);

  const myRecords = useMemo(
    () => herbal.records.filter((r) => r.contributorUserId === actor?.userId || r.assignedToUserId === actor?.userId),
    [herbal.records, actor?.userId],
  );

  const visibleProducts = useMemo(() => {
    if (canApproveProduct || canSubmitHerb) return herbal.products;
    return herbal.products.filter((p) => p.approvedForListing);
  }, [herbal.products, canApproveProduct, canSubmitHerb]);

  const saveProfile = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!collective.trim() || !region.trim() || !specialty.trim() || !charterAccepted) {
      setError('Complete collective, region, specialty, and accept the Traditional Knowledge Charter.');
      return;
    }
    dispatch({
      type: 'upsert-herbal-profile',
      profile: {
        id: existingProfile?.id ?? makeRecordId('herb-prof'),
        userId: actor?.userId ?? 'unknown',
        name: actor?.fullName ?? state.settings.profileName,
        collective: collective.trim(),
        region: region.trim(),
        specialty: specialty.trim(),
        charterAccepted,
        registeredAt: existingProfile?.registeredAt ?? new Date().toISOString().slice(0, 10),
      },
      audit: makeAudit('Herbal team profile updated', `${actor?.fullName ?? 'Member'} · ${collective.trim()}`),
    });
    setError('');
    setFeedback('Herbal team profile saved.');
  };

  const submitHerbRecord = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!commonName.trim() || !scientificName.trim() || !plantDescription.trim() || !traditionalUses.trim() || !safetyInfo.trim()) {
      setError('Common name, scientific name, plant description, traditional uses, and safety considerations are required.');
      return;
    }
    const record: HerbalKnowledgeRecord = {
      id: makeRecordId('herb'),
      commonName: commonName.trim(),
      scientificName: scientificName.trim(),
      localNames: {
        en: commonName.trim(),
        ...(lugandaName.trim() ? { lg: lugandaName.trim() } : {}),
        ...(runyankoleName.trim() ? { nyn: runyankoleName.trim() } : {}),
        ...(rutooroName.trim() ? { ttj: rutooroName.trim() } : {}),
      },
      plantDescription: plantDescription.trim(),
      plantPartsUsed: partsUsed.split(',').map((s) => s.trim()).filter(Boolean),
      traditionalReportedUses: { en: traditionalUses.trim() },
      availableResearch: { en: availableResearch.trim() || 'No peer-reviewed poultry trial submitted yet.' },
      evidenceLimitations: {
        en: evidenceLimitations.trim() || 'Plant identification does not prove treatment effectiveness; awaiting formal evidence review.',
      },
      safetyInformation: { en: safetyInfo.trim() },
      veterinaryGuidance: {
        en: vetGuidance.trim() || 'Consult a qualified veterinarian for flock illness; never substitute unverified botanicals for vaccination or diagnosis.',
      },
      references: references.split(';').map((s) => s.trim()).filter(Boolean),
      contributorUserId: actor?.userId ?? 'unknown',
      contributorName: actor?.fullName ?? state.settings.profileName,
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
        farmerName: `${actor?.fullName ?? state.settings.profileName} (${state.settings.farmName})`,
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

  const approvedCount = herbal.records.filter((r) => r.reviewStatus === 'approved_for_educational_publication').length;
  const approvedProdCount = herbal.products.filter((p) => p.approvedForListing).length;

  return (
    <div className="page-stack">
      <PageTitle
        eyebrow="STAGE 5 · FLOCKORA HERBAL NETWORK"
        title={mode === 'farmer' ? 'Herbal & Natural Poultry Network' : 'Herbal Team Portal'}
        description="Integrate traditional botanical knowledge, evidence & safety review, collaborative research, and verified herbal products with strict veterinary safeguards."
        action={
          <Badge appearance="tint" color="success" icon={<LeafTwoRegular />}>
            {approvedCount} Approved Herbs · {approvedProdCount} Approved Products
          </Badge>
        }
      />

      <HeroPanel
        eyebrow="ETHNOBOTANICAL COLLABORATION · EVIDENCE & SAFETY FIRST"
        title="Active herbal stewardship with scientific accountability."
        description="Plant identification is never treated as proof of treatment effectiveness. Only records approved for educational publication appear in farmer guidance and LocalVoice."
        heroImage="images/herbal-mortar.jpg"
        statusLabel={`${approvedCount} Approved Herbs`}
        statusDetail={`${approvedProdCount} approved products · ${farmCtx.contextSummary}`}
        primaryAction={<Button appearance="primary" icon={<BookOpenRegular />} onClick={() => selectTab('repository')}>Knowledge Repository</Button>}
        secondaryAction={
          canSubmitHerb
            ? <Button appearance="secondary" icon={<AddRegular />} onClick={() => selectTab('submit')}>Submit Herb Information</Button>
            : <Button appearance="secondary" icon={<ShoppingBagRegular />} onClick={() => selectTab('products')}>Herbal Marketplace</Button>
        }
      />

      <MessageBar intent="warning">
        <WarningRegular />
        <MessageBarBody>
          <MessageBarTitle>Scientific &amp; Veterinary Safeguard</MessageBarTitle>
          Plant identification must not be treated as proof of treatment effectiveness. Herbal records and products do not replace qualified veterinary diagnosis or vaccination, and unsupported efficacy claims are prohibited.
        </MessageBarBody>
      </MessageBar>

      {error ? <FormError>{error}</FormError> : null}
      {feedback ? <div className="inline-success" role="status">{feedback}</div> : null}

      <Card className="content-card">
        <div className="panel-color-bar panel-color-bar--purple">
          <span>FLOCKORA Herbal Knowledge &amp; Research Workspace</span>
          <Badge appearance="filled" color="success">{visibleRecords.length} records</Badge>
        </div>
        <TabList
          selectedValue={activeTab}
          onTabSelect={(_, d) => selectTab(d.value as HerbalTab)}
          className="page-tabs"
          style={{ flexWrap: 'wrap' }}
        >
          {mode === 'portal' ? <Tab value="dashboard" icon={<LeafTwoRegular />}>Herbal Dashboard</Tab> : null}
          <Tab value="repository" icon={<BookOpenRegular />}>Knowledge Repository <Badge appearance="tint">{visibleRecords.length}</Badge></Tab>
          {canSubmitHerb ? <Tab value="submit" icon={<AddRegular />}>Submit Herb Info</Tab> : null}
          {(canViewResearch || mode === 'portal') ? <Tab value="research" icon={<PeopleCommunityRegular />}>Research Projects <Badge appearance="tint">{herbal.researchProjects.length}</Badge></Tab> : null}
          <Tab value="products" icon={<ShoppingBagRegular />}>Product Management <Badge appearance="tint">{visibleProducts.length}</Badge></Tab>
          <Tab value="questions" icon={<ClipboardTaskRegular />}>Farmer Questions <Badge appearance="tint">{herbal.farmerQuestions.length}</Badge></Tab>
          {(canSubmitHerb || canReviewHerb) ? <Tab value="review" icon={<ShieldCheckmarkRegular />}>Review Status</Tab> : null}
          {(canSubmitHerb || canReviewHerb) ? <Tab value="history" icon={<HistoryRegular />}>Contribution History</Tab> : null}
        </TabList>

        {activeTab === 'dashboard' ? (
          <div className="page-stack" style={{ marginTop: 14 }}>
            <div className="metric-grid metric-grid--compact">
              <MetricTile label="Approved Educational Herbs" value={String(approvedCount)} icon={<CheckmarkRegular />} />
              <MetricTile label="Pending Review Records" value={String(herbal.records.filter((r) => r.reviewStatus !== 'approved_for_educational_publication' && r.reviewStatus !== 'withdrawn').length)} icon={<ShieldCheckmarkRegular />} accent />
              <MetricTile label="Active Research Projects" value={String(herbal.researchProjects.length)} icon={<PeopleCommunityRegular />} />
              <MetricTile label="Open Farmer Questions" value={String(herbal.farmerQuestions.filter((q) => !q.response).length)} icon={<ClipboardTaskRegular />} />
            </div>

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

        {activeTab === 'repository' ? (
          <div className="record-list" style={{ marginTop: 14 }}>
            {visibleRecords.map((rec) => {
              const statusMeta = HERBAL_REVIEW_STATUS_META[rec.reviewStatus];
              return (
                <Card key={rec.id} className="content-card">
                  <div className="row-title">
                    <Title3>{rec.commonName} (<em>{rec.scientificName}</em>)</Title3>
                    <Badge appearance="tint" color={statusMeta.color}>{statusMeta.label}</Badge>
                  </div>
                  <Caption1>
                    Local names: EN={rec.localNames.en ?? '—'} · LG={rec.localNames.lg ?? '—'} · NYN={rec.localNames.nyn ?? '—'} · TTJ={rec.localNames.ttj ?? '—'}
                  </Caption1>
                  <Caption1>
                    Contributor: {rec.contributorName} · Parts used: {rec.plantPartsUsed.join(', ') || 'Not specified'} · Updated {rec.updatedAt}
                  </Caption1>
                  <Body1 style={{ marginTop: 6 }}><strong>Plant description:</strong> {rec.plantDescription}</Body1>
                  <Body1><strong>Traditional applications:</strong> {resolveLocalizedText(language, rec.traditionalReportedUses).text}</Body1>
                  <Body1><strong>Available research:</strong> {resolveLocalizedText(language, rec.availableResearch).text}</Body1>
                  <Body1><strong>Evidence limitations:</strong> {resolveLocalizedText(language, rec.evidenceLimitations).text}</Body1>
                  <Body1><strong>Safety considerations:</strong> {resolveLocalizedText(language, rec.safetyInformation).text}</Body1>
                  <Body1><strong>Veterinary guidance:</strong> {resolveLocalizedText(language, rec.veterinaryGuidance).text}</Body1>
                  {rec.references.length > 0 ? <Caption1>References: {rec.references.join(' | ')}</Caption1> : null}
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

        {activeTab === 'products' ? (
          <div className="page-stack" style={{ marginTop: 14 }}>
            <CardHeader
              header={<SectionHeading title="Herbal Marketplace Products" icon={<ShoppingBagRegular />} />}
              description="Only appropriately reviewed and authorized products are listed as approved. Unsupported veterinary efficacy claims are not allowed."
            />
            <div className="record-list">
              {visibleProducts.map((prod) => (
                <Card key={prod.id} className="record-row">
                  <div className="record-row__main">
                    <div className="row-title">
                      <strong>{prod.name}</strong>
                      <Badge appearance="tint" color={prod.approvedForListing ? 'success' : 'warning'}>
                        {prod.approvedForListing ? prod.regulatoryStatus : 'Unverified / Pending review'}
                      </Badge>
                    </div>
                    <Caption1>
                      {PRODUCT_CATEGORY_LABELS[prod.category]} · Supplier: {prod.supplier} · Source: {prod.source} · Batch: {prod.batchCode}
                    </Caption1>
                    <Caption1>
                      Processing: {prod.processingMethod} · Quality evidence: {prod.qualityEvidence}
                    </Caption1>
                    <Caption1>
                      Qty available: {prod.quantity} {prod.unit} · UGX {prod.unitPrice.toLocaleString()} / {prod.unit}
                    </Caption1>
                  </div>
                  <div className="row-actions">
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
                </Card>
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
              <Field label="Ask the Herbal Team a botanical / practice question">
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
            <Caption1>Track all 8 review statuses from submission through safety review and publication approval.</Caption1>
            {herbal.records.map((r) => {
              const meta = HERBAL_REVIEW_STATUS_META[r.reviewStatus];
              return (
                <Card key={r.id} className="record-row">
                  <div className="record-row__main">
                    <strong>{r.commonName} ({r.scientificName})</strong>
                    <Caption1>Contributor: {r.contributorName} · Updated {r.updatedAt}</Caption1>
                  </div>
                  <Badge appearance="tint" color={meta.color}>{meta.label}</Badge>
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
