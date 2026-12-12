import {
  Body1,
  Button,
  Card,
  MessageBar,
  MessageBarBody,
  MessageBarTitle,
  Skeleton,
  SkeletonItem,
  Title1,
  Title3,
} from '@fluentui/react-components';
import {
  ArrowClockwiseRegular,
  ArrowRightRegular,
  BoxRegular,
  BuildingRegular,
  CheckmarkCircleFilled,
  DataBarVerticalRegular,
  FoodEggRegular,
  HeartPulseRegular,
  PeopleRegular,
  ShoppingBagRegular,
  WarningRegular,
} from '@fluentui/react-icons';
import type { PropsWithChildren, ReactNode } from 'react';
import { useInRouterContext, useNavigate } from 'react-router-dom';
import type { PreviewDataState } from '../api/previewState';
import { writePreviewState } from '../api/previewState';
import { t } from '../i18n/translations';
import { useFarm } from '../state/FarmProvider';

function assetUrl(path: string): string {
  const base = import.meta.env.BASE_URL || '/';
  return `${base.replace(/\/$/, '')}/${path.replace(/^\//, '')}`;
}

interface PageTitleProps {
  eyebrow: string;
  title: string;
  description: string;
  action?: ReactNode;
}

export function PageTitle({ eyebrow, title, description, action }: PageTitleProps) {
  return (
    <header className="page-title">
      <div>
        <div className="eyebrow">{eyebrow}</div>
        <Title1>{title}</Title1>
        <Body1 className="page-description">{description}</Body1>
      </div>
      {action ? <div className="page-title__actions">{action}</div> : null}
    </header>
  );
}

interface HeroPanelProps extends PropsWithChildren {
  eyebrow: string;
  title: string;
  description: string;
  primaryAction?: ReactNode;
  secondaryAction?: ReactNode;
  className?: string;
  statusLabel?: string;
  statusDetail?: string;
  heroImage?: string;
}

export function HeroPanel({
  eyebrow,
  title,
  description,
  primaryAction,
  secondaryAction,
  className = '',
  statusLabel = 'System Active',
  statusDetail = 'Offline-ready workspace',
  heroImage = 'images/hero-chickens.jpg',
}: HeroPanelProps) {
  return (
    <Card className={`hero-panel ${className}`}>
      <img src={assetUrl(heroImage)} alt="" aria-hidden="true" className="hero-photo-bg" />
      <div className="hero-photo-scrim" aria-hidden="true" />
      <div className="hero-content-wrap">
        <div className="hero-content">
          <div className="hero-eyebrow">{eyebrow}</div>
          <Title3>{title}</Title3>
          <Body1>{description}</Body1>
          {(primaryAction || secondaryAction) ? (
            <div className="hero-actions">
              {primaryAction}
              {secondaryAction}
            </div>
          ) : null}
        </div>
        <div className="hero-status-pill" aria-label={statusLabel}>
          <span className="hero-status-icon">
            <CheckmarkCircleFilled />
          </span>
          <div className="hero-status-text">
            <strong>{statusLabel}</strong>
            <span>{statusDetail}</span>
          </div>
        </div>
      </div>
    </Card>
  );
}

export type ShowcaseTone = 'green' | 'blue' | 'purple' | 'orange' | 'slate' | 'emerald';

export interface ShowcaseStat {
  label: string;
  value: string;
}

export function ModuleShowcaseCard({
  title,
  subtitle,
  badgeText = 'Active',
  tone = 'green',
  image,
  imageAlt,
  icon,
  stats,
  actionLabel,
  onAction,
}: {
  title: string;
  subtitle: string;
  badgeText?: string;
  tone?: ShowcaseTone;
  image: string;
  imageAlt: string;
  icon: ReactNode;
  stats: ShowcaseStat[];
  actionLabel: string;
  onAction: () => void;
}) {
  return (
    <Card className="module-showcase-card">
      <div className={`module-showcase-head module-showcase-head--${tone}`}>
        <div className="module-showcase-title">
          <span className="module-showcase-icon">{icon}</span>
          <strong>{title}</strong>
        </div>
        <span className="module-showcase-badge">
          <CheckmarkCircleFilled /> {badgeText}
        </span>
      </div>
      <div className="module-showcase-body">
        <div className="module-showcase-sub">{subtitle}</div>
        <div className="module-showcase-split">
          <img src={assetUrl(image)} alt={imageAlt} className="module-showcase-thumb" />
          <div className="module-showcase-stats">
            {stats.map((st) => (
              <div key={st.label} className="module-stat-pair">
                <span>{st.label}</span>
                <strong>{st.value}</strong>
              </div>
            ))}
          </div>
        </div>
        <button
          type="button"
          className={`module-showcase-cta module-showcase-cta--${tone}`}
          onClick={onAction}
        >
          <span>{actionLabel}</span>
          <ArrowRightRegular />
        </button>
      </div>
    </Card>
  );
}

export function SystemHealthPanel({
  items,
}: {
  items: Array<{ label: string; status: string; healthy?: boolean }>;
}) {
  return (
    <Card className="system-health-card">
      <div className="system-health-head">
        <HeartPulseRegular style={{ color: '#219645', fontSize: 18 }} />
        <strong>System Health</strong>
      </div>
      <div className="system-health-list">
        {items.map((item) => (
          <div key={item.label} className="system-health-row">
            <span>{item.label}</span>
            <span className="system-health-state">
              <span
                className="system-health-dot"
                style={{ background: item.healthy === false ? '#d97706' : '#219645' }}
              />
              {item.status}
            </span>
          </div>
        ))}
      </div>
    </Card>
  );
}

