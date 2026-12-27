// Panel Cetak Uang: angka utama, keadaan ekonomi, daftar aset, bantuan, dan konfirmasi reset.
import { CircleHelp, Coins, Factory, Globe, Landmark, RotateCcw, ScrollText, Store, Volume2, VolumeX, Wheat } from 'lucide-react';
import type { ComponentType } from 'react';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import { formatDecimal } from '../../engine/format';
import { MoneyChart } from './MoneyChart';
import {
  ASSETS,
  CFG,
  costOf,
  effectsOf,
  formatCompactId,
  formatInflation,
  formatRupiah,
  incomeRate,
  isHyperinflation,
  printRate,
  realValue,
} from './economy';
import type { AssetId, GameState } from './types';

type IconType = ComponentType<{ size?: number; 'aria-hidden'?: boolean | 'true' | 'false' }>;

const ICONS: Record<AssetId, IconType> = {
  koperasi: Landmark,
  lumbung: Wheat,
  pasar: Store,
  dewan: ScrollText,
  bank: Coins,
  emas: Landmark,
  pabrik: Factory,
  pelabuhan: Globe,
};

function powerLabel(power: number): string {
  return power >= 0.995 ? formatRupiah(power) : `Rp ${formatDecimal(power * 100, 1)} sen`;
}

interface ReadoutProps {
  state: GameState;
  printing: boolean;
}

export function Readout({ state, printing }: ReadoutProps) {
  const hyper = isHyperinflation(state);
  const effects = effectsOf(state.assets);
  const rate = (printing ? printRate(state.priceLevel) : 0) + incomeRate(effects.income, state.priceLevel);
  return (
    <div className="cetak-readout" role="group" aria-label="Uang dan keadaan ekonomi">
      <p className="cetak-kicker">Bank Sentral Fragmen</p>
      <p className="cetak-money num" data-hyper={hyper ? 'true' : 'false'}>
        <span className="cetak-money-currency">Rp</span>
        {formatCompactId(state.money)}
      </p>
      <p className="cetak-sub num" data-printing={printing ? 'true' : 'false'}>
        {printing ? 'Mesin mencetak ' : 'Masuk '}
        {formatRupiah(rate)} per detik
      </p>
      <dl className="cetak-stats">
        <div className="cetak-stat">
          <dt className="cetak-stat-label">Inflasi</dt>
          <dd className="cetak-stat-value num" data-hyper={hyper ? 'true' : 'false'} key={hyper ? `hyper-${Math.floor(state.inflation / 1000)}` : 'normal'}>
            {formatInflation(state.inflation)}
          </dd>
        </div>
        <div className="cetak-stat">
          <dt className="cetak-stat-label">Harga barang</dt>
          <dd className="cetak-stat-value num">{formatRupiah(state.priceLevel)}</dd>
        </div>
        <div className="cetak-stat">
          <dt className="cetak-stat-label">Daya beli</dt>
          <dd className="cetak-stat-value num">{powerLabel(realValue(state))}</dd>
        </div>
        <div className="cetak-stat">
          <dt className="cetak-stat-label">Kepercayaan</dt>
          <dd className="cetak-stat-value num">{formatCompactId(Math.round(state.trust))}</dd>
        </div>
        <div className="cetak-stat">
          <dt className="cetak-stat-label">Stabilitas</dt>
          <dd className="cetak-stat-value num">{formatDecimal(state.stability, 1)}</dd>
        </div>
        <div className="cetak-stat">
          <dt className="cetak-stat-label">Penghasilan aset</dt>
          <dd className="cetak-stat-value num">{formatRupiah(incomeRate(effects.income, state.priceLevel))}</dd>
        </div>
      </dl>
      <MoneyChart history={state.history} priceLevel={state.priceLevel} inflation={state.inflation} hyper={hyper} />
    </div>
  );
}

interface AssetListProps {
  state: GameState;
  onBuy: (id: AssetId) => void;
}

