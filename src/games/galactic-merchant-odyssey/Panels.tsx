// Panel kanan Kapal Dagang: HUD, pasar, rute, peningkatan, dan catatan.
import { ArrowRight, CalendarDays, Coins, Fuel, Package, RefreshCw, ScrollText, Skull, Sparkles, TrendingDown, TrendingUp } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { formatNumber, formatPercent } from '../../engine/format';
import {
  cargoUsed,
  dangerLabel,
  nextTankCost,
  nextTierCost,
  profileText,
  systemById,
  tankCapacity,
  tierCapacity,
  totalAssets,
} from './economy';
import { FUEL_PRICE, QTY_STEPS, TANK_CAPACITY, TIER_CAPACITY, WIN_CREDITS } from './types';
import type { PriceRow, State, TravelQuote } from './types';

interface HudProps {
  state: State;
}

export function Hud({ state }: HudProps) {
  const used = cargoUsed(state);
  const capacity = tierCapacity(state.ship.tier);
  const tank = tankCapacity(state.ship.tank);
  return (
    <section className="dagang-panel dagang-hud" aria-label="Status kapal">
      <div className="dagang-hud-item dagang-hud-credits">
        <span className="dagang-hud-label"><Coins size={14} aria-hidden="true" /> Kredit</span>
        <strong className="dagang-hud-value num">{formatNumber(state.credits)}</strong>
        <span className="dagang-hud-best num">Terbaik {formatNumber(state.best)} dari {formatNumber(WIN_CREDITS)}</span>
      </div>
      <div className="dagang-hud-item">
        <span className="dagang-hud-label"><CalendarDays size={14} aria-hidden="true" /> Hari</span>
        <strong className="dagang-hud-value num">{formatNumber(state.day)}</strong>
        <span className="dagang-hud-best num">Aset {formatNumber(totalAssets(state))}</span>
      </div>
      <div className="dagang-hud-item">
        <span className="dagang-hud-label"><Fuel size={14} aria-hidden="true" /> Bahan bakar</span>
        <strong className="dagang-hud-value num">{formatNumber(state.ship.fuel)}</strong>
        <span className="dagang-hud-bar" aria-hidden="true">
          <span className="dagang-hud-fill dagang-hud-fuel" style={{ width: `${Math.min(100, (state.ship.fuel / tank) * 100)}%` }} />
        </span>
        <span className="dagang-hud-best num">Tangki {formatNumber(tank)} unit</span>
      </div>
      <div className="dagang-hud-item">
        <span className="dagang-hud-label"><Package size={14} aria-hidden="true" /> Kargo</span>
        <strong className="dagang-hud-value num">{formatNumber(used)}/{formatNumber(capacity)}</strong>
        <span className="dagang-hud-bar" aria-hidden="true">
          <span className="dagang-hud-fill dagang-hud-cargo" style={{ width: `${Math.min(100, (used / capacity) * 100)}%` }} />
        </span>
        <span className="dagang-hud-best">Tingkat {state.ship.tier + 1} dari {TIER_CAPACITY.length}</span>
      </div>
    </section>
  );
}

interface MarketProps {
  rows: PriceRow[];
  focused: string;
  onFocus: (id: string) => void;
  onBuy: (id: string, qty: number) => void;
  onSell: (id: string, qty: number) => void;
}

