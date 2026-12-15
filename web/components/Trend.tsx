import { useState } from 'react';
import { dateLabel, day } from '../metrics.ts';

interface Props {
  current: number[];
  previous: number[];
  start: number;
}
function line(values: number[], max: number) {
  const step = 600 / (values.length - 1);
  return values
    .map((v, i) => {
      const y = 174 - (168 * v) / max;
      if (i === 0) return 'M0,' + y;
      const x = step * i;
      const prev = 174 - (168 * values[i - 1]) / max;
      return ['C', x - step * 0.55, prev, x - step * 0.45, y, x, y].join(' ');
    })
    .join(' ');
}

export default function Trend({ current, previous, start }: Props) {
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(6, Math.ceil(Math.max(...current, ...previous) / 3) * 3);
  const last = current.length - 1;
  const tick = last > 15 ? 5 : last > 6 ? 2 : 1;
  const selected = hover === null ? null : Math.min(hover, last);
  const label = (i: number) => dateLabel(start + i * day);
  const path = line(current, max);
  return (
    <section className="card trend">
      <div className="panel-title">
        <h2>Incident volume</h2>
        <div className="legend">
          <span>This period</span>
          <span>Previous</span>
        </div>
      </div>
      <div className="plot" onMouseLeave={() => setHover(null)}>
        {[0, 1, 2, 3].map((n) => (
          <div className="gridline" key={n} style={{ bottom: ((6 + 56 * n) / 180) * 100 + '%' }}>
            <span>{(n * max) / 3}</span>
          </div>
        ))}
        <svg viewBox="0 0 600 180" preserveAspectRatio="none" aria-hidden="true">
          <defs>
            <linearGradient id="area" x1="0" y1="0" x2="0" y2="1">
              <stop stopColor="#8765fe" stopOpacity=".28" />
              <stop offset="1" stopColor="#8765fe" stopOpacity=".02" />
            </linearGradient>
          </defs>
          <path d={path + ' L600,174 L0,174 Z'} fill="url(#area)" />
          <path
            d={line(previous, max)}
            fill="none"
            stroke="#b4bcd1"
            strokeWidth="2"
            strokeDasharray="5 5"
            vectorEffect="non-scaling-stroke"
          />
          <path
            d={path}
            fill="none"
            stroke="#7453ee"
            strokeWidth="2.8"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
        {current.map((v, i) => (
          <button
            key={i}
            onMouseEnter={() => setHover(i)}
            onFocus={() => setHover(i)}
            onBlur={() => setHover(null)}
            onClick={() => setHover(i)}
            style={{ left: (100 * i) / last + '%', width: 100 / last + '%' }}
            aria-label={label(i) + ': ' + v + ' incidents. Previous period: ' + previous[i]}
          >
            {(i === last || (i % tick === 0 && last - i >= tick * 0.8)) && (
              <span className="tick">{label(i)}</span>
            )}
            {(i === last || i === selected) && (
              <i className="point" style={{ bottom: ((6 + (168 * v) / max) / 180) * 100 + '%' }} />
            )}
          </button>
        ))}
        {selected !== null && (
          <div
            className="tip"
            style={{ left: Math.max(14, Math.min(86, (selected / last) * 100)) + '%' }}
          >
            <b>{label(selected)} · UTC</b>
            <span>Opened {current[selected]}</span>
            <span>Previous {previous[selected]}</span>
          </div>
        )}
      </div>
    </section>
  );
}
