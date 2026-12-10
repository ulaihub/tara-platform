'use client';

import { useState } from 'react';
import { money } from '@/lib/format';
import { monthLabel, monthShort, REVENUE_SERIES } from '@/lib/growth';
import { ticks } from '@/lib/metrics';
import type { Growth } from '@/lib/schemas';

type Month = Growth['months'][number];

const WIDTH = 760;
const HEIGHT = 240;
const LEFT = 64;
const BOTTOM = 26;
const TOP = 12;
const TIP_WIDTH = 250;
const TIP_HEIGHT = 34 + (REVENUE_SERIES.length + 2) * 18;

/** « 120 000 » → « 120 k » sur l'axe. */
const axis = (value: number) =>
  value >= 1000 ? `${String(Math.round(value / 100) / 10).replace('.', ',')} k` : String(value);

/**
 * Gains de Tara par mois, empilés par origine (même style que les livraisons par jour : barres
 * à bout arrondi sur la ligne de base, grille discrète, détail au survol). Le trait marque les
 * coûts du mois. Tout en SVG : la politique de sécurité refuse les styles écrits dans la page.
 */
export function RevenueChart({ months }: { months: Month[] }) {
  const [active, setActive] = useState<number | null>(null);
  const max = Math.max(0, ...months.map((m) => Math.max(m.revenue.total, m.costs.total)));
  const scale = ticks(max);
  const top = scale.at(-1) || 1;
  const plotWidth = WIDTH - LEFT;
  const plotHeight = HEIGHT - TOP - BOTTOM;
  const slot = plotWidth / Math.max(1, months.length);
  const bar = Math.max(8, Math.min(44, slot - 16));
  const y = (value: number) => TOP + plotHeight - (value / top) * plotHeight;
  const hovered = active === null ? null : months[active];

  return (
    <svg
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      className="h-auto w-full"
      role="img"
      aria-label="Gains de Tara par mois et par origine"
      onMouseLeave={() => setActive(null)}
    >
      {scale.map((value) => (
        <g key={value}>
          <line
            x1={LEFT}
            x2={WIDTH}
            y1={y(value)}
            y2={y(value)}
            className={value === 0 ? 'stroke-line' : 'stroke-line/60'}
            strokeWidth={1}
          />
          <text
            x={LEFT - 8}
            y={y(value) + 4}
            textAnchor="end"
            className="fill-faint text-[11px] tabular-nums"
          >
            {axis(value)}
          </text>
        </g>
      ))}
      {months.map((month, index) => {
        const x = LEFT + index * slot + (slot - bar) / 2;
        let base = 0;
        const parts = REVENUE_SERIES.map((series) => {
          const value = Math.max(0, month.revenue[series.key]);
          const part = { series, from: base, to: base + value };
          base += value;
          return part;
        }).filter((part) => part.to > part.from);
        const last = parts.at(-1);
        return (
          <g key={month.month} className={active === null || active === index ? '' : 'opacity-60'}>
            {parts.map((part) => {
              const top = y(part.to);
              const height = y(part.from) - top;
              const radius = part === last ? Math.min(4, bar / 2, height) : 0;
              return (
                <path
                  key={part.series.key}
                  d={`M${x},${y(part.from)} V${top + radius} Q${x},${top} ${x + radius},${top} H${x + bar - radius} Q${x + bar},${top} ${x + bar},${top + radius} V${y(part.from)} Z`}
                  className={part.series.fill}
                />
              );
            })}
            {month.costs.total > 0 ? (
              <line
                x1={x - 4}
                x2={x + bar + 4}
                y1={y(month.costs.total)}
                y2={y(month.costs.total)}
                className="stroke-danger"
                strokeWidth={2}
                strokeLinecap="round"
              />
            ) : null}
            <text
              x={x + bar / 2}
              y={HEIGHT - 8}
              textAnchor="middle"
              className="fill-faint text-[11px]"
            >
              {monthShort(month.month)}
            </text>
            <rect
              x={LEFT + index * slot}
              y={TOP}
              width={slot}
              height={plotHeight}
              className="fill-transparent"
              onMouseEnter={() => setActive(index)}
              onFocus={() => setActive(index)}
              tabIndex={0}
              aria-label={`${monthLabel(month.month)} : gains ${money(month.revenue.total)}, coûts ${money(month.costs.total)}, net ${money(month.net)}`}
            />
          </g>
        );
      })}
      {hovered && active !== null ? (
        <Tooltip
          month={hovered}
          x={Math.min(
            WIDTH - TIP_WIDTH,
            Math.max(LEFT, LEFT + active * slot + slot / 2 - TIP_WIDTH / 2),
          )}
          y={TOP}
        />
      ) : null}
    </svg>
  );
}

function Tooltip({ month, x, y }: { month: Month; x: number; y: number }) {
  const rows: [string, number, string][] = [
    ...REVENUE_SERIES.map(
      (series) =>
        [series.label, month.revenue[series.key], series.fill] as [string, number, string],
    ),
    ['Coûts', -month.costs.total, 'fill-danger'],
    ['Reste net', month.net, ''],
  ];
  return (
    <g pointerEvents="none">
      <rect
        x={x}
        y={y}
        width={TIP_WIDTH}
        height={TIP_HEIGHT}
        rx={10}
        className="fill-panel stroke-line"
      />
      <text x={x + 12} y={y + 20} className="fill-text text-[12px] font-bold">
        {monthLabel(month.month)}
      </text>
      {rows.map(([name, value, fill], index) => (
        <g key={name}>
          {fill ? <circle cx={x + 16} cy={y + 38 + index * 18} r={4} className={fill} /> : null}
          <text
            x={x + 26}
            y={y + 42 + index * 18}
            className={fill ? 'fill-muted text-[12px]' : 'fill-text text-[12px] font-bold'}
          >
            {name}
          </text>
          <text
            x={x + TIP_WIDTH - 12}
            y={y + 42 + index * 18}
            textAnchor="end"
            className="fill-text text-[12px] font-bold tabular-nums"
          >
            {money(value)}
          </text>
        </g>
      ))}
    </g>
  );
}
