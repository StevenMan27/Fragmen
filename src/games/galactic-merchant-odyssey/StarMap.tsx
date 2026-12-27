// Peta bintang SVG Kapal Dagang: 20 sistem, rute dari posisi kini, kapal, legenda.
import { useMemo } from 'react';
import { Rocket, Skull } from 'lucide-react';
import { seededRandom } from '../../engine/random';
import { dangerLabel, profileText, systemById } from './economy';
import { SYSTEMS } from './types';
import type { State, TravelQuote } from './types';

interface StarMapProps {
  state: State;
  selectedId: string;
  quote: TravelQuote;
  paused: boolean;
  onSelect: (id: string) => void;
}

interface Star {
  x: number;
  y: number;
  r: number;
  o: number;
}

const STARS: readonly Star[] = (() => {
  const rng = seededRandom(20261227);
  const list: Star[] = [];
  for (let i = 0; i < 72; i += 1) {
    list.push({ x: rng() * 100, y: rng() * 100, r: 0.18 + rng() * 0.4, o: 0.25 + rng() * 0.55 });
  }
  return list;
})();

function Node({
  id, name, x, y, danger, current, selected, onSelect,
}: {
  id: string; name: string; x: number; y: number; danger: number;
  current: boolean; selected: boolean; onSelect: (id: string) => void;
}) {
  return (
    <g className="dagang-node">
      <circle className="dagang-node-hit" cx={x} cy={y} r={5.2} onClick={() => onSelect(id)} />
      {selected ? <circle className="dagang-node-sel" cx={x} cy={y} r={3.4} /> : null}
      <circle className={current ? 'dagang-node-dot dagang-node-now' : 'dagang-node-dot'} cx={x} cy={y} r={1.5} onClick={() => onSelect(id)} />
      <text
        className={selected ? 'dagang-node-label dagang-node-label-sel' : 'dagang-node-label'}
        x={x}
        y={y + 7.4}
        textAnchor="middle"
        onClick={() => onSelect(id)}
      >
        {name}
      </text>
      {danger >= 2 ? (
        <g onClick={() => onSelect(id)}>
          <Skull x={x - 10.4} y={y + 7.1} width={4.6} height={4.6} color="#fecaca" aria-hidden="true" />
          <text className="dagang-danger-mark" x={x} y={y + 11.4} textAnchor="middle">Perompak</text>
        </g>
      ) : null}
    </g>
  );
}

export function StarMap({ state, selectedId, quote, paused, onSelect }: StarMapProps) {
  const here = systemById(state.system);
  const selected = systemById(selectedId);
  const stars = useMemo(() => STARS, []);
  const mapLabel = `Peta bintang ${SYSTEMS.length} sistem. Kapal di ${here.name}. Terpilih ${selected.name}, jarak ${Math.round(quote.distance)} parsek, bahan bakar ${quote.fuel} unit, risiko perompak ${Math.round(quote.risk * 100)} persen.`;

  return (
    <section className="dagang-map-card" aria-label="Peta bintang">
      <div className="dagang-map-bar">
        <h3 className="dagang-map-title">Peta Bintang</h3>
        <span className="dagang-map-note">Klik sistem untuk memilih rute</span>
      </div>
      <div className="dagang-map-wrap" data-paused={paused ? 'true' : 'false'}>
        <svg
          className="dagang-map-svg"
          viewBox="-5 -6 110 112"
          role="img"
          aria-label={mapLabel}
          preserveAspectRatio="xMidYMid meet"
        >
          <rect className="dagang-space" x={-5} y={-6} width={110} height={112} rx={0} />
          {stars.map((star, index) => (
            <circle key={index} className="dagang-star" cx={star.x} cy={star.y} r={star.r} opacity={star.o} />
          ))}
          {SYSTEMS.map((sys) => {
            if (sys.id === here.id) return null;
            return <line key={sys.id} className="dagang-route" x1={here.x} y1={here.y} x2={sys.x} y2={sys.y} />;
          })}
          {SYSTEMS.map((sys) => {
            if (sys.id === here.id) return null;
            const off = selectedId === sys.id && !quote.ok;
            return (
              <line
                key={`s-${sys.id}`}
                className={selectedId === sys.id ? (off ? 'dagang-route-sel dagang-route-off' : 'dagang-route-sel') : 'dagang-route-soft'}
                x1={here.x}
                y1={here.y}
                x2={sys.x}
                y2={sys.y}
              />
            );
          })}
          {selectedId !== here.id ? (
            <line
              className={quote.ok ? 'dagang-route-arrow' : 'dagang-route-arrow dagang-route-off'}
              x1={here.x}
              y1={here.y}
              x2={selected.x}
              y2={selected.y}
              markerEnd="url(#dagang-arrow)"
            />
          ) : null}
          <defs>
            <marker id="dagang-arrow" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
              <path d="M 0 0 L 10 5 L 0 10 z" fill="#a5b4fc" />
            </marker>
          </defs>
          {SYSTEMS.map((sys) => (
            <Node
              key={sys.id}
              id={sys.id}
              name={sys.name}
              x={sys.x}
              y={sys.y}
              danger={sys.danger}
              current={sys.id === here.id}
              selected={sys.id === selectedId}
              onSelect={onSelect}
            />
          ))}
          <g className="dagang-ship" transform={`translate(${here.x} ${here.y})`}>
            <circle className="dagang-ship-ring" r={5.4} />
            <Rocket x={-3.3} y={-10.6} width={6.6} height={6.6} color="#fde68a" aria-hidden="true" />
          </g>
        </svg>
      </div>
      <ul className="dagang-legend" aria-label="Legenda peta">
        <li className="dagang-legend-item">
          <span className="dagang-legend-swatch dagang-swatch-ship" aria-hidden="true" />
          Kapal kamu di {here.name}
        </li>
        <li className="dagang-legend-item">
          <span className="dagang-legend-swatch dagang-swatch-sel" aria-hidden="true" />
          Sistem terpilih
        </li>
        <li className="dagang-legend-item">
          <span className="dagang-legend-swatch dagang-swatch-route" aria-hidden="true" />
          Rute dari posisi kini
        </li>
        <li className="dagang-legend-item">
          <Skull size={14} aria-hidden="true" />
          Rawan dan bahaya: perompak
        </li>
      </ul>
      <div className="dagang-info">
        <div className="dagang-info-head">
          <h4 className="dagang-info-name">{here.name}</h4>
          <span className="dagang-info-tag">{profileText(here)}</span>
          <span className={here.danger >= 2 ? 'dagang-info-tag dagang-info-danger' : 'dagang-info-tag'}>
            {here.danger >= 2 ? <Skull size={13} aria-hidden="true" /> : null}
            {dangerLabel(here.danger)}
          </span>
        </div>
        <p className="dagang-info-blurb">{here.blurb}</p>
        <div className="dagang-meter" aria-hidden="true">
          <span className="dagang-meter-label">Teknologi</span>
          <span className="dagang-meter-track"><span className="dagang-meter-fill" style={{ width: `${here.tech * 12.5}%` }} /></span>
          <span className="dagang-meter-num num">{here.tech}/8</span>
        </div>
        <div className="dagang-meter" aria-hidden="true">
          <span className="dagang-meter-label">Industri</span>
          <span className="dagang-meter-track"><span className="dagang-meter-fill dagang-meter-industri" style={{ width: `${here.industry * 12.5}%` }} /></span>
          <span className="dagang-meter-num num">{here.industry}/8</span>
        </div>
      </div>
    </section>
  );
}
