import { Caption1, Card } from '@fluentui/react-components';

interface RadialGaugeProps {
  value: number;
  max?: number;
  label: string;
  sublabel?: string;
  unit?: string;
  tone?: 'brand' | 'accent' | 'warning' | 'danger';
  size?: number;
}

const TONE_COLOR: Record<NonNullable<RadialGaugeProps['tone']>, string> = {
  brand: '#2f7d4a',
  accent: '#e09f3e',
  warning: '#d97706',
  danger: '#c4314b',
};

export function RadialGauge({
  value,
  max = 100,
  label,
  sublabel,
  unit = '%',
  tone = 'brand',
  size = 116,
}: RadialGaugeProps) {
  const clamped = Math.max(0, Math.min(max, value));
  const ratio = max > 0 ? clamped / max : 0;
  const strokeWidth = 10;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference * (1 - ratio);
  const strokeColor = TONE_COLOR[tone];

  return (
    <Card className="visual-gauge-card" aria-label={`${label}: ${clamped}${unit}`}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="visual-gauge-svg" role="img" aria-label={`${label} gauge`}>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="var(--surface-sunken)"
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={strokeColor}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
        <text
          x="50%"
          y="50%"
          dominantBaseline="central"
          textAnchor="middle"
          fill="var(--text-main)"
          fontSize="20"
          fontWeight="700"
        >
          {Math.round(clamped)}{unit}
        </text>
      </svg>
      <strong className="visual-gauge-label">{label}</strong>
      {sublabel ? <Caption1 className="visual-gauge-sub">{sublabel}</Caption1> : null}
    </Card>
  );
}

export interface BarDatum {
  label: string;
  value: number;
  sublabel?: string;
  tone?: 'brand' | 'accent' | 'warning';
}

