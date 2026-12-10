'use client';

import { CORRIDOR_Y, PRODUCTS, ZONES, ZONE_LAYOUT, ZONE_TEMPS } from '@/lib/data';
import { initials, locationXY, routeMetres, routePoints } from '@/lib/logic';
import { usePickerPositions, useNow } from '@/lib/hooks';
import { useStore } from '@/lib/store';
import type { ZoneCode, SiteCode } from '@/lib/types';

export interface Stop {
  code: string; // product code
  state: 'todo' | 'current' | 'done' | 'issue';
}

const STATE_FILL: Record<Stop['state'], string> = {
  todo: 'var(--info)',
  current: 'var(--accent-2)',
  done: 'var(--good)',
  issue: 'var(--warn)',
};

const AISLES: Record<ZoneCode, number> = { FZ: 4, CH: 4, DA: 4, DG: 7, BK: 4, GN: 4 };
const COLD: ZoneCode[] = ['FZ', 'CH', 'DA'];
const RUN_COLORS = ['var(--accent)', 'var(--accent-2)', 'var(--accent-3)', 'var(--info)'];

/** Floor plan: zones with racks and bays, the main aisle, staging lanes, docks and the pick route in sequence. */
export default function WarehouseMap({ stops, compact, team = true, site }: { stops: Stop[]; compact?: boolean; team?: boolean; site?: SiteCode }) {
  const deviceSite = useStore((s) => s.site);
  const me = useStore((s) => s.user);
  const now = useNow(30000) ?? 0;
  // Teammates from their last bay check-in or scan at this warehouse (no GPS indoors).
  const positions = usePickerPositions(site ?? deviceSite);
  const teammates = Object.entries(positions).filter(([n, p]) => n !== me && (!p.site || p.site === (site ?? deviceSite)) && now - p.at < 2 * 3600e3);
  const all = useStore((s) => s.locations);
  // Every site shares the floor template; draw the pick faces of the site being picked.
  const locations = all.filter((l) => l.site === (site ?? deviceSite));
  const locs = stops.map((s) => PRODUCTS[s.code].location);
  const pts = routePoints(locs);
  const zones = Object.keys(ZONE_LAYOUT) as ZoneCode[];
  const onRoute = new Set(locs);
  return (
    <figure className="map-wrap" style={{ margin: 0 }}>
      <svg viewBox="0 0 1000 640" role="img" aria-label={`Warehouse map with ${stops.length} pick stops, about ${routeMetres(locs)} metres walking`}>
        <defs>
          <pattern id="hatch" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <line x1="0" y1="0" x2="0" y2="10" style={{ stroke: 'var(--line)', strokeWidth: 3 }} />
          </pattern>
        </defs>
        <rect x="0" y="0" width="1000" height="640" style={{ fill: 'var(--surface)' }} />

        {/* Zones, racks and bays */}
        {zones.map((z) => {
          const r = ZONE_LAYOUT[z];
          const color = `var(${ZONES[z].color})`;
          const n = AISLES[z];
          const pitch = r.w / n;
          const rackW = Math.min(30, pitch * 0.42);
          const top = r.y + 46;
          const bottom = r.y + r.h - 14;
          const bays = 6;
          const bayH = (bottom - top) / bays;
          return (
            <g key={z} className="map-zone">
              <rect x={r.x} y={r.y} width={r.w} height={r.h} rx="14" style={{ fill: `color-mix(in srgb, ${color} 9%, var(--surface))`, stroke: color }} />
              <text x={r.x + 14} y={r.y + 26} style={{ fill: color }}>{ZONES[z].name}</text>
              {!compact && (
                <text x={r.x + r.w - 14} y={r.y + 26} textAnchor="end" style={{ fill: 'var(--muted)', fontSize: 13, fontFamily: 'var(--f-body)', fontWeight: 600 }}>
                  {ZONE_TEMPS[z]} · {n} aisles
                </text>
              )}
              {Array.from({ length: n }, (_, i) => {
                const cx = r.x + (i + 0.5) * pitch;
                return (
                  <g key={i}>
                    <text x={cx} y={r.y + 41} textAnchor="middle" style={{ fill: 'var(--muted)', fontSize: 10, fontFamily: 'var(--f-mono)' }}>
                      {String(z === 'DG' ? i + 1 : i + 1).padStart(2, '0')}
                    </text>
                    {Array.from({ length: bays }, (_, j) => (
                      <rect
                        key={j}
                        x={cx - rackW / 2}
                        y={top + j * bayH + 1}
                        width={rackW}
                        height={bayH - 2}
                        rx="3"
                        style={{ fill: `color-mix(in srgb, ${color} 16%, var(--surface-2))`, stroke: `color-mix(in srgb, ${color} 30%, transparent)`, strokeWidth: 1 }}
                      />
                    ))}
                  </g>
                );
              })}
              {/* Cold-room doors onto the main aisle */}
              {COLD.includes(z) && (
                <g>
                  <rect x={r.x + r.w / 2 - 34} y={r.y + r.h - 4} width="68" height="8" rx="3" style={{ fill: color }} />
                </g>
              )}
            </g>
          );
        })}

        {/* Every active pick face, with the ones on this route ringed */}
        {locations.filter((l) => l.active).map((l) => {
          const p = locationXY(l.code);
          return <circle key={l.code} cx={p.x} cy={p.y} r={onRoute.has(l.code) ? 0 : 4} style={{ fill: `var(${ZONES[l.zone].color})`, opacity: 0.55 }} />;
        })}

        {/* Main aisle */}
        <rect x="20" y={CORRIDOR_Y - 13} width="960" height="26" rx="8" style={{ fill: 'var(--surface-2)' }} />
        {Array.from({ length: 23 }, (_, i) => (
          <rect key={i} x={40 + i * 41} y={CORRIDOR_Y - 1.5} width="20" height="3" rx="1.5" style={{ fill: 'var(--line)' }} />
        ))}
        <text x="972" y={CORRIDOR_Y + 4} textAnchor="end" style={{ fill: 'var(--muted)', fontSize: 11, letterSpacing: 3, fontWeight: 700 }}>MAIN AISLE →</text>

        {/* Staging lanes per run, then docks */}
        <text x="24" y="540" style={{ fill: 'var(--muted)', fontSize: 11, letterSpacing: 2, fontWeight: 700 }}>STAGING</text>
        {[0, 1, 2, 3].map((i) => (
          <g key={i}>
            <rect x={140 + i * 190} y="528" width="150" height="22" rx="6" style={{ fill: `color-mix(in srgb, ${RUN_COLORS[i]} 14%, transparent)`, stroke: RUN_COLORS[i], strokeDasharray: '4 4' }} />
            <text x={215 + i * 190} y="543" textAnchor="middle" style={{ fill: RUN_COLORS[i], fontSize: 11, fontWeight: 700 }}>Lane {i + 1} · check</text>
            <rect x={140 + i * 190} y="560" width="150" height="56" rx="10" style={{ fill: 'var(--surface-2)', stroke: 'var(--line)' }} />
            <rect x={150 + i * 190} y="606" width="130" height="10" rx="3" style={{ fill: 'url(#hatch)' }} />
            <text x={215 + i * 190} y="588" textAnchor="middle" style={{ fill: 'var(--fg)', fontSize: 15, fontWeight: 700 }}>Dock {i + 1}</text>
            <text x={215 + i * 190} y="602" textAnchor="middle" style={{ fill: 'var(--muted)', fontSize: 11 }}>Run {i + 1}</text>
          </g>
        ))}
        <rect x="20" y="560" width="100" height="56" rx="10" style={{ fill: 'url(#hatch)', stroke: 'var(--line)' }} />
        <text x="70" y="592" textAnchor="middle" style={{ fill: 'var(--muted)', fontSize: 12, fontWeight: 700 }}>Office</text>
        <rect x="880" y="560" width="100" height="56" rx="10" style={{ fill: 'url(#hatch)', stroke: 'var(--line)' }} />
        <text x="930" y="587" textAnchor="middle" style={{ fill: 'var(--muted)', fontSize: 12, fontWeight: 700 }}>Charging</text>
        <text x="930" y="602" textAnchor="middle" style={{ fill: 'var(--muted)', fontSize: 10 }}>iPads &amp; jacks</text>
        {!compact && (
          <g>
            <rect x="880" y="526" width="50" height="4" style={{ fill: 'var(--muted)' }} />
            <text x="935" y="532" style={{ fill: 'var(--muted)', fontSize: 10 }}>5 m</text>
          </g>
        )}

        {/* Teammates */}
        {team &&
          teammates.map(([name, pos]) => {
            const p = locationXY(pos.bay);
            const mins = Math.max(0, Math.round((now - pos.at) / 60000));
            return (
              <g key={name}>
                <title>{`${name} · ${pos.bay} · ${mins} min ago`}</title>
                <circle cx={p.x + 22} cy={p.y} r="13" style={{ fill: 'var(--surface)', stroke: 'var(--muted)', strokeWidth: 2, opacity: mins > 30 ? 0.45 : 1 }} />
                <text x={p.x + 22} y={p.y + 4} textAnchor="middle" style={{ fill: 'var(--muted)', fontSize: 10, fontWeight: 700 }}>{initials(name)}</text>
              </g>
            );
          })}

        {/* Route and stops */}
        {stops.length > 0 && <polyline className="map-route" points={pts.map((p) => `${p.x},${p.y}`).join(' ')} />}
        {stops.map((s, i) => {
          const p = locationXY(PRODUCTS[s.code].location);
          return (
            <g key={s.code + i} className={`map-pin ${s.state}`}>
              {s.state === 'current' && <circle className="halo" cx={p.x} cy={p.y} r="17" style={{ fill: STATE_FILL.current }} />}
              <circle cx={p.x} cy={p.y} r="17" style={{ fill: STATE_FILL[s.state] }} />
              <text x={p.x} y={p.y}>{s.state === 'done' ? '✓' : i + 1}</text>
            </g>
          );
        })}
      </svg>
      <figcaption className="map-legend">
        <span><span className="dot" style={{ background: 'var(--accent-2)' }} /> Current</span>
        <span><span className="dot info" /> To pick</span>
        <span><span className="dot good" /> Picked</span>
        <span><span className="dot warn" /> Issue</span>
        {team && <span><span className="dot" style={{ background: 'transparent', border: '2px solid var(--muted)' }} /> Teammate (last bay scan)</span>}
        <span><span style={{ display: 'inline-block', width: 16, height: 5, borderRadius: 2, background: 'var(--z-fz)', verticalAlign: 2 }} /> Cold-room door</span>
        <span style={{ marginLeft: 'auto' }}>Route ≈ <strong>{routeMetres(locs)} m</strong> · {stops.length} stops</span>
      </figcaption>
    </figure>
  );
}
