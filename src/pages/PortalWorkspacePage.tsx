import {
  Badge,
  Body1,
  Button,
  Card,
  CardHeader,
  Caption1,
  MessageBar,
  MessageBarBody,
  MessageBarTitle,
  Tab,
  TabList,
  Table,
  TableBody,
  TableCell,
  TableHeader,
  TableHeaderCell,
  TableRow,
} from '@fluentui/react-components';
import {
  ArrowRightRegular,
  BuildingRegular,
  CheckmarkCircleRegular,
  ClipboardTaskRegular,
  CodeRegular,
  DataBarVerticalRegular,
  HeartPulseRegular,
  LeafTwoRegular,
  LocalLanguageRegular,
  ShieldCheckmarkRegular,
  ShoppingBagRegular,
  VehicleTruckProfileRegular,
  VideoClipRegular,
  WalletRegular,
} from '@fluentui/react-icons';
import { useEffect, useState, type ReactElement } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { SEED_AGRI_CREDIT, calculateTrustScore } from '../finance/agriCredit';
import { ROLE_DEFINITIONS } from '../rbac/matrix';
import { PORTAL_DEFINITIONS } from '../rbac/portals';
import type { PortalId } from '../rbac/types';
import { useAuth } from '../state/AuthProvider';
import { useFarm } from '../state/FarmProvider';
import { makeAudit, makeRecordId } from '../utils/records';
import { HeroPanel, PageTitle, SectionHeading } from '../components/PagePrimitives';

interface PortalWorkspaceProps {
  portalId: Exclude<PortalId, 'farmer' | 'admin'> | 'vision_preview' | 'localvoice_preview' | 'herbal_preview';
}

