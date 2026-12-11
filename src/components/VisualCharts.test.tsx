import { FluentProvider } from '@fluentui/react-components';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { BarChartVisual, ClimateBar, RadialGauge, SegmentedStrip, TrendAreaChart } from './VisualCharts';
import { lightTheme } from '../theme';

describe('VisualCharts graphical components', () => {
  it('renders gauges, bar charts, trend charts, segmented strips, and climate bars', () => {
    render(
      <FluentProvider theme={lightTheme}>
        <RadialGauge value={82} label="Trust Score" unit="/100" />
        <BarChartVisual title="Flock birds" data={[{ label: 'FLOCK-A1', value: 420 }]} />
        <TrendAreaChart title="Egg trend" points={[{ label: 'Mon', value: 100 }, { label: 'Tue', value: 120 }]} />
        <SegmentedStrip segments={[{ label: 'Reconciled', value: 76, color: '#2f7d4a' }]} />
        <ClimateBar label="Temperature" value={26} max={40} unit="°C" warnAbove={28} />
      </FluentProvider>,
    );

    expect(screen.getByText('Trust Score')).toBeInTheDocument();
    expect(screen.getByText('82/100')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Flock birds' })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Egg trend' })).toBeInTheDocument();
    expect(screen.getByText('26°C')).toBeInTheDocument();
  });
});
