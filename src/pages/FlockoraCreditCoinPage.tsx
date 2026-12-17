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
} from '@fluentui/react-components';
import {
  ArrowTrendingLinesRegular,
  BuildingBankRegular,
  CheckmarkCircleRegular,
  DataBarVerticalRegular,
  InfoRegular,
  MoneyRegular,
  ShieldCheckmarkRegular,
  ShoppingBagRegular,
  SparkleRegular,
  WalletRegular,
} from '@fluentui/react-icons';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { SEED_CONNECT_STATE } from '../connect/connectSeed';
import {
  FCC_APPROVED_INPUTS,
  SEED_AGRI_CREDIT,
  calculateFccWalletSummary,
  calculateTrustScore,
  mintBiologicalCollateralCertificate,
} from '../finance/agriCredit';
import { useAuth } from '../state/AuthProvider';
import { useFarm } from '../state/FarmProvider';
import { resolveActiveFarmContext } from '../utils/farmContext';
import { makeAudit, makeRecordId } from '../utils/records';

function assetUrl(path: string): string {
  const base = import.meta.env.BASE_URL || '/';
  return `${base.replace(/\/$/, '')}/${path.replace(/^\//, '')}`;
}
import { RadialGauge } from '../components/VisualCharts';
import { FormError } from '../components/PagePrimitives';

export type FccWorkflowTab = 'wallet' | 'analysis' | 'request' | 'spend' | 'repay' | 'stakeholders';

const WORKFLOW_OPTIONS: Array<{ id: FccWorkflowTab; label: string; shortLabel: string }> = [
  { id: 'wallet', label: 'My Credit Wallet (Full Overview)', shortLabel: 'Wallet Overview' },
  { id: 'analysis', label: 'Step 1 · Farm Data Analysis & Collateral', shortLabel: '1. Data Analysis' },
  { id: 'request', label: 'Step 2 · Credit Limit & Loan Request', shortLabel: '2. Credit Approval' },
  { id: 'spend', label: 'Step 3 · Access Funds (Approved Suppliers)', shortLabel: '3. Access Funds' },
  { id: 'repay', label: 'Step 4 · Automated Repayment After Sales', shortLabel: '4. Repayment' },
  { id: 'stakeholders', label: 'Stakeholders (Farmers · Banks · Gov) & SDGs', shortLabel: 'Stakeholders & SDGs' },
];

function isFccTab(value: string | null): value is FccWorkflowTab {
  return WORKFLOW_OPTIONS.some((opt) => opt.id === value);
}

function FccGoldCoinMark({ size = 56 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 80 80"
      role="img"
      aria-label="Flockora Credit Coin emblem"
      className="fcc-coin-svg"
    >
      <defs>
        <radialGradient id="fccGoldOuter" cx="35%" cy="30%" r="72%">
          <stop offset="0%" stopColor="#fef08a" />
          <stop offset="45%" stopColor="#facc15" />
          <stop offset="100%" stopColor="#b45309" />
        </radialGradient>
        <linearGradient id="fccGoldRim" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#fde047" />
          <stop offset="50%" stopColor="#eab308" />
          <stop offset="100%" stopColor="#92400e" />
        </linearGradient>
      </defs>
      <circle cx="40" cy="40" r="37" fill="url(#fccGoldRim)" stroke="#fef9c3" strokeWidth="2.5" />
      <circle cx="40" cy="40" r="31" fill="url(#fccGoldOuter)" stroke="#92400e" strokeWidth="1.5" strokeDasharray="3 2" />
      <path
        d="M44 21c4 0 7 3 8 7l4 2-3 4c0 6-4 13-11 16l2 5h-6l-2-4c-6-1-12-5-13-12 4 1 8-1 10-5 2-4 1-9 5-12 2-1 4-1 6-1z"
        fill="#78350f"
      />
      <circle cx="47" cy="27" r="1.5" fill="#fef08a" />
    </svg>
  );
}