export function BarChartVisual({
  title,
  data,
  unit = '',
  height = 170,
}: {
  title: string;
  data: BarDatum[];
  unit?: string;
  height?: number;
}) {
  const maxVal = Math.max(...data.map((d) => d.value), 1);
  const width = Math.max(320, data.length * 74);
  const padTop = 24;
  const padBottom = 34;
  const chartHeight = height - padTop - padBottom;

  return (
    <div className="visual-chart-wrap" role="img" aria-label={title}>
      <svg viewBox={`0 0 ${width} ${height}`} className="visual-chart-svg" preserveAspectRatio="xMidYMid meet">
        {[0.25, 0.5, 0.75, 1].map((step) => {
          const y = padTop + chartHeight * (1 - step);
          return (
            <line
              key={step}
              x1={8}
              x2={width - 8}
              y1={y}
              y2={y}
              stroke="var(--line)"
              strokeDasharray="3 3"
              strokeWidth={1}
            />
          );
        })}
        {data.map((d, idx) => {
          const slot = (width - 16) / Math.max(data.length, 1);
          const barW = Math.min(42, slot * 0.56);
          const barH = Math.max(6, (d.value / maxVal) * chartHeight);
          const x = 8 + idx * slot + (slot - barW) / 2;
          const y = padTop + chartHeight - barH;
          const fill = d.tone === 'accent' ? '#e09f3e' : d.tone === 'warning' ? '#d97706' : 'var(--brand-primary)';
          return (
            <g key={d.label}>
              <rect x={x} y={y} width={barW} height={barH} rx={6} fill={fill} opacity={0.92} />
              <text
                x={x + barW / 2}
                y={Math.max(14, y - 6)}
                textAnchor="middle"
                fill="var(--text-main)"
                fontSize="11"
                fontWeight="700"
              >
                {d.value.toLocaleString()}{unit}
              </text>
              <text
                x={x + barW / 2}
                y={height - 14}
                textAnchor="middle"
                fill="var(--text-muted)"
                fontSize="11"
              >
                {d.label}
              </text>
              {d.sublabel ? (
                <text
                  x={x + barW / 2}
                  y={height - 2}
                  textAnchor="middle"
                  fill="var(--text-muted)"
                  fontSize="9"
                >
                  {d.sublabel}
                </text>
              ) : null}
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export function TrendAreaChart({
  title,
  points,
  unit = '',
  height = 155,
}: {
  title: string;
  points: { label: string; value: number }[];
  unit?: string;
  height?: number;
}) {
  const width = 420;
  const padX = 28;
  const padTop = 22;
  const padBottom = 28;
  const innerW = width - padX * 2;
  const innerH = height - padTop - padBottom;
  const minVal = Math.min(...points.map((p) => p.value), 0);
  const maxVal = Math.max(...points.map((p) => p.value), 1);
  const span = Math.max(1, maxVal - minVal);

  const coords = points.map((p, idx) => {
    const x = padX + (points.length > 1 ? (idx / (points.length - 1)) * innerW : innerW / 2);
    const y = padTop + innerH - ((p.value - minVal) / span) * innerH;
    return { ...p, x, y };
  });

  const linePath = coords.map((c, idx) => `${idx === 0 ? 'M' : 'L'} ${c.x} ${c.y}`).join(' ');
  const areaPath = coords.length
    ? `${linePath} L ${coords[coords.length - 1]!.x} ${padTop + innerH} L ${coords[0]!.x} ${padTop + innerH} Z`
    : '';

  return (
    <div className="visual-chart-wrap" role="img" aria-label={title}>
      <svg viewBox={`0 0 ${width} ${height}`} className="visual-chart-svg">
        <defs>
          <linearGradient id="trend-fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#2f7d4a" stopOpacity="0.32" />
            <stop offset="100%" stopColor="#2f7d4a" stopOpacity="0.02" />
          </linearGradient>
        </defs>
        {areaPath ? <path d={areaPath} fill="url(#trend-fill)" /> : null}
        {linePath ? <path d={linePath} fill="none" stroke="#2f7d4a" strokeWidth={2.5} strokeLinecap="round" /> : null}
        {coords.map((c) => (
          <g key={c.label}>
            <circle cx={c.x} cy={c.y} r={4} fill="#e09f3e" stroke="#fff" strokeWidth={1.5} />
            <text x={c.x} y={Math.max(12, c.y - 8)} textAnchor="middle" fill="var(--text-main)" fontSize="10" fontWeight="700">
              {c.value}{unit}
            </text>
            <text x={c.x} y={height - 8} textAnchor="middle" fill="var(--text-muted)" fontSize="10">
              {c.label}
            </text>
          </g>
        ))}
      </svg>
    </div>
  );
}

export interface SegmentItem {
  label: string;
  value: number;
  color: string;
}

export function SegmentedStrip({ segments }: { segments: SegmentItem[] }) {
  const total = Math.max(
    segments.reduce((s, item) => s + Math.max(0, item.value), 0),
    1,
  );
  return (
    <div className="visual-strip-wrap">
      <div className="visual-strip-track" role="img" aria-label="Distribution bar">
        {segments.map((seg) => {
          const pct = Math.round((Math.max(0, seg.value) / total) * 100);
          return (
            <div
              key={seg.label}
              style={{ width: `${pct}%`, background: seg.color }}
              title={`${seg.label}: ${seg.value}`}
            />
          );
        })}
      </div>
      <div className="visual-strip-legend">
        {segments.map((seg) => (
          <span key={seg.label} className="visual-legend-item">
            <span className="visual-legend-dot" style={{ background: seg.color }} />
            <span>{seg.label}: <strong>{seg.value}</strong></span>
          </span>
        ))}
      </div>
    </div>
  );
}

export function ClimateBar({ label, value, max, unit, warnAbove }: {
  label: string;
  value: number;
  max: number;
  unit: string;
  warnAbove: number;
}) {
  const pct = Math.max(5, Math.min(100, Math.round((value / max) * 100)));
  const isWarn = value > warnAbove;
  return (
    <div className="climate-bar">
      <div className="climate-bar__head">
        <span>{label}</span>
        <strong>{value}{unit}</strong>
      </div>
      <div className="climate-bar__track">
        <div
          className="climate-bar__fill"
          style={{
            width: `${pct}%`,
            background: isWarn ? '#d97706' : '#2f7d4a',
          }}
        />
      </div>
    </div>
  );
}

export interface DualBarPoint {
  label: string;
  primary: number;
  secondary: number;
}

export function GroupedDualBarChart({
  title,
  primaryLabel,
  secondaryLabel,
  data,
  height = 190,
}: {
  title: string;
  primaryLabel: string;
  secondaryLabel: string;
  data: DualBarPoint[];
  height?: number;
}) {
  const maxRaw = Math.max(...data.flatMap((d) => [d.primary, d.secondary]), 100);
  const maxVal = Math.max(400, Math.ceil(maxRaw / 100) * 100);
  const width = 460;
  const padLeft = 36;
  const padRight = 10;
  const padTop = 14;
  const padBottom = 28;
  const chartW = width - padLeft - padRight;
  const chartH = height - padTop - padBottom;
  const ticks = [0, 0.25, 0.5, 0.75, 1];
  const slotW = chartW / Math.max(data.length, 1);
  const barW = Math.max(6, Math.min(11, slotW * 0.27));

  return (
    <div className="dual-chart-wrap" role="img" aria-label={title}>
      <div className="dual-chart-legend">
        <span className="dual-legend-item">
          <span className="dual-legend-dot" style={{ background: '#219645' }} />
          {primaryLabel}
        </span>
        <span className="dual-legend-item">
          <span className="dual-legend-dot" style={{ background: '#2d7fe3' }} />
          {secondaryLabel}
        </span>
      </div>
      <svg viewBox={`0 0 ${width} ${height}`} className="visual-chart-svg" preserveAspectRatio="xMidYMid meet">
        {ticks.map((t) => {
          const y = padTop + chartH * (1 - t);
          return (
            <g key={t}>
              <line
                x1={padLeft}
                x2={width - padRight}
                y1={y}
                y2={y}
                stroke="#e5ece8"
                strokeWidth={1}
              />
              <text
                x={padLeft - 6}
                y={y + 3}
                textAnchor="end"
                fill="#718076"
                fontSize="10"
              >
                {Math.round(maxVal * t)}
              </text>
            </g>
          );
        })}
        {data.map((d, idx) => {
          const cx = padLeft + idx * slotW + slotW / 2;
          const h1 = Math.max(3, (d.primary / maxVal) * chartH);
          const h2 = Math.max(3, (d.secondary / maxVal) * chartH);
          const showLabel = data.length <= 7 || idx % 2 === 0 || idx === data.length - 1;
          return (
            <g key={`${d.label}-${idx}`}>
              <rect
                x={cx - barW - 1.5}
                y={padTop + chartH - h1}
                width={barW}
                height={h1}
                rx={3}
                fill="#219645"
              />
              <rect
                x={cx + 1.5}
                y={padTop + chartH - h2}
                width={barW}
                height={h2}
                rx={3}
                fill="#2d7fe3"
              />
              {showLabel ? (
                <text
                  x={cx}
                  y={height - 8}
                  textAnchor="middle"
                  fill="#68766d"
                  fontSize="10"
                >
                  {d.label}
                </text>
              ) : null}
            </g>
          );
        })}
      </svg>
    </div>
  );
}