export function Market({ rows, focused, onFocus, onBuy, onSell }: MarketProps) {
  return (
    <section className="dagang-panel dagang-market" aria-label="Pasar komoditas">
      <div className="dagang-panel-head">
        <h3 className="dagang-panel-title"><Sparkles size={16} aria-hidden="true" /> Pasar</h3>
        <span className="dagang-panel-note">Klik nama barang untuk fokus, lalu B beli, S jual</span>
      </div>
      <div className="dagang-row-head" aria-hidden="true">
        <span>Barang</span>
        <span>Beli</span>
        <span>Jual</span>
        <span>Aksi</span>
      </div>
      <ul className="dagang-table">
        {rows.map((row) => {
          const name = row.def.name.toLowerCase();
          const ratio = row.buy / row.def.base;
          const tag = ratio < 0.85 ? 'murah' : ratio > 1.15 ? 'mahal' : '';
          return (
            <li key={row.def.id} className={focused === row.def.id ? 'dagang-row dagang-row-focus' : 'dagang-row'}>
              <button
                type="button"
                className="dagang-row-name"
                onClick={() => onFocus(row.def.id)}
                aria-pressed={focused === row.def.id}
                aria-label={`${row.def.name}, ${row.owned > 0 ? `${formatNumber(row.owned)} di kargo` : 'tidak ada di kargo'}`}
              >
                <span className="dagang-row-label">{row.def.name}</span>
                <span className="dagang-row-owned num">
                  {tag ? (ratio < 1 ? <TrendingDown size={12} aria-hidden="true" /> : <TrendingUp size={12} aria-hidden="true" />) : null}
                  {row.owned > 0 ? `${formatNumber(row.owned)} di kargo` : tag || 'kosong'}
                </span>
              </button>
              <span className="dagang-row-price dagang-row-buy num">{formatNumber(row.buy)}</span>
              <span className="dagang-row-price dagang-row-sell num">{formatNumber(row.sell)}</span>
              <span className="dagang-row-actions">
                <span className="dagang-qty-group" role="group" aria-label={`Beli ${name}`}>
                  {QTY_STEPS.map((qty) => (
                    <button key={qty} type="button" className="dagang-qty dagang-qty-buy" onClick={() => onBuy(row.def.id, qty)} aria-label={`Beli ${qty} ${name}`}>
                      {`+${qty}`}
                    </button>
                  ))}
                </span>
                <span className="dagang-qty-group" role="group" aria-label={`Jual ${name}`}>
                  {QTY_STEPS.map((qty) => (
                    <button key={qty} type="button" className="dagang-qty dagang-qty-sell" onClick={() => onSell(row.def.id, qty)} disabled={row.owned < qty} aria-label={`Jual ${qty} ${name}`}>
                      {`-${qty}`}
                    </button>
                  ))}
                </span>
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

interface RouteProps {
  state: State;
  selectedId: string;
  quote: TravelQuote;
  onTravel: () => void;
  onRefuel: () => void;
}

export function RoutePanel({ state, selectedId, quote, onTravel, onRefuel }: RouteProps) {
  const dest = systemById(selectedId);
  const riskPct = formatPercent(quote.risk);
  const riskHigh = quote.risk >= 0.2;
  return (
    <section className="dagang-panel dagang-route" aria-label="Rute terpilih">
      <div className="dagang-panel-head">
        <h3 className="dagang-panel-title"><ArrowRight size={16} aria-hidden="true" /> Rute</h3>
        <span className="dagang-panel-note">Enter untuk berlayar</span>
      </div>
      <div className="dagang-route-dest">
        <span className="dagang-route-kicker">Tujuan</span>
        <strong className="dagang-route-name">{dest.name}</strong>
        <span className="dagang-route-meta">{profileText(dest)}. {dest.blurb}</span>
      </div>
      <dl className="dagang-route-grid">
        <div className="dagang-route-stat">
          <dt>Jarak</dt>
          <dd className="num">{formatNumber(Math.round(quote.distance))} parsek</dd>
        </div>
        <div className="dagang-route-stat">
          <dt>Bahan bakar</dt>
          <dd className="num">{formatNumber(quote.fuel)} unit</dd>
        </div>
        <div className="dagang-route-stat">
          <dt>Hari perjalanan</dt>
          <dd className="num">{formatNumber(quote.days)} hari</dd>
        </div>
        <div className={riskHigh ? 'dagang-route-stat dagang-route-risk' : 'dagang-route-stat'}>
          <dt>{riskHigh ? <Skull size={12} aria-hidden="true" /> : null} Risiko perompak</dt>
          <dd className="num">{riskPct}</dd>
        </div>
      </dl>
      <p className="dagang-route-note">
        <Skull size={13} aria-hidden="true" /> {dest.name}: {dangerLabel(dest.danger)}. Bawa kargo mahal, risiko naik.
      </p>
      {quote.ok ? null : (
        <p className="dagang-route-block" role="status">
          {quote.reason}
          {state.ship.fuel < quote.fuel ? (
            <Button variant="ghost" className="dagang-route-refuel" onClick={onRefuel}>
              <RefreshCw size={14} aria-hidden="true" /> Isi bahan bakar
            </Button>
          ) : null}
        </p>
      )}
      <Button variant="primary" className="dagang-travel" onClick={onTravel} disabled={!quote.ok} aria-keyshortcuts="Enter">
        <ArrowRight size={16} aria-hidden="true" />
        {quote.ok ? `Berlayar ke ${dest.name}` : 'Rute terkunci'}
      </Button>
    </section>
  );
}

interface UpgradeProps {
  state: State;
  onRefuel: (units: number | 'full') => void;
  onCargo: () => void;
  onTank: () => void;
}

export function Upgrades({ state, onRefuel, onCargo, onTank }: UpgradeProps) {
  const tierCost = nextTierCost(state);
  const tankCost = nextTankCost(state);
  const tank = tankCapacity(state.ship.tank);
  const missing = Math.max(0, tank - state.ship.fuel);
  return (
    <section className="dagang-panel dagang-upgrade" aria-label="Peningkatan kapal">
      <div className="dagang-panel-head">
        <h3 className="dagang-panel-title"><Package size={16} aria-hidden="true" /> Peningkatan</h3>
        <span className="dagang-panel-note">{formatNumber(FUEL_PRICE)} kredit per unit bahan bakar</span>
      </div>
      <div className="dagang-upgrade-row">
        <div className="dagang-upgrade-copy">
          <span className="dagang-upgrade-label">Kargo tingkat {state.ship.tier + 1}</span>
          <span className="dagang-upgrade-note">
            {tierCost === null
              ? `Kapasitas ${formatNumber(tierCapacity(state.ship.tier))} slot, sudah maksimal.`
              : `Kapasitas ${formatNumber(tierCapacity(state.ship.tier))} ke ${formatNumber(TIER_CAPACITY[state.ship.tier + 1] ?? 0)} slot.`}
          </span>
        </div>
        <Button variant="secondary" onClick={onCargo} disabled={tierCost === null} className="dagang-upgrade-btn">
          {tierCost === null ? 'Maksimal' : `Naikkan ${formatNumber(tierCost)}`}
        </Button>
      </div>
      <div className="dagang-upgrade-row">
        <div className="dagang-upgrade-copy">
          <span className="dagang-upgrade-label">Tangki bahan bakar</span>
          <span className="dagang-upgrade-note">
            {tankCost === null
              ? `Kapasitas ${formatNumber(tank)} unit, sudah maksimal.`
              : `Kapasitas ${formatNumber(tank)} ke ${formatNumber(TANK_CAPACITY[state.ship.tank + 1] ?? 0)} unit.`}
          </span>
        </div>
        <Button variant="secondary" onClick={onTank} disabled={tankCost === null} className="dagang-upgrade-btn">
          {tankCost === null ? 'Maksimal' : `Naikkan ${formatNumber(tankCost)}`}
        </Button>
      </div>
      <div className="dagang-upgrade-row">
        <div className="dagang-upgrade-copy">
          <span className="dagang-upgrade-label">Isi bahan bakar</span>
          <span className="dagang-upgrade-note num">
            {missing === 0 ? 'Tangki penuh.' : `Kurang ${formatNumber(missing)} unit, biaya penuh ${formatNumber(missing * FUEL_PRICE)} kredit.`}
          </span>
        </div>
        <span className="dagang-upgrade-actions">
          <Button variant="ghost" onClick={() => onRefuel(20)} disabled={missing === 0} className="dagang-upgrade-btn">
            20 unit
          </Button>
          <Button variant="secondary" onClick={() => onRefuel('full')} disabled={missing === 0} className="dagang-upgrade-btn">
            Penuh
          </Button>
        </span>
      </div>
    </section>
  );
}

export function LogPanel({ state }: { state: State }) {
  const toneClass: Record<string, string> = {
    trade: 'dagang-log-item dagang-log-trade',
    travel: 'dagang-log-item dagang-log-travel',
    danger: 'dagang-log-item dagang-log-danger',
    info: 'dagang-log-item dagang-log-info',
    blocked: 'dagang-log-item dagang-log-blocked',
  };
  return (
    <section className="dagang-panel dagang-log" aria-label="Catatan pelayaran">
      <div className="dagang-panel-head">
        <h3 className="dagang-panel-title"><ScrollText size={16} aria-hidden="true" /> Catatan</h3>
        <span className="dagang-panel-note">Hari {formatNumber(state.day)}</span>
      </div>
      <ol className="dagang-log-list">
        {state.events.map((event) => (
          <li key={event.id} className={toneClass[event.tone] ?? 'dagang-log-item'}>
            <span className="dagang-log-day num">H{event.day}</span>
            <span className="dagang-log-text">{event.text}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}