export function FlockoraCreditCoinPage() {
  const { state, dispatch } = useFarm();
  const { actor, can } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const initialTab = searchParams.get('tab');
  const [activeTab, setActiveTab] = useState<FccWorkflowTab>(isFccTab(initialTab) ? initialTab : 'wallet');

  useEffect(() => {
    const param = searchParams.get('tab');
    if (isFccTab(param) && param !== activeTab) {
      setActiveTab(param);
    }
  }, [searchParams, activeTab]);

  const selectTab = (next: FccWorkflowTab) => {
    setActiveTab(next);
    setSearchParams(next === 'wallet' ? {} : { tab: next });
  };

  const farmCtx = resolveActiveFarmContext(state);
  const registeredFarms = state.extension.registeredFarms ?? [];
  const credit = state.extension.agriCredit ?? SEED_AGRI_CREDIT;
  const trust = useMemo(() => calculateTrustScore(state), [state]);
  const summary = useMemo(() => calculateFccWalletSummary(state), [state]);
  const connectOrgs = (state.extension.connect ?? SEED_CONNECT_STATE).organizations.filter(
    (org) => org.category === 'bank' || org.category === 'sacco' || org.category === 'insurer',
  );
  const financialPartners = connectOrgs.length > 0
    ? connectOrgs
    : SEED_CONNECT_STATE.organizations.filter((o) => o.category === 'bank' || o.category === 'sacco');

  const canApplyCredit = actor ? can('export', 'farm_records').allowed || actor.activeRoleId === 'farmer' : false;
  const canDecideLoan = actor?.activeRoleId === 'financial_institution_rep' || actor?.activeRoleId === 'platform_super_admin';
  const isGovernmentViewer = actor?.activeRoleId === 'government_officer';

  // Form states for the interactive 4-step workflow
  const [institutionName, setInstitutionName] = useState(financialPartners[0]?.name ?? 'Green Acre SACCO');
  const [requestedFcc, setRequestedFcc] = useState(String(summary.estimatedLimitFcc));
  const [loanPurpose, setLoanPurpose] = useState('Poultry feeds, starter concentrates & cold-chain vaccines');
  const [selectedInputId, setSelectedInputId] = useState(FCC_APPROVED_INPUTS[0]!.id);
  const [inputQty, setInputQty] = useState('1');
  const [repaySource, setRepaySource] = useState<'Automated Egg Sales Deduction' | 'Poultry Offtake Settlement' | 'Manual Wallet Repayment'>('Automated Egg Sales Deduction');
  const [repayRef, setRepayRef] = useState(state.eggs[0]?.id ?? 'EGG-BATCH-AUTO');
  const [repayAmount, setRepayAmount] = useState(String(Math.max(50000, summary.outstandingCreditUsedFcc || 150000)));
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const latestCert = credit.certificates[0];
  const activeVouchers = credit.vouchers.filter((v) => v.status === 'Active' && v.remainingAmountUgx > 0);
  const primaryActiveVoucher = activeVouchers[0];

  const walletDisplayBalance =
    summary.activeApprovedLimitFcc > 0 ? summary.activeApprovedLimitFcc : summary.estimatedLimitFcc;

  const handleMintCollateral = async () => {
    const cert = await mintBiologicalCollateralCertificate(state);
    dispatch({
      type: 'mint-collateral-certificate',
      certificate: cert,
      audit: makeAudit('FCC Collateral Certificate minted', `${cert.id} · Trust ${cert.trustScore}/100 (${cert.bcsMode})`),
    });
    setFeedback({
      ok: true,
      text: `Step 1 Complete: Verified farm data into certificate ${cert.id} (Trust Score ${cert.trustScore}/100, estimated limit ${summary.estimatedLimitFcc.toLocaleString()} FCC).`,
    });
  };

  const handleSubmitLoanRequest = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!canApplyCredit) {
      setFeedback({ ok: false, text: 'Only authorized Farmers or Farm Managers can submit collateralized loan requests.' });
      return;
    }
    const amount = Number(requestedFcc);
    if (!Number.isFinite(amount) || amount < 50000) {
      setFeedback({ ok: false, text: 'Enter a valid loan limit of at least 50,000 FCC (1 FCC = UGX 1).' });
      return;
    }
    let certId = latestCert?.id;
    if (!certId) {
      const minted = await mintBiologicalCollateralCertificate(state);
      certId = minted.id;
      dispatch({
        type: 'mint-collateral-certificate',
        certificate: minted,
        audit: makeAudit('FCC Collateral Certificate minted', `${minted.id} · Trust ${minted.trustScore}/100`),
      });
    }
    const appId = makeRecordId('FCC-LOAN').toUpperCase();
    dispatch({
      type: 'submit-agri-credit-application',
      application: {
        id: appId,
        certificateId: certId,
        farmerName: actor?.fullName ?? state.settings.profileName,
        farmName: farmCtx.activeFarmName,
        institutionName,
        requestedAmountUgx: amount,
        purpose: loanPurpose.trim(),
        trustScoreAtSubmission: trust.score,
        status: 'Pending independent assessment',
        createdAt: new Date().toISOString().slice(0, 10),
      },
      audit: makeAudit('FCC loan request submitted', `${appId} · ${institutionName} · ${amount.toLocaleString()} FCC`),
    });
    setFeedback({
      ok: true,
      text: `Loan request ${appId} (${amount.toLocaleString()} FCC) sent to ${institutionName}. Independent Financial Institution review is required before credit activates.`,
    });
  };

  const handleLenderDecision = (applicationId: string, decision: 'Approved' | 'Rejected') => {
    if (!canDecideLoan) {
      setFeedback({ ok: false, text: 'Only Financial Institution Representatives or Platform Admins can approve or decline loan applications.' });
      return;
    }
    const app = credit.applications.find((a) => a.id === applicationId);
    if (!app) return;
    const voucherId = makeRecordId('FCC-VCH').toUpperCase();
    dispatch({
      type: 'decide-agri-credit-application',
      applicationId,
      decision,
      decidedBy: actor?.fullName ?? 'Financial Institution Officer',
      decidedAt: new Date().toISOString().slice(0, 10),
      voucher:
        decision === 'Approved'
          ? {
              id: voucherId,
              applicationId,
              issuerInstitution: app.institutionName,
              recipientFarmer: app.farmerName,
              allowedSupplierCategories: ['feed_input', 'day_old_chicks'],
              totalAmountUgx: app.requestedAmountUgx,
              remainingAmountUgx: app.requestedAmountUgx,
              status: 'Active',
              issuedAt: new Date().toISOString().slice(0, 10),
            }
          : undefined,
      audit: makeAudit(
        `FCC loan ${decision.toLowerCase()}`,
        `${applicationId} · ${decision === 'Approved' ? `Activated ${app.requestedAmountUgx.toLocaleString()} FCC (${voucherId})` : 'Declined'}`,
      ),
    });
    setFeedback({
      ok: decision === 'Approved',
      text:
        decision === 'Approved'
          ? `Approved by ${app.institutionName}! ${app.requestedAmountUgx.toLocaleString()} FCC is now live in the Credit Wallet (Voucher ${voucherId}).`
          : `Application ${applicationId} marked Rejected by ${app.institutionName}.`,
    });
  };

  const handleSpendFcc = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!primaryActiveVoucher) {
      setFeedback({
        ok: false,
        text: 'No active approved FCC voucher yet. Complete Step 2 (Request Loan & Financial Institution Approval) first.',
      });
      return;
    }
    const item = FCC_APPROVED_INPUTS.find((i) => i.id === selectedInputId) ?? FCC_APPROVED_INPUTS[0]!;
    const qty = Math.max(1, Number(inputQty) || 1);
    const totalFcc = item.unitPriceUgx * qty;
    if (totalFcc > primaryActiveVoucher.remainingAmountUgx) {
      setFeedback({
        ok: false,
        text: `Overdraft blocked: ${totalFcc.toLocaleString()} FCC exceeds remaining voucher credit (${primaryActiveVoucher.remainingAmountUgx.toLocaleString()} FCC).`,
      });
      return;
    }
    const redId = makeRecordId('FCC-TX').toUpperCase();
    dispatch({
      type: 'redeem-agri-voucher',
      voucherId: primaryActiveVoucher.id,
      redemption: {
        id: redId,
        voucherId: primaryActiveVoucher.id,
        supplierName: item.supplierName,
        itemTitle: `${item.title} × ${qty}`,
        amountUgx: totalFcc,
        redeemedAt: new Date().toISOString().slice(0, 10),
      },
      audit: makeAudit('FCC input purchase completed', `${redId} · ${item.title} · ${totalFcc.toLocaleString()} FCC`),
    });
    setFeedback({
      ok: true,
      text: `Spent ${totalFcc.toLocaleString()} FCC at ${item.supplierName}. Remaining Credit updated automatically.`,
    });
  };

  const handleAutomatedRepayment = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const amount = Number(repayAmount);
    if (!Number.isFinite(amount) || amount <= 0) {
      setFeedback({ ok: false, text: 'Enter a positive repayment amount in FCC / UGX.' });
      return;
    }
    if (summary.outstandingCreditUsedFcc <= 0) {
      setFeedback({ ok: false, text: 'No outstanding FCC credit balance to repay right now.' });
      return;
    }
    const capped = Math.min(amount, summary.outstandingCreditUsedFcc);
    const targetVoucherId = credit.vouchers[0]?.id ?? 'FCC-WALLET';
    const repId = makeRecordId('FCC-REP').toUpperCase();
    dispatch({
      type: 'repay-agri-credit',
      repayment: {
        id: repId,
        voucherId: targetVoucherId,
        sourceType: repaySource,
        sourceRef: repayRef.trim() || 'FARM-SALES-LEDGER',
        amountUgx: capped,
        repaidAt: new Date().toISOString().slice(0, 10),
      },
      audit: makeAudit('Automated FCC repayment processed', `${repId} · ${repaySource} · UGX ${capped.toLocaleString()}`),
    });
    setFeedback({
      ok: true,
      text: `Repayment ${repId} of ${capped.toLocaleString()} FCC (${repaySource}) settled. Credit status updated!`,
    });
  };

  const currentTabOption = WORKFLOW_OPTIONS.find((o) => o.id === activeTab) ?? WORKFLOW_OPTIONS[0]!;

  return (
    <div className="page-stack fcc-page">
      {/* Top Hero Header matching uploaded Flockora Credit Coin design */}
      <header className="fcc-hero-header">
        <div className="fcc-hero-brand">
          <div className="fcc-brand-lockup">
            <img src={assetUrl('images/flockora-logo.jpg')} alt="FLOCKORA" className="fcc-hub-logo" />
            <div>
              <strong className="fcc-hub-name">Flockora</strong>
              <span className="fcc-hub-sub">Poultry Ecosystem Hub</span>
            </div>
          </div>

          <div className="fcc-coin-title-group">
            <FccGoldCoinMark size={58} />
            <div>
              <h1 className="fcc-title">Flockora Credit Coin</h1>
              <p className="fcc-subtitle">
                <em>Farm Data. Financial Power.</em>
              </p>
            </div>
          </div>
        </div>

        <div className="fcc-hero-right">
          <div className="fcc-collateral-ribbon">
            <strong>Collateral-Free Loans</strong>
            <span>Powered by Your Farm Data</span>
          </div>

          <div className="fcc-dropdown-bar">
            <Field label="Credit Coin Workflow Dropdown" className="fcc-workflow-field">
              <Dropdown
                aria-label="Flockora Credit Coin workflow section"
                value={currentTabOption.label}
                selectedOptions={[activeTab]}
                onOptionSelect={(_, d) => {
                  if (isFccTab(d.optionValue ?? null)) {
                    selectTab(d.optionValue as FccWorkflowTab);
                  }
                }}
              >
                {WORKFLOW_OPTIONS.map((opt) => (
                  <Option key={opt.id} value={opt.id} text={opt.label}>
                    {opt.label}
                  </Option>
                ))}
              </Dropdown>
            </Field>

            {registeredFarms.length > 0 ? (
              <Field label="Active Farm Scope" className="fcc-workflow-field">
                <Dropdown
                  aria-label="Select farm for Credit Coin wallet"
                  value={farmCtx.activeFarmName}
                  selectedOptions={[farmCtx.activeFarmId]}
                  onOptionSelect={(_, d) => {
                    if (d.optionValue) {
                      dispatch({
                        type: 'set-active-farm',
                        farmId: String(d.optionValue),
                        farmName: d.optionText ?? farmCtx.activeFarmName,
                      });
                    }
                  }}
                >
                  {registeredFarms.map((farm) => (
                    <Option key={farm.id} value={farm.id} text={farm.name}>
                      {farm.name}
                    </Option>
                  ))}
                </Dropdown>
              </Field>
            ) : null}
          </div>
        </div>
      </header>

      {feedback ? (
        feedback.ok ? (
          <div className="inline-success" role="status">{feedback.text}</div>
        ) : (
          <FormError>{feedback.text}</FormError>
        )
      ) : null}

      {/* Core 3-Column Visual Stage: Farmer Hero | Interactive Credit Wallet | Radiant Coin + 4-Step Flow */}
      <section className="fcc-visual-stage" aria-label="Flockora Credit Coin ecosystem overview">
        {/* Left: Farmer Field Card & Speech Bubble */}
        <article className="fcc-farmer-panel">
          <img
            src={assetUrl('images/hero-chickens.jpg')}
            alt="FLOCKORA farmer inspecting healthy flock"
            className="fcc-farmer-bg"
          />
          <div className="fcc-farmer-scrim" />
          <div className="fcc-speech-bubble">
            <strong>“Get the feeds you need, when you need them!”</strong>
          </div>
          <div className="fcc-farmer-footer">
            <div className="fcc-farmer-meta">
              <Badge appearance="filled" color="success">
                {actor?.fullName ?? farmCtx.activeFarmName}
              </Badge>
              <span>{farmCtx.activeFarmName} · {farmCtx.liveBirds.toLocaleString()} birds tracked</span>
            </div>
            <div className="fcc-farmer-trust-pill">
              <span>AI Trust Score</span>
              <strong>{summary.trustScore} / 100</strong>
            </div>
          </div>
        </article>

        {/* Center: Interactive Smartphone "My Credit Wallet" Card */}
        <article className="fcc-phone-wallet" aria-label="My Credit Wallet">
          <div className="fcc-phone-topbar">
            <div className="fcc-phone-brand">
              <img src={assetUrl('images/flockora-logo.jpg')} alt="Flockora" />
              <span>Flockora</span>
            </div>
            <Badge appearance="tint" color="success" size="small">
              {summary.activeApprovedLimitFcc > 0 ? 'Approved Credit' : 'Data-Backed Limit'}
            </Badge>
          </div>

          <div className="fcc-phone-body">
            <div className="fcc-wallet-heading-row">
              <h2>My Credit Wallet</h2>
              <Caption1>1 FCC = UGX 1</Caption1>
            </div>

            <div className="fcc-green-card">
              <div className="fcc-green-card-left">
                <FccGoldCoinMark size={44} />
                <div>
                  <span className="fcc-green-card-label">Available Flockora Credit</span>
                  <strong className="fcc-green-card-amount">
                    {walletDisplayBalance.toLocaleString()} FCC
                  </strong>
                  <span className="fcc-green-card-sub">
                    1 FCC = UGX 1 of Credit · {summary.activeApprovedLimitFcc > 0 ? 'Active Bank Line' : 'Eligible Limit'}
                  </span>
                </div>
              </div>
              <ArrowTrendingLinesRegular className="fcc-green-card-trend" aria-hidden="true" />
            </div>

            <div className="fcc-wallet-kpis">
              <div className="fcc-wallet-kpi">
                <span className="fcc-kpi-cap">Credit Used</span>
                <strong>UGX {summary.outstandingCreditUsedFcc.toLocaleString()}</strong>
              </div>
              <div className="fcc-wallet-kpi">
                <span className="fcc-kpi-cap">Repayment Status</span>
                <strong className="fcc-status-ok">
                  <CheckmarkCircleRegular />
                  <span>{summary.repaymentStatus}</span>
                </strong>
              </div>
            </div>

            <div className="fcc-tx-box">
              <div className="fcc-tx-header">
                <span>{credit.redemptions.length > 0 ? 'Recent FCC Transactions' : 'Example Transaction'}</span>
                <Caption1>{credit.redemptions.length > 0 ? `${credit.redemptions.length} live` : 'Illustrative preview'}</Caption1>
              </div>
              {credit.redemptions.length > 0 ? (
                credit.redemptions.slice(0, 2).map((tx) => (
                  <div className="fcc-tx-row" key={tx.id}>
                    <div className="fcc-tx-left">
                      <ShoppingBagRegular className="fcc-tx-icon" />
                      <div>
                        <strong>{tx.itemTitle}</strong>
                        <small>{tx.supplierName}</small>
                      </div>
                    </div>
                    <strong className="fcc-tx-amt">{tx.amountUgx.toLocaleString()} FCC</strong>
                  </div>
                ))
              ) : (
                <div className="fcc-tx-row">
                  <div className="fcc-tx-left">
                    <ShoppingBagRegular className="fcc-tx-icon" />
                    <div>
                      <strong>Feed Purchase</strong>
                      <small>(Approved Supplier)</small>
                    </div>
                  </div>
                  <strong className="fcc-tx-amt">150,000 FCC</strong>
                </div>
              )}
            </div>

            <div className="fcc-remaining-bar">
              <CheckmarkCircleRegular />
              <span>
                Remaining Credit: <strong>{summary.remainingCreditFcc.toLocaleString()} FCC</strong>
              </span>
            </div>

            <Button
              appearance="primary"
              size="large"
              className="fcc-request-btn"
              onClick={() => selectTab('request')}
            >
              Request Loan
            </Button>
          </div>
        </article>

        {/* Right: Glowing Gold Coin Hub + Interactive 4-Step "How It Works" */}
        <article className="fcc-how-panel" aria-label="How Flockora Credit Coin works">
          <div className="fcc-how-badge">How It Works</div>

          <div className="fcc-how-grid">
            <div className="fcc-how-medallion">
              <div className="fcc-coin-burst">
                <FccGoldCoinMark size={86} />
                <span className="fcc-coin-burst-label">FLOCKORA CREDIT COIN</span>
              </div>
              <Caption1 className="fcc-coin-hint">Click any step → to open live action</Caption1>
            </div>

            <div className="fcc-steps-col">
              <button
                type="button"
                className={activeTab === 'analysis' ? 'fcc-step-card fcc-step-card--active' : 'fcc-step-card'}
                onClick={() => selectTab('analysis')}
              >
                <span className="fcc-step-num">1</span>
                <span className="fcc-step-icon fcc-step-icon--blue"><DataBarVerticalRegular /></span>
                <span className="fcc-step-text">
                  <strong>Farm Data Analysis</strong>
                  <span>AI checks your production, records &amp; needs.</span>
                </span>
              </button>

              <button
                type="button"
                className={activeTab === 'request' ? 'fcc-step-card fcc-step-card--active' : 'fcc-step-card'}
                onClick={() => selectTab('request')}
              >
                <span className="fcc-step-num">2</span>
                <span className="fcc-step-icon fcc-step-icon--green"><ShieldCheckmarkRegular /></span>
                <span className="fcc-step-text">
                  <strong>Credit Approval</strong>
                  <span>Get a loan limit based on your verified data.</span>
                </span>
              </button>

              <button
                type="button"
                className={activeTab === 'spend' ? 'fcc-step-card fcc-step-card--active' : 'fcc-step-card'}
                onClick={() => selectTab('spend')}
              >
                <span className="fcc-step-num">3</span>
                <span className="fcc-step-icon fcc-step-icon--amber"><ShoppingBagRegular /></span>
                <span className="fcc-step-text">
                  <strong>Access Funds</strong>
                  <span>Use FCC to buy feeds, medicines &amp; more.</span>
                </span>
              </button>

              <button
                type="button"
                className={activeTab === 'repay' ? 'fcc-step-card fcc-step-card--active' : 'fcc-step-card'}
                onClick={() => selectTab('repay')}
              >
                <span className="fcc-step-num">4</span>
                <span className="fcc-step-icon fcc-step-icon--slate"><MoneyRegular /></span>
                <span className="fcc-step-text">
                  <strong>Automated Repayment</strong>
                  <span>Clear your loan after sales.</span>
                </span>
              </button>
            </div>
          </div>
        </article>
      </section>

      {/* Quick Navigation Strip synced with the Dropdown */}
      <div className="fcc-step-pills" role="tablist" aria-label="Flockora Credit Coin quick tabs">
        {WORKFLOW_OPTIONS.map((opt) => (
          <Button
            key={opt.id}
            size="small"
            appearance={activeTab === opt.id ? 'primary' : 'outline'}
            onClick={() => selectTab(opt.id)}
          >
            {opt.shortLabel}
          </Button>
        ))}
      </div>

      {/* Interactive Workflow Workspace */}
      {activeTab === 'analysis' ? (
        <Card className="content-card fcc-workspace-card">
          <div className="fcc-workspace-head">
            <div>
              <Badge appearance="tint" color="informative">STEP 1 · AI FARM DATA ANALYSIS</Badge>
              <h2>Farm Production &amp; Biological Collateral Evaluation</h2>
              <Body1 className="page-description">
                Computes your live FLOCKORA Trust Score from flocks, egg batches, coop climate, and verified CV counts, then mints a tamper-proof SHA-256 / BCS Biological Collateral Certificate.
              </Body1>
            </div>
            <RadialGauge
              value={trust.score}
              label="Trust Score"
              sublabel={`Limit: ${summary.estimatedLimitFcc.toLocaleString()} FCC`}
              unit="/100"
              tone="brand"
              size={128}
            />
          </div>

          <div className="fcc-factor-grid">
            {trust.components.map((comp) => (
              <div className="fcc-factor-item" key={comp.label}>
                <div className="fcc-factor-top">
                  <strong>{comp.label}</strong>
                  <Badge appearance="tint" color="success">{comp.points} / {comp.maxPoints}</Badge>
                </div>
                <Caption1>{comp.detail}</Caption1>
              </div>
            ))}
          </div>

          <div className="hero-actions" style={{ marginTop: 12 }}>
            <Button appearance="primary" icon={<SparkleRegular />} onClick={() => void handleMintCollateral()}>
              Mint Biological Collateral Certificate
            </Button>
            <Button appearance="secondary" onClick={() => selectTab('request')}>
              Continue to Step 2 · Request Loan →
            </Button>
          </div>

          {credit.certificates.length > 0 ? (
            <div className="expanded-list" style={{ marginTop: 12 }}>
              {credit.certificates.map((cert) => (
                <div className="expanded-list-item" key={cert.id}>
                  <div>
                    <strong>{cert.id} · {cert.farmName} ({cert.totalBirds} birds · Trust {cert.trustScore}/100)</strong>
                    <small>SHA-256: <code>{cert.sha256Digest.slice(0, 32)}…</code> · Mode: {cert.bcsMode}</small>
                  </div>
                  <Badge appearance="tint" color="success">{cert.status}</Badge>
                </div>
              ))}
            </div>
          ) : null}
        </Card>
      ) : null}

      {activeTab === 'request' ? (
        <Card className="content-card fcc-workspace-card">
          <div className="fcc-workspace-head">
            <div>
              <Badge appearance="tint" color="success">STEP 2 · CREDIT APPROVAL &amp; INDEPENDENT LENDER REVIEW</Badge>
              <h2>Request Collateral-Free Input Loan (FCC)</h2>
              <Body1 className="page-description">
                Farmers submit data-backed requests to SACCOs or Banks. Financial institutions review the verified Trust Score and issue closed-loop FCC vouchers.
              </Body1>
            </div>
          </div>

          <MessageBar intent="warning" style={{ marginBottom: 12 }}>
            <InfoRegular />
            <MessageBarBody>
              <MessageBarTitle>Independent Institutional Assessment</MessageBarTitle>
              FLOCKORA computes eligibility limits transparently from farm data, but financial institutions independently assess and approve every credit line.
            </MessageBarBody>
          </MessageBar>

          {!isGovernmentViewer ? (
            <form className="expanded-form" onSubmit={(e) => void handleSubmitLoanRequest(e)}>
              <Field label="Partner Financial Institution" required>
                <Dropdown
                  aria-label="Partner Financial Institution"
                  value={institutionName}
                  selectedOptions={[institutionName]}
                  onOptionSelect={(_, d) => {
                    if (d.optionValue) setInstitutionName(String(d.optionValue));
                  }}
                >
                  {financialPartners.map((org) => (
                    <Option key={org.id} value={org.name} text={org.name}>
                      {org.name} ({org.verificationStatus})
                    </Option>
                  ))}
                </Dropdown>
              </Field>

              <Field label="Requested Credit Limit (FCC · 1 FCC = UGX 1)" required>
                <Input
                  type="number"
                  min={50000}
                  step={10000}
                  value={requestedFcc}
                  onChange={(_, d) => setRequestedFcc(d.value)}
                />
              </Field>

              <Field label="Input Purpose (Feeds / Chicks / Vaccines)" required className="expanded-form__wide">
                <Input value={loanPurpose} onChange={(_, d) => setLoanPurpose(d.value)} />
              </Field>

              <div className="hero-actions expanded-form__wide">
                <Button type="submit" appearance="primary" disabled={!canApplyCredit}>
                  Submit FCC Loan Request
                </Button>
                {!canDecideLoan ? (
                  <Button type="button" appearance="secondary" onClick={() => navigate('/auth')}>
                    Sign In as Financial Institution to Assess Loans
                  </Button>
                ) : null}
              </div>
            </form>
          ) : (
            <Caption1>Government Officers view aggregate impact metrics only; individual loan applications remain private between Farmer and SACCO/Bank.</Caption1>
          )}

          {!isGovernmentViewer && credit.applications.length > 0 ? (
            <div className="expanded-list" style={{ marginTop: 14 }}>
              {credit.applications.map((app) => (
                <div className="expanded-list-item" key={app.id}>
                  <div>
                    <strong>{app.id} · {app.farmerName} ({app.institutionName}) — {app.requestedAmountUgx.toLocaleString()} FCC</strong>
                    <small>{app.purpose} · Certificate {app.certificateId} · Trust Score {app.trustScoreAtSubmission}/100</small>
                  </div>
                  <div className="row-actions">
                    {app.status === 'Pending independent assessment' && canDecideLoan ? (
                      <>
                        <Button size="small" appearance="primary" onClick={() => handleLenderDecision(app.id, 'Approved')}>
                          Approve &amp; Issue FCC
                        </Button>
                        <Button size="small" appearance="subtle" onClick={() => handleLenderDecision(app.id, 'Rejected')}>
                          Decline
                        </Button>
                      </>
                    ) : (
                      <Badge
                        appearance="tint"
                        color={app.status === 'Approved' ? 'success' : app.status === 'Rejected' ? 'danger' : 'warning'}
                      >
                        {app.status}
                      </Badge>
                    )}
                  </div>
                </div>
              ))}
            </div>
          ) : null}
        </Card>
      ) : null}

      {activeTab === 'spend' ? (
        <Card className="content-card fcc-workspace-card">
          <div className="fcc-workspace-head">
            <div>
              <Badge appearance="tint" color="warning">STEP 3 · ACCESS FUNDS (CLOSED-LOOP INPUTS)</Badge>
              <h2>Spend FCC with Approved Feed, Chick &amp; Vet Suppliers</h2>
              <Body1 className="page-description">
                Approved FCC balances are strictly closed-loop for verified feeds, medicines, day-old chicks, and farm supplies — eliminating loan diversion risk.
              </Body1>
            </div>
            <Badge appearance="filled" color={primaryActiveVoucher ? 'success' : 'informative'}>
              {primaryActiveVoucher
                ? `Active Voucher: ${primaryActiveVoucher.remainingAmountUgx.toLocaleString()} FCC`
                : 'Awaiting Active FCC Voucher'}
            </Badge>
          </div>

          <form className="expanded-form" onSubmit={handleSpendFcc}>
            <Field label="Approved Supplier Input Bundle" required className="expanded-form__wide">
              <Dropdown
                aria-label="Select approved supplier input"
                value={FCC_APPROVED_INPUTS.find((i) => i.id === selectedInputId)?.title ?? ''}
                selectedOptions={[selectedInputId]}
                onOptionSelect={(_, d) => {
                  if (d.optionValue) setSelectedInputId(String(d.optionValue));
                }}
              >
                {FCC_APPROVED_INPUTS.map((item) => (
                  <Option
                    key={item.id}
                    value={item.id}
                    text={`${item.title} — ${item.unitPriceUgx.toLocaleString()} FCC`}
                  >
                    {item.title} ({item.supplierName}) — {item.unitPriceUgx.toLocaleString()} FCC / {item.unitLabel}
                  </Option>
                ))}
              </Dropdown>
            </Field>

            <Field label="Quantity" required>
              <Input type="number" min={1} max={25} value={inputQty} onChange={(_, d) => setInputQty(d.value)} />
            </Field>

            <div className="hero-actions" style={{ alignSelf: 'end' }}>
              <Button type="submit" appearance="primary" icon={<ShoppingBagRegular />} disabled={!primaryActiveVoucher}>
                Pay with FCC Coin
              </Button>
              <Button type="button" appearance="secondary" onClick={() => navigate('/market?tab=inputs')}>
                Browse Full Marketplace →
              </Button>
            </div>
          </form>

          {credit.redemptions.length > 0 ? (
            <div className="expanded-list" style={{ marginTop: 14 }}>
              {credit.redemptions.map((tx) => (
                <div className="expanded-list-item" key={tx.id}>
                  <div>
                    <strong>{tx.itemTitle} — {tx.amountUgx.toLocaleString()} FCC</strong>
                    <small>{tx.supplierName} · Voucher {tx.voucherId} · {tx.redeemedAt}</small>
                  </div>
                  <Badge appearance="tint" color="success">Fulfilled</Badge>
                </div>
              ))}
            </div>
          ) : null}
        </Card>
      ) : null}

      {activeTab === 'repay' ? (
        <Card className="content-card fcc-workspace-card">
          <div className="fcc-workspace-head">
            <div>
              <Badge appearance="tint" color="success">STEP 4 · AUTOMATED REPAYMENT AFTER SALES</Badge>
              <h2>Clear FCC Loan Balance from Egg &amp; Poultry Sales</h2>
              <Body1 className="page-description">
                When your flock lays or buyers settle offtake orders, repayments deduct cleanly from recorded sales to strengthen your next borrowing limit.
              </Body1>
            </div>
            <Badge appearance="filled" color={summary.outstandingCreditUsedFcc === 0 ? 'success' : 'warning'}>
              Outstanding: {summary.outstandingCreditUsedFcc.toLocaleString()} FCC ({summary.repaymentStatus})
            </Badge>
          </div>

          <form className="expanded-form" onSubmit={handleAutomatedRepayment}>
            <Field label="Repayment Channel" required>
              <Dropdown
                aria-label="Automated repayment source"
                value={repaySource}
                selectedOptions={[repaySource]}
                onOptionSelect={(_, d) => {
                  if (d.optionValue) {
                    setRepaySource(d.optionValue as typeof repaySource);
                  }
                }}
              >
                <Option value="Automated Egg Sales Deduction">Automated Egg Sales Deduction</Option>
                <Option value="Poultry Offtake Settlement">Poultry Offtake Settlement</Option>
                <Option value="Manual Wallet Repayment">Manual Wallet Repayment</Option>
              </Dropdown>
            </Field>

            <Field label="Linked Batch / Order Ref" required>
              <Input value={repayRef} onChange={(_, d) => setRepayRef(d.value)} />
            </Field>

            <Field label="Amount to Settle (FCC / UGX)" required>
              <Input type="number" min={1000} step={1000} value={repayAmount} onChange={(_, d) => setRepayAmount(d.value)} />
            </Field>

            <div className="hero-actions" style={{ alignSelf: 'end' }}>
              <Button type="submit" appearance="primary" icon={<CheckmarkCircleRegular />} disabled={summary.outstandingCreditUsedFcc <= 0}>
                Execute Repayment
              </Button>
            </div>
          </form>

          {(credit.repayments ?? []).length > 0 ? (
            <div className="expanded-list" style={{ marginTop: 14 }}>
              {(credit.repayments ?? []).map((rep) => (
                <div className="expanded-list-item" key={rep.id}>
                  <div>
                    <strong>{rep.sourceType} · {rep.amountUgx.toLocaleString()} FCC</strong>
                    <small>Ref: {rep.sourceRef} · Voucher {rep.voucherId} · {rep.repaidAt}</small>
                  </div>
                  <Badge appearance="tint" color="success">Settled</Badge>
                </div>
              ))}
            </div>
          ) : null}
        </Card>
      ) : null}

      {/* Always-visible 3 Stakeholder Benefit Cards (Green Farmers / Blue Financial Institutions / Violet Government) */}
      <section className="fcc-stakeholder-grid" aria-label="Benefits for farmers, financial institutions, and government">
        <article className="fcc-stakeholder-card fcc-stakeholder-card--green">
          <div className="fcc-stakeholder-head">
            <span className="fcc-stakeholder-badge"><WalletRegular /></span>
            <div>
              <h3>For Farmers</h3>
              <Caption1>{farmCtx.liveBirds.toLocaleString()} birds · Trust Score {summary.trustScore}/100</Caption1>
            </div>
          </div>
          <ul>
            <li>✓ Get instant credit</li>
            <li>✓ Prevent production losses</li>
            <li>✓ Grow your business</li>
          </ul>
          <Button appearance="outline" size="small" className="fcc-stakeholder-btn" onClick={() => selectTab('analysis')}>
            Open Farm Data Analysis
          </Button>
        </article>

        <article className="fcc-stakeholder-card fcc-stakeholder-card--blue">
          <div className="fcc-stakeholder-head">
            <span className="fcc-stakeholder-badge"><BuildingBankRegular /></span>
            <div>
              <h3>For Financial Institutions</h3>
              <Caption1>{financialPartners.length} SACCO / Bank partner(s) · {credit.applications.length} application(s)</Caption1>
            </div>
          </div>
          <ul>
            <li>✓ New lending opportunities</li>
            <li>✓ Interest income</li>
            <li>✓ Lower risk with AI data</li>
          </ul>
          <Button appearance="outline" size="small" className="fcc-stakeholder-btn" onClick={() => selectTab('request')}>
            Review Credit Applications
          </Button>
        </article>

        <article className="fcc-stakeholder-card fcc-stakeholder-card--purple">
          <div className="fcc-stakeholder-head">
            <span className="fcc-stakeholder-badge"><ShieldCheckmarkRegular /></span>
            <div>
              <h3>For Government</h3>
              <Caption1>Formal value-chain traceability &amp; food security</Caption1>
            </div>
          </div>
          <ul>
            <li>✓ Higher tax revenue</li>
            <li>✓ More jobs &amp; food security</li>
            <li>✓ Better infrastructure</li>
          </ul>
          <Button appearance="outline" size="small" className="fcc-stakeholder-btn" onClick={() => navigate('/analytics')}>
            View Sector Impact
          </Button>
        </article>
      </section>

      {/* Bottom UN SDG Impact Footer Bar matching uploaded artwork */}
      <footer className="fcc-sdg-bar" aria-label="Sustainable Development Goals alignment">
        <div className="fcc-sdg-lead">
          <span className="fcc-sdg-wheel" aria-hidden="true" />
          <strong>Supports SDGs</strong>
        </div>

        <div className="fcc-sdg-items">
          <div className="fcc-sdg-item">
            <span className="fcc-sdg-code fcc-sdg--amber">SDG 2</span>
            <span>Zero Hunger</span>
          </div>
          <div className="fcc-sdg-item">
            <span className="fcc-sdg-code fcc-sdg--crimson">SDG 8</span>
            <span>Decent Work &amp; Economic Growth</span>
          </div>
          <div className="fcc-sdg-item">
            <span className="fcc-sdg-code fcc-sdg--orange">SDG 9</span>
            <span>Innovation &amp; Infrastructure</span>
          </div>
          <div className="fcc-sdg-item">
            <span className="fcc-sdg-code fcc-sdg--red">SDG 1</span>
            <span>No Poverty</span>
          </div>
        </div>

        <div className="fcc-sdg-motto">
          A Smarter Poultry Ecosystem for a Prosperous Africa
        </div>
      </footer>
    </div>
  );
}
