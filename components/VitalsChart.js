'use client';

import { useState } from 'react';

/**
 * Lightweight, bespoke SVG biometric trend chart for Blood Pressure (Systolic/Diastolic)
 * and Blood Glucose across longitudinal vitals logs.
 */
export default function VitalsChart({ vitals = [] }) {
  const [metric, setMetric] = useState('bp'); // 'bp' | 'sugar'
  const [hoveredIdx, setHoveredIdx] = useState(null);

  const series = vitals.slice(-8);
  if (series.length === 0) {
    return (
      <div
        style={{
          padding: '2rem',
          textAlign: 'center',
          color: 'var(--ink-muted)',
          border: '1px dashed var(--border-strong)',
          borderRadius: '14px',
        }}
      >
        Log at least one reading to visualize biometric trends.
      </div>
    );
  }

  const width = 560;
  const height = 190;
  const padX = 36;
  const padY = 24;
  const plotW = width - padX * 2;
  const plotH = height - padY * 2;

  const getX = (idx) => {
    if (series.length === 1) return padX + plotW / 2;
    return padX + (idx / (series.length - 1)) * plotW;
  };

  // Scale ranges cleanly
  const minVal = metric === 'bp' ? 60 : 70;
  const maxVal = metric === 'bp' ? 160 : 180;
  const getY = (val) => {
    const clamped = Math.max(minVal, Math.min(maxVal, val));
    return padY + plotH - ((clamped - minVal) / (maxVal - minVal)) * plotH;
  };

  const buildPath = (points) =>
    points
      .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
      .join(' ');

  const systolicPts = series.map((v, i) => ({
    x: getX(i),
    y: getY(v.systolic || 120),
    val: v.systolic || 120,
  }));
  const diastolicPts = series.map((v, i) => ({
    x: getX(i),
    y: getY(v.diastolic || 80),
    val: v.diastolic || 80,
  }));
  const sugarPts = series.map((v, i) => ({
    x: getX(i),
    y: getY(v.sugarValue || 105),
    val: v.sugarValue || 105,
  }));

  const activePoint = hoveredIdx !== null ? series[hoveredIdx] : series[series.length - 1];

  return (
    <div>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '0.75rem',
          flexWrap: 'wrap',
          marginBottom: '0.9rem',
        }}
      >
        <div className="pill-switch" role="tablist" aria-label="Biometric metric selector">
          <button
            type="button"
            role="tab"
            aria-selected={metric === 'bp'}
            data-active={metric === 'bp'}
            onClick={() => setMetric('bp')}
          >
            Blood Pressure (mmHg)
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={metric === 'sugar'}
            data-active={metric === 'sugar'}
            onClick={() => setMetric('sugar')}
          >
            Blood Glucose (mg/dL)
          </button>
        </div>

        {activePoint && (
          <div
            className="font-mono-num"
            style={{
              fontSize: '0.8rem',
              color: 'var(--ink-secondary)',
              background: 'var(--bg-subtle)',
              padding: '0.35rem 0.75rem',
              borderRadius: '999px',
            }}
          >
            {activePoint.date}:{' '}
            <strong style={{ color: 'var(--ink-primary)' }}>
              {metric === 'bp' ? activePoint.blood_pressure : activePoint.blood_sugar}
            </strong>
          </div>
        )}
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        style={{ width: '100%', height: 'auto', display: 'block', overflow: 'visible' }}
        role="img"
        aria-label={
          metric === 'bp'
            ? 'Blood pressure trend chart'
            : 'Blood glucose trend chart'
        }
      >
        {/* Reference horizontal grid lines */}
        {(metric === 'bp' ? [80, 120, 140] : [90, 120, 150]).map((refVal) => {
          const y = getY(refVal);
          return (
            <g key={refVal}>
              <line
                x1={padX}
                x2={width - padX}
                y1={y}
                y2={y}
                stroke="var(--border-hairline)"
                strokeDasharray="4 4"
              />
              <text
                x={padX - 8}
                y={y + 3}
                textAnchor="end"
                fontSize="10"
                fill="var(--ink-muted)"
                className="font-mono-num"
              >
                {refVal}
              </text>
            </g>
          );
        })}

        {metric === 'bp' ? (
          <>
            <path
              d={buildPath(systolicPts)}
              fill="none"
              stroke="var(--accent-primary)"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d={buildPath(diastolicPts)}
              fill="none"
              stroke="var(--accent-warm)"
              strokeWidth="2"
              strokeDasharray="5 4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            {systolicPts.map((pt, idx) => (
              <g
                key={idx}
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
                style={{ cursor: 'pointer' }}
              >
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r={hoveredIdx === idx ? 5.5 : 4}
                  fill="var(--bg-subtle)"
                  stroke="var(--accent-primary)"
                  strokeWidth="2.2"
                />
                <circle
                  cx={diastolicPts[idx].x}
                  cy={diastolicPts[idx].y}
                  r={hoveredIdx === idx ? 5 : 3.5}
                  fill="var(--bg-subtle)"
                  stroke="var(--accent-warm)"
                  strokeWidth="2"
                />
                <text
                  x={pt.x}
                  y={height - 4}
                  textAnchor="middle"
                  fontSize="10"
                  fill="var(--ink-muted)"
                  className="font-mono-num"
                >
                  {series[idx].date}
                </text>
              </g>
            ))}
          </>
        ) : (
          <>
            <path
              d={buildPath(sugarPts)}
              fill="none"
              stroke="var(--accent-ok)"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            {sugarPts.map((pt, idx) => (
              <g
                key={idx}
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
                style={{ cursor: 'pointer' }}
              >
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r={hoveredIdx === idx ? 5.5 : 4}
                  fill="var(--bg-subtle)"
                  stroke="var(--accent-ok)"
                  strokeWidth="2.2"
                />
                <text
                  x={pt.x}
                  y={height - 4}
                  textAnchor="middle"
                  fontSize="10"
                  fill="var(--ink-muted)"
                  className="font-mono-num"
                >
                  {series[idx].date}
                </text>
              </g>
            ))}
          </>
        )}
      </svg>

      {metric === 'bp' && (
        <div
          style={{
            display: 'flex',
            gap: '1.25rem',
            marginTop: '0.5rem',
            fontSize: '0.78rem',
            color: 'var(--ink-secondary)',
          }}
        >
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
            <span
              style={{
                width: '14px',
                height: '2.5px',
                background: 'var(--accent-primary)',
                borderRadius: '2px',
              }}
            />
            Systolic
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
            <span
              style={{
                width: '14px',
                height: '2.5px',
                background: 'var(--accent-warm)',
                borderRadius: '2px',
              }}
            />
            Diastolic
          </span>
        </div>
      )}
    </div>
  );
}