function slugifySection(label: string): string {
  return label.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

export function PortalWorkspacePage({ portalId }: PortalWorkspaceProps) {
  const { actor, recordAuditEvent } = useAuth();
  const { state, dispatch } = useFarm();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [portalMsg, setPortalMsg] = useState('');

  // Handle Farmer's Stage 3/4/5 preview destinations cleanly until those stages are built
  if (portalId === 'vision_preview' || portalId === 'localvoice_preview' || portalId === 'herbal_preview') {
    const meta = {
      vision_preview: {
        eyebrow: 'STAGE 3 MODULE · COMPUTER VISION CENTRE',
        title: 'Computer Vision Centre (Flock Vision & Egg Vision)',
        description: 'Dedicated Python FastAPI + OpenCV + YOLO-compatible detection & tracking workspace scheduled for Stage 3.',
        icon: <VideoClipRegular />,
        items: [
          'Flock Vision: video upload, live camera integration prep, chicken detection, bounding boxes, session-scoped tracking IDs, duplicate-count reduction, and human review.',
          'Egg Vision: collection-zone detection, line-crossing counting, uncertain detection review, and duplicate-safe Egg Ledger posting.',
          `Current local capture queue: ${state.captures.length} sample capture(s) available in Flocks -> Capture review.`,
        ],
        fallbackRoute: '/flocks',
        fallbackLabel: 'Open Flock Captures',
      },
      localvoice_preview: {
        eyebrow: 'STAGE 4 MODULE · LOCALVOICE',
        title: 'LocalVoice Multilingual Assistant & Offline Learning',
        description: 'Country-then-language selection (English, Luganda, Runyankole, Rutooro), offline learning packs, and herbal-grounded AI Q&A scheduled for Stage 4.',
        icon: <LocalLanguageRegular />,
        items: [
          'Centralized translation system with explicit missing-translation safeguards across navigation, forms, alerts, and education.',
          'Offline saved resources clearly separated from online-only AI assistant features.',
          `Current offline knowledge articles: ${state.extension.articles.length} articles in Knowledge Centre.`,
        ],
        fallbackRoute: '/knowledge',
        fallbackLabel: 'Open Knowledge Centre',
      },
      herbal_preview: {
        eyebrow: 'STAGE 5 MODULE · FLOCKORA HERBAL NETWORK',
        title: 'FLOCKORA Herbal Network (Farmer View)',
        description: 'Reviewed botanical & natural poultry practices with research evidence, safety limitations, and veterinary disclaimers scheduled for Stage 5.',
        icon: <LeafTwoRegular />,
        items: [
          'Displays only herbal records with status "Approved for educational publication".',
          'Includes traditional uses, available research, evidence limitations, safety notes, and veterinary guidance.',
          'Never presented as a substitute for qualified veterinary care.',
        ],
        fallbackRoute: '/knowledge',
        fallbackLabel: 'Open Knowledge Centre',
      },
    }[portalId];

    return (
      <div className="page-stack">
        <PageTitle eyebrow={meta.eyebrow} title={meta.title} description={meta.description} />
        <HeroPanel
          eyebrow="ARCHITECTURE FOUNDATION READY · RBAC ENFORCED"
          title={meta.title}
          description={meta.description}
          primaryAction={<Button appearance="primary" icon={meta.icon} onClick={() => navigate(meta.fallbackRoute)}>{meta.fallbackLabel}</Button>}
          secondaryAction={<Button appearance="secondary" onClick={() => navigate('/')}>Return to Dashboard</Button>}
        />
        <Card className="content-card">
          <CardHeader header={<SectionHeading title="Planned Module Capabilities" icon={meta.icon} />} />
          <div className="record-list">
            {meta.items.map((line) => (
              <Card key={line} className="record-row">
                <div className="record-row__icon"><CheckmarkCircleRegular /></div>
                <Body1>{line}</Body1>
              </Card>
            ))}
          </div>
        </Card>
      </div>
    );
  }

  const portal = PORTAL_DEFINITIONS[portalId];
  const sectionSlugs = portal.sections.map((label) => ({ label, slug: slugifySection(label) }));
  const requested = searchParams.get('section') ?? '';
  const initialSlug = sectionSlugs.find((s) => s.slug === requested || s.slug.includes(requested))?.slug ?? sectionSlugs[0]!.slug;
  const [activeSection, setActiveSection] = useState<string>(initialSlug);

  useEffect(() => {
    const req = searchParams.get('section') ?? '';
    const match = sectionSlugs.find((s) => s.slug === req || s.slug.includes(req));
    if (match) {
      setActiveSection(match.slug);
    } else {
      setActiveSection(sectionSlugs[0]!.slug);
    }
  }, [portalId, searchParams]);

  const iconForPortal: Record<Exclude<PortalId, 'farmer' | 'admin'>, ReactElement> = {
    herbal_team: <LeafTwoRegular />,
    veterinary: <HeartPulseRegular />,
    hatchery: <ClipboardTaskRegular />,
    supplier: <ShoppingBagRegular />,
    buyer: <ShoppingBagRegular />,
    financial: <WalletRegular />,
    government: <BuildingRegular />,
    research: <DataBarVerticalRegular />,
    logistics: <VehicleTruckProfileRegular />,
    developer: <CodeRegular />,
  };

  const consentedDisclosures = state.disclosures.filter((d) => d.status !== 'Revoked');
  const activeSectionLabel = sectionSlugs.find((s) => s.slug === activeSection)?.label ?? portal.sections[0]!;
  const credit = state.extension.agriCredit ?? SEED_AGRI_CREDIT;
  const trustScore = calculateTrustScore(state);

  useEffect(() => {
    if (portalId === 'financial' || portalId === 'veterinary') {
      recordAuditEvent(
        'Third-party consented data viewed',
        portalId === 'financial' ? 'financial_portal' : 'health_records',
        'allow',
        `${actor?.fullName ?? 'External Partner'} viewed ${portal.title} (${consentedDisclosures.length} active consent(s)).`,
      );
    }
  }, [portalId, actor?.userId]);

  const decideApplication = (appId: string, decision: 'Approved' | 'Rejected') => {
    const app = credit.applications.find((a) => a.id === appId);
    if (!app) return;
    const voucher =
      decision === 'Approved'
        ? {
            id: makeRecordId('VOUCH').toUpperCase(),
            applicationId: app.id,
            issuerInstitution: actor?.organizationName ?? app.institutionName,
            recipientFarmer: app.farmerName,
            allowedSupplierCategories: ['feed_input' as const, 'day_old_chicks' as const],
            totalAmountUgx: app.requestedAmountUgx,
            remainingAmountUgx: app.requestedAmountUgx,
            status: 'Active' as const,
            issuedAt: new Date().toLocaleDateString(),
          }
        : undefined;
    dispatch({
      type: 'decide-agri-credit-application',
      applicationId: app.id,
      decision,
      decidedBy: actor?.fullName ?? 'Credit Officer',
      decidedAt: new Date().toLocaleDateString(),
      voucher,
      audit: makeAudit(
        `Agri-Credit application ${decision.toLowerCase()}`,
        `${app.id} · UGX ${app.requestedAmountUgx.toLocaleString()}${voucher ? ` · Voucher ${voucher.id}` : ''}`,
      ),
    });
    recordAuditEvent(
      `Agri-Credit ${decision}`,
      'financial_portal',
      'allow',
      `${app.id} decided by ${actor?.fullName ?? 'Officer'}${voucher ? ` — issued closed-loop voucher ${voucher.id}` : ''}`,
    );
    setPortalMsg(
      decision === 'Approved' && voucher
        ? `Approved ${app.id} and issued closed-loop input voucher ${voucher.id} (UGX ${voucher.remainingAmountUgx.toLocaleString()}).`
        : `Rejected application ${app.id}.`,
    );
  };

  return (
    <div className="page-stack">
      <PageTitle
        eyebrow={portal.eyebrow}
        title={portal.title}
        description={portal.description}
        action={
          <Badge appearance="tint" color="success" icon={<ShieldCheckmarkRegular />}>
            {actor ? ROLE_DEFINITIONS[actor.activeRoleId].name : 'Portal'}
          </Badge>
        }
      />

      <HeroPanel
        eyebrow={`ROLE-SCOPED WORKSPACE · ${actor?.organizationName ?? 'FLOCKORA ECOSYSTEM'}`}
        title={portal.title}
        description={portal.description}
        primaryAction={
          <Button appearance="primary" icon={<ArrowRightRegular />} onClick={() => navigate('/partners')}>
            Open FLOCKORA Connect
          </Button>
        }
        secondaryAction={
          <Button appearance="secondary" onClick={() => navigate('/auth')}>
            Switch Account / Role
          </Button>
        }
      />

      <MessageBar intent="info">
        <MessageBarBody>
          <MessageBarTitle>Stage 2 RBAC Portal Boundary Active</MessageBarTitle>
          You are viewing the isolated <strong>{portal.title}</strong>. Domain-specific workflows for Stages 3–8 will plug directly into these tabs while enforcing role and consent boundaries.
        </MessageBarBody>
      </MessageBar>

      <Card className="content-card">
        <TabList
          selectedValue={activeSection}
          onTabSelect={(_, data) => {
            const slug = String(data.value);
            setActiveSection(slug);
            setSearchParams({ section: slug });
          }}
          className="page-tabs"
          style={{ flexWrap: 'wrap' }}
        >
          {sectionSlugs.map((sec) => (
            <Tab key={sec.slug} value={sec.slug} icon={iconForPortal[portalId]}>
              {sec.label}
            </Tab>
          ))}
        </TabList>

        <CardHeader
          header={<SectionHeading title={activeSectionLabel} icon={iconForPortal[portalId]} />}
          description={`Workspace section inside ${portal.title} · Authorized for ${actor?.fullName ?? 'Current User'}`}
        />

        {/* Portal-specific contextual views using genuinely available local records (clearly marked) */}
        {portalId === 'veterinary' ? (
          <div className="record-list">
            <Body1>
              Assigned/consented farm observations ({state.healthEvents.length} local farm observation records):
            </Body1>
            {state.healthEvents.map((ev) => (
              <Card key={ev.id} className="record-row">
                <div className="record-row__icon"><HeartPulseRegular /></div>
                <div className="record-row__main">
                  <strong>{ev.type} · {ev.flockId}</strong>
                  <Caption1>{ev.note} · {ev.recordedAt}</Caption1>
                </div>
                <Badge appearance="tint" color="informative">Assigned farm</Badge>
              </Card>
            ))}
          </div>
        ) : portalId === 'financial' ? (
          <div className="record-list">
            <MessageBar intent="warning">
              <MessageBarBody>
                <MessageBarTitle>Independent Credit &amp; Insurance Assessment</MessageBarTitle>
                FLOCKORA exposes only explicitly farmer-consented records below. Financial institutions independently evaluate applications; FLOCKORA never auto-approves loans or guarantees financing.
              </MessageBarBody>
            </MessageBar>
            {portalMsg ? <div className="inline-success" role="status">{portalMsg}</div> : null}
            <Card className="content-card">
              <strong>Consented Farmer Trust Score &amp; Biological Collateral Certificates</strong>
              <Caption1>
                Current consented farm Trust Score: <strong>{trustScore.score} / 100</strong> · Active certificates: {credit.certificates.length}
              </Caption1>
              {credit.certificates.map((cert) => (
                <Card key={cert.id} className="record-row" style={{ marginTop: 8 }}>
                  <div className="record-row__main">
                    <strong>{cert.id} · {cert.farmName} ({cert.totalBirds} birds)</strong>
                    <Caption1>SHA-256 Digest: <code>{cert.sha256Digest.slice(0, 32)}…</code> · {cert.bcsMode}</Caption1>
                  </div>
                  <Badge appearance="tint" color="success">Trust {cert.trustScore}/100</Badge>
                </Card>
              ))}
            </Card>
            <Card className="content-card">
              <strong>Agri-Credit Input Line &amp; Emergency Financing Applications</strong>
              {credit.applications.length === 0 ? (
                <Caption1>No pending applications yet. Farmers apply from Flockora Credit Coin or Finance using a minted Biological Collateral Certificate.</Caption1>
              ) : (
                credit.applications.map((app) => (
                  <Card key={app.id} className="record-row" style={{ marginTop: 8 }}>
                    <div className="record-row__main">
                      <strong>
                        {app.id} · {app.farmerName} ({app.farmName}) — UGX {app.requestedAmountUgx.toLocaleString()}
                        {app.requestType === 'emergency_financing' ? ' [EMERGENCY]' : ''}
                      </strong>
                      <Caption1>
                        {app.purpose} · Certificate {app.certificateId} · Score {app.trustScoreAtSubmission}/100
                        {app.nextMonitoringDate ? ` · Monitoring: ${app.nextMonitoringDate}` : ''}
                      </Caption1>
                    </div>
                    {app.status === 'Pending independent assessment' ? (
                      <div className="row-actions">
                        <Button size="small" appearance="primary" onClick={() => decideApplication(app.id, 'Approved')}>Approve Input Voucher</Button>
                        <Button size="small" appearance="subtle" onClick={() => decideApplication(app.id, 'Rejected')}>Reject</Button>
                      </div>
                    ) : (
                      <Badge appearance="tint" color={app.status === 'Approved' ? 'success' : 'danger'}>{app.status}</Badge>
                    )}
                  </Card>
                ))
              )}
            </Card>
            {(credit.monitoringReports ?? []).length > 0 ? (
              <Card className="content-card">
                <strong>Consented Poultry Asset Monitoring Reports ({(credit.monitoringReports ?? []).length})</strong>
                {(credit.monitoringReports ?? []).map((rep) => (
                  <Card key={rep.id} className="record-row" style={{ marginTop: 8 }}>
                    <div className="record-row__main">
                      <strong>{rep.id} · {rep.farmName} ({rep.scheduledDate})</strong>
                      <Caption1>
                        CV Count: {rep.evidenceSources.cvBirdsDetected ?? 'Missing feed'} · Manual Count: {rep.evidenceSources.manualBirdsRecorded} · {rep.flagDetail}
                      </Caption1>
                    </div>
                    <Badge appearance="tint" color={rep.varianceFlag === 'Normal' ? 'success' : 'warning'}>{rep.varianceFlag}</Badge>
                  </Card>
                ))}
              </Card>
            ) : null}
            <div className="table-scroll">
              <Table aria-label="Consented farmer records">
                <TableHeader>
                  <TableRow>
                    <TableHeaderCell>Shared Record</TableHeaderCell>
                    <TableHeaderCell>Recipient</TableHeaderCell>
                    <TableHeaderCell>Purpose</TableHeaderCell>
                    <TableHeaderCell>Access Status</TableHeaderCell>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {consentedDisclosures.map((d) => (
                    <TableRow key={d.id}>
                      <TableCell><strong>{d.record}</strong></TableCell>
                      <TableCell>{d.partner}</TableCell>
                      <TableCell>{d.purpose}</TableCell>
                      <TableCell><Badge appearance="tint" color="success">{d.status}</Badge></TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </div>
        ) : (portalId === 'supplier' || portalId === 'hatchery') ? (
          <div className="record-list">
            <Body1>
              Closed-loop Agri-Credit Voucher redemptions &amp; input orders ({credit.redemptions.length} fulfilled order(s)). Private farm mortality and financial ledgers remain hidden.
            </Body1>
            {credit.redemptions.length === 0 ? (
              <Caption1>No voucher redemptions recorded yet. Redeemed feed/chick vouchers appear here for fulfillment.</Caption1>
            ) : (
              credit.redemptions.map((r) => (
                <Card key={r.id} className="record-row">
                  <div className="record-row__main">
                    <strong>{r.itemTitle} · {r.supplierName}</strong>
                    <Caption1>Voucher {r.voucherId} · UGX {r.amountUgx.toLocaleString()} · {r.redeemedAt}</Caption1>
                  </div>
                  <Badge appearance="tint" color="success">Closed-loop order</Badge>
                </Card>
              ))
            )}
          </div>
        ) : portalId === 'buyer' ? (
          <div className="record-list">
            <Body1>Authorized marketplace listings &amp; consented traceability view (demo records):</Body1>
            {state.extension.buyers.map((b) => (
              <Card key={b.id} className="record-row">
                <div className="record-row__icon"><ShoppingBagRegular /></div>
                <div className="record-row__main">
                  <strong>{b.product} · {b.region}</strong>
                  <Caption1>Indicative price UGX {b.indicativePrice.toLocaleString()} / {b.unit} · {b.demand}</Caption1>
                </div>
                <Badge appearance="tint" color="informative">Stage 8 Marketplace</Badge>
              </Card>
            ))}
          </div>
        ) : (
          <div className="record-list">
            <Card className="record-row">
              <div className="record-row__icon">{iconForPortal[portalId]}</div>
              <div className="record-row__main">
                <strong>{activeSectionLabel}</strong>
                <Caption1>
                  This section is provisioned under the {portal.title} RBAC boundary ({actor?.activeRoleId}). Full domain CRUD and backend persistence will be activated in the corresponding implementation stage without altering your role boundary.
                </Caption1>
              </div>
              <Badge appearance="tint" color="informative">RBAC Enforced</Badge>
            </Card>
          </div>
        )}
      </Card>
    </div>
  );
}