const VALUE_CHAIN_STEPS = [
  { label: 'Inputs', route: '/market?tab=inputs', tone: '#eab308', icon: <FoodEggRegular /> },
  { label: 'Breeding', route: '/portal/hatchery', tone: '#f59e0b', icon: <PeopleRegular /> },
  { label: 'Farming', route: '/flocks', tone: '#22c55e', icon: <BuildingRegular /> },
  { label: 'Processing', route: '/vision', tone: '#64748b', icon: <DataBarVerticalRegular /> },
  { label: 'Marketing', route: '/market', tone: '#16a34a', icon: <ShoppingBagRegular /> },
  { label: 'Consumers', route: '/partners', tone: '#2563eb', icon: <PeopleRegular /> },
];

function ValueChainStripInner({ onSelectRoute }: { onSelectRoute?: (route: string) => void }) {
  return (
    <section className="value-chain-section" aria-label="Poultry Value Chain at a Glance">
      <Card className="value-chain-card">
        <div className="value-chain-head">
          <BuildingRegular style={{ color: '#1b8c3f', fontSize: 18 }} />
          <strong>Poultry Value Chain at a Glance</strong>
        </div>
        <div className="value-chain-flow">
          {VALUE_CHAIN_STEPS.map((step, idx) => (
            <div key={step.label} className="value-chain-step-wrap">
              <button type="button" className="value-chain-step" onClick={() => onSelectRoute?.(step.route)}>
                <span className="value-chain-circle" style={{ borderColor: step.tone, color: step.tone }}>
                  {step.icon}
                </span>
                <span>{step.label}</span>
              </button>
              {idx < VALUE_CHAIN_STEPS.length - 1 ? (
                <ArrowRightRegular className="value-chain-arrow" aria-hidden="true" />
              ) : null}
            </div>
          ))}
        </div>
      </Card>

      <Card className="value-promo-card">
        <img src={assetUrl('images/sidebar-rooster.jpg')} alt="Poultry ecosystem" className="value-promo-bg" />
        <div className="value-promo-scrim" />
        <div className="value-promo-content">
          <strong>Together for a</strong>
          <strong className="value-promo-gold">Thriving Poultry Sector</strong>
          <Button
            size="small"
            appearance="primary"
            className="value-promo-btn"
            icon={<ArrowRightRegular />}
            iconPosition="after"
            onClick={() => onSelectRoute?.('/partners')}
          >
            Explore More
          </Button>
        </div>
      </Card>
    </section>
  );
}

function RouterValueChainStrip() {
  const navigate = useNavigate();
  return <ValueChainStripInner onSelectRoute={(route) => navigate(route)} />;
}

export function ValueChainStrip() {
  const inRouter = useInRouterContext();
  return inRouter ? <RouterValueChainStrip /> : <ValueChainStripInner />;
}

interface DataRegionProps extends PropsWithChildren {
  state: PreviewDataState;
  title: string;
  emptyAction?: ReactNode;
  onRetry: () => void;
  emptyMessage?: string;
}

export function DataRegion({ state, title, children, emptyAction, onRetry, emptyMessage }: DataRegionProps) {
  const { state: farm } = useFarm();
  const language = farm.settings.language;
  if (state === 'loading') {
    return (
      <Card className="state-card" aria-label={`${title}: ${t(language, 'loading')}`}>
        <Skeleton aria-hidden="true">
          <SkeletonItem size={24} />
          <SkeletonItem size={16} />
          <SkeletonItem size={16} />
          <SkeletonItem size={16} />
        </Skeleton>
        <Body1>{t(language, 'loading')} {title.toLowerCase()}…</Body1>
      </Card>
    );
  }
  if (state === 'error') {
    return (
      <MessageBar intent="error" className="state-message">
        <WarningRegular />
        <MessageBarBody>
          <MessageBarTitle>{title} could not be loaded</MessageBarTitle>
          Saved records remain on this device. Try the local view again.
        </MessageBarBody>
        <Button appearance="secondary" icon={<ArrowClockwiseRegular />} onClick={() => { onRetry(); writePreviewState('data'); }}>{t(language, 'tryAgain')}</Button>
      </MessageBar>
    );
  }
  if (state === 'empty') {
    return (
      <Card className="empty-state">
        <BoxRegular className="empty-state__icon" aria-hidden="true" />
        <Title3>{emptyMessage ?? t(language, 'noRecords')}</Title3>
        <Body1>{t(language, 'createFirstRecord')} to see it here.</Body1>
        {emptyAction}
      </Card>
    );
  }
  return <section aria-label={title} className="data-region">{children}</section>;
}

export function SectionHeading({ title, icon, action }: { title: string; icon: ReactNode; action?: ReactNode }) {
  return (
    <div className="section-heading">
      <div className="section-heading__title">{icon}<Title3>{title}</Title3></div>
      {action}
    </div>
  );
}

export function FormError({ children }: PropsWithChildren) {
  return <MessageBar intent="error" className="form-error"><MessageBarBody>{children}</MessageBarBody></MessageBar>;
}