export function AssetList({ state, onBuy }: AssetListProps) {
  const effects = effectsOf(state.assets);
  return (
    <section className="cetak-assets" aria-labelledby="cetak-assets-title">
      <div className="cetak-assets-head">
        <h2 id="cetak-assets-title" className="cetak-assets-title">
          Aset rakyat
        </h2>
        <p className="cetak-assets-hint">Belanja aset memperlambat inflasi dan menambah penghasilan.</p>
      </div>
      <ul className="cetak-list">
        {ASSETS.map((def) => {
          const Icon = ICONS[def.id];
          const count = state.assets[def.id];
          const cost = costOf(def, count, state.priceLevel);
          const affordable = state.money >= cost;
          const benefit = def.income
            ? `${formatRupiah(def.income)} per detik`
            : def.trust
              ? `Kepercayaan +${def.trust}`
              : `Stabilitas +${def.stab}`;
          return (
            <li key={def.id} className="cetak-item">
              <button
                type="button"
                className="cetak-buy"
                onClick={() => onBuy(def.id)}
                aria-disabled={!affordable}
                aria-label={`Beli ${def.name}, biaya ${formatRupiah(cost)}, dimiliki ${count}. ${def.desc}`}
              >
                <span className="cetak-item-icon" aria-hidden="true">
                  <Icon size={18} aria-hidden="true" />
                </span>
                <span className="cetak-item-body">
                  <span className="cetak-item-name">
                    {def.name}
                    {count > 0 ? <span className="cetak-item-count num">x{count}</span> : null}
                  </span>
                  <span className="cetak-item-desc">{def.desc}</span>
                  <span className="cetak-item-benefit">{benefit}</span>
                </span>
                <span className="cetak-item-cost num">{formatRupiah(cost)}</span>
              </button>
            </li>
          );
        })}
      </ul>
      <p className="cetak-assets-total num">
        Penghasilan {formatRupiah(incomeRate(effects.income, state.priceLevel))} per detik, kepercayaan +{formatDecimal(effects.trust, 2)}, stabilitas +{formatDecimal(effects.stab, 2)}
      </p>
    </section>
  );
}

export interface ToolbarProps {
  muted: boolean;
  onMute: () => void;
  onHelp: () => void;
  onReset: () => void;
}

export function Toolbar({ muted, onMute, onHelp, onReset }: ToolbarProps) {
  return (
    <div className="cetak-tools" role="toolbar" aria-label="Alat permainan">
      <Button variant="ghost" onClick={onHelp} aria-keyshortcuts="?">
        <CircleHelp size={18} aria-hidden="true" />
        Cara bermain
      </Button>
      <Button variant="ghost" onClick={onMute} aria-pressed={muted}>
        {muted ? <VolumeX size={18} aria-hidden="true" /> : <Volume2 size={18} aria-hidden="true" />}
        {muted ? 'Nyalakan suara' : 'Matikan suara'}
      </Button>
      <Button variant="ghost" onClick={onReset} aria-keyshortcuts="R">
        <RotateCcw size={18} aria-hidden="true" />
        Reset
      </Button>
    </div>
  );
}

export function HelpDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Modal open={open} title="Cara bermain" onClose={onClose}>
      <div className="cetak-help">
        <p>Tahan Spasi atau tahan tombol cetak untuk mencetak uang. Uang yang beredar menaikkan inflasi dan harga barang.</p>
        <ul className="cetak-help-list">
          <li>Semakin lama mencetak, inflasi makin cepat. Berhenti sebentar untuk menenangkannya.</li>
          <li>Belanja aset menambah kepercayaan atau stabilitas, sehingga inflasi melambat.</li>
          <li>Klik aset di daftar untuk membeli. Aset yang makin banyak harganya ikut naik bersama harga barang.</li>
          <li>Hiperinflasi di atas {formatCompactId(CFG.HYPER)} persen selama {CFG.COLLAPSE_SECONDS} detik membuat uang tidak berharga.</li>
          <li>
            <kbd className="kbd">Spasi</kbd> cetak, <kbd className="kbd">R</kbd> reset, <kbd className="kbd">Esc</kbd> tutup dialog.
          </li>
        </ul>
      </div>
    </Modal>
  );
}

export function ResetDialog({ open, onClose, onConfirm }: { open: boolean; onClose: () => void; onConfirm: () => void }) {
  return (
    <Modal open={open} title="Mulai cetak dari awal?" onClose={onClose}>
      <div className="cetak-reset">
        <p>Semua uang, aset, dan riwayat harga akan dihapus. Cetakanmu dimulai dari nol lagi.</p>
        <div className="cetak-reset-actions">
          <Button variant="secondary" onClick={onClose}>
            Batal
          </Button>
          <Button variant="primary" onClick={onConfirm}>
            Ya, mulai dari awal
          </Button>
        </div>
      </div>
    </Modal>
  );
}

export function CollapsePanel({ state, onReset }: { state: GameState; onReset: () => void }) {
  return (
    <div className="cetak-collapse" role="status">
      <p className="cetak-collapse-kicker">Uang tidak berharga</p>
      <p className="cetak-collapse-title">Hiperinflasi menelan semuanya.</p>
      <p className="cetak-collapse-text">
        Kamu mencetak {formatRupiah(state.printed)}. Harga barang kini {formatRupiah(state.priceLevel)}, daya beli tinggal {formatRupiah(realValue(state))}.
      </p>
      <Button variant="primary" onClick={onReset}>
        <RotateCcw size={18} aria-hidden="true" />
        Mulai dari awal
      </Button>
    </div>
  );
}
