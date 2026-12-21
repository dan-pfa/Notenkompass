import type { CSSProperties } from 'react';
import type { HalfYear } from '../types';
import { formatPoints } from '../lib/grades';

export interface TrendPoint {
  halfYear: HalfYear;
  average: number | null;
}

export function Sparkline({
  values,
  stroke,
}: {
  values: Array<number | null>;
  stroke?: string;
}) {
  const valid = values
    .map((value, index) => ({ value, index }))
    .filter((item): item is { value: number; index: number } => item.value !== null);

  if (valid.length === 0) {
    return (
      <svg className="sparkline" viewBox="0 0 120 36" aria-hidden="true">
        <line x1="8" y1="19" x2="112" y2="19" className="sparkline-ghost" />
      </svg>
    );
  }

  const rawMin = Math.min(...valid.map((item) => item.value));
  const rawMax = Math.max(...valid.map((item) => item.value));
  const min = Math.max(0, rawMin - 1.2);
  const max = Math.min(15, rawMax + 1.2);
  const span = Math.max(1.5, max - min);
  const toX = (index: number) => 9 + (index * 102) / 3;
  const toY = (value: number) => 28 - ((value - min) / span) * 21;

  const coords = valid.map((item) => `${toX(item.index).toFixed(1)},${toY(item.value).toFixed(1)}`);
  const last = valid[valid.length - 1];

  return (
    <svg
      className="sparkline"
      viewBox="0 0 120 36"
      aria-hidden="true"
      style={stroke ? ({ '--spark-stroke': stroke } as CSSProperties) : undefined}
    >
      <polyline points={coords.join(' ')} pathLength={100} className="sparkline-line" />
      {valid.map((item) => (
        <circle
          key={item.index}
          cx={toX(item.index)}
          cy={toY(item.value)}
          r={item.index === last.index ? 2.9 : 1.7}
          className={item.index === last.index ? 'sparkline-dot end' : 'sparkline-dot'}
        />
      ))}
    </svg>
  );
}

export function TrendChart({
  points,
  activeHalfYear,
  decimals,
}: {
  points: TrendPoint[];
  activeHalfYear: HalfYear;
  decimals: number;
}) {
  const width = 320;
  const height = 196;
  const pad = { left: 30, right: 16, top: 24, bottom: 30 };
  const innerW = width - pad.left - pad.right;
  const innerH = height - pad.top - pad.bottom;
  const yMax = 15;
  const xFor = (index: number) => pad.left + (index * innerW) / 3;
  const yFor = (value: number) => pad.top + innerH - (value / yMax) * innerH;
  const valid = points
    .map((point, index) => ({ ...point, index }))
    .filter(
      (point): point is TrendPoint & { average: number; index: number } => point.average !== null,
    );

  return (
    <svg
      className="trend-svg"
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label="Durchschnittsverlauf je Halbjahr"
    >
      <defs>
        <linearGradient id="trend-area" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--chart-line)" stopOpacity="0.28" />
          <stop offset="100%" stopColor="var(--chart-line)" stopOpacity="0" />
        </linearGradient>
      </defs>

      {[0, 5, 10, 15].map((tick) => (
        <g key={tick}>
          <line
            x1={pad.left}
            x2={width - pad.right}
            y1={yFor(tick)}
            y2={yFor(tick)}
            className="trend-grid"
          />
          <text x={pad.left - 8} y={yFor(tick) + 4} textAnchor="end" className="trend-axis">
            {tick}
          </text>
        </g>
      ))}

      {points.map((point, index) => (
        <text
          key={point.halfYear}
          x={xFor(index)}
          y={height - 9}
          textAnchor="middle"
          className={`trend-x-label ${point.halfYear === activeHalfYear ? 'is-active' : ''}`}
        >
          {point.halfYear}
        </text>
      ))}

      {valid.length === 0 && (
        <text x={width / 2} y={height / 2} textAnchor="middle" className="trend-empty">
          Noch keine Daten
        </text>
      )}

      {valid.length >= 2 && (
        <>
          <path
            className="trend-area"
            d={`M ${xFor(valid[0].index)} ${yFor(0)} ${valid
              .map((point) => `L ${xFor(point.index)} ${yFor(point.average)}`)
              .join(' ')} L ${xFor(valid[valid.length - 1].index)} ${yFor(0)} Z`}
            fill="url(#trend-area)"
          />
          <polyline
            pathLength={100}
            points={valid
              .map((point) => `${xFor(point.index)},${yFor(point.average)}`)
              .join(' ')}
            className="trend-line"
          />
        </>
      )}

      {valid.map((point) => {
        const isActive = point.halfYear === activeHalfYear;
        const x = xFor(point.index);
        const y = yFor(point.average);
        return (
          <g key={point.halfYear}>
            {isActive && <circle cx={x} cy={y} r={9} className="trend-dot-halo" />}
            <circle
              cx={x}
              cy={y}
              r={isActive ? 5 : 4}
              className={isActive ? 'trend-dot is-active' : 'trend-dot'}
            />
            <text x={x} y={y - 12} textAnchor="middle" className="trend-value">
              {formatPoints(point.average, decimals)}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
