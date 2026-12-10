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
import { ArrowClockwiseRegular, BoxRegular, WarningRegular } from '@fluentui/react-icons';
import type { PropsWithChildren, ReactNode } from 'react';
import type { PreviewDataState } from '../api/previewState';
import { t } from '../i18n/translations';
import { useFarm } from '../state/FarmProvider';
import { writePreviewState } from '../api/previewState';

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
}

export function HeroPanel({ eyebrow, title, description, primaryAction, secondaryAction, className = '' }: HeroPanelProps) {
  return (
    <Card className={`hero-panel ${className}`}>
      <svg className="hero-mesh" aria-hidden="true" viewBox="0 0 800 400" preserveAspectRatio="none">
        <defs>
          <radialGradient id="hero-accent" cx="0%" cy="0%" r="80%">
            <stop offset="0%" stopColor="var(--brand-accent)" stopOpacity="0.55" />
            <stop offset="100%" stopColor="var(--brand-accent)" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="hero-primary" cx="100%" cy="100%" r="80%">
            <stop offset="0%" stopColor="var(--brand-primary)" stopOpacity="0.55" />
            <stop offset="100%" stopColor="var(--brand-primary)" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width="800" height="400" fill="url(#hero-accent)" />
        <rect width="800" height="400" fill="url(#hero-primary)" />
      </svg>
      <div className="hero-content">
        <div className="hero-eyebrow">{eyebrow}</div>
        <Title3>{title}</Title3>
        <Body1>{description}</Body1>
        <div className="hero-actions">
          {primaryAction}
          {secondaryAction}
        </div>
      </div>
    </Card>
  );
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

