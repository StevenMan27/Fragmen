import { useEffect, useState } from 'react';
import type { RefObject } from 'react';
import { formatDecimal, formatNumber } from '../../engine/format';
import { SCALE_LABEL, SCALE_TEXT, formatCrater, formatHiroshima, formatMagnitude, formatYield } from './impact';
import type { ImpactResult } from './impact';

// Bilah atas shell menandai jeda lewat data-paused pada induk; tab tersembunyi ikut menghentikan animasi.
export function useShellPaused(rootRef: RefObject<HTMLDivElement | null>): boolean {
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    const host = rootRef.current?.closest('.game-canvas-host');
    if (!host) return;
    const sync = () => setPaused(host.getAttribute('data-paused') === 'true' || document.hidden);
    sync();
    const observer = new MutationObserver(sync);
    observer.observe(host, { attributes: true, attributeFilter: ['data-paused'] });
    document.addEventListener('visibilitychange', sync);
    return () => {
      observer.disconnect();
      document.removeEventListener('visibilitychange', sync);
    };
  }, [rootRef]);
  return paused;
}

interface CardProps {
  result: ImpactResult;
  cityName: string;
  calm: boolean;
}

export function ResultCard({ result, cityName, calm }: CardProps) {
  return (
    <section className="hantam-result" aria-label={`Hasil dampak di ${cityName}`}>
      <div className="hantam-result-head">
        <p className="hantam-kicker">Hasil dampak</p>
        <span className="hantam-scale">{SCALE_LABEL[result.scale]}</span>
      </div>
      <p className="hantam-result-lead">{SCALE_TEXT[result.scale]}</p>
      <dl className="hantam-stats">
        <div className="hantam-stat"><dt>Energi</dt><dd>{formatYield(result.megatons)} TNT</dd></div>
        <div className="hantam-stat"><dt>Kawah</dt><dd>{formatCrater(result.craterKm)}</dd></div>
        <div className="hantam-stat"><dt>Gempa</dt><dd>{formatMagnitude(result.magnitude)}</dd></div>
        <div className="hantam-stat"><dt>Bola api</dt><dd>{formatDecimal(result.fireballKm, 1)} km</dd></div>
        <div className="hantam-stat"><dt>Gelombang kejut</dt><dd>{formatDecimal(result.blastKm, 1)} km</dd></div>
        <div className="hantam-stat"><dt>Setara Hiroshima</dt><dd>{formatHiroshima(result.hiroshima)}</dd></div>
      </dl>
      <p className="hantam-result-note">
        Batu {formatNumber(result.diameterM)} m, {formatDecimal(result.velocityKms, 1)} km/detik, sudut
        {' '}{formatNumber(result.angleDeg)} derajat. Kawah {result.complex ? 'kompleks' : 'sederhana'}, diameter
        {' '}sementara {formatNumber(Math.round(result.transientM))} m.
        {calm ? ' Gerak dikurangi: tanpa guncangan dan percikan.' : ''}
      </p>
    </section>
  );
}

export function PendingCard({ falling, cityName }: { falling: boolean; cityName: string }) {
  return (
    <section className="hantam-result hantam-result-wait" aria-label="Status percobaan">
      <div className="hantam-result-head">
        <p className="hantam-kicker">{falling ? 'Batuan di udara' : 'Siap dijatuhkan'}</p>
      </div>
      <p className="hantam-result-lead">
        {falling
          ? `Batuan sedang meluncur menuju ${cityName}. Tahan napas.`
          : `Atur ukuran, kecepatan, dan sudut batuan, lalu tekan Jatuhkan atau Spasi untuk membidik ${cityName}.`}
      </p>
      <p className="hantam-result-note">
        Energi memakai 1/2 m v^2 dengan bola batu bermassa jenis 3.000 kg/m^3. Kawah memakai skala Collins dkk.
        (2005), gempa Mw = 2/3 log10(E) - 6,07, dan radius bahaya memakai skala akar pangkat tiga Glasstone.
      </p>
    </section>
  );
}

export function Guide() {
  return (
    <div className="hantam-guide">
      <p>
        Pilih satu dari 12 kota, atur tiga parameter batuan, lalu jatuhkan. Tidak ada menang atau kalah: setiap
        percobaan hanya mengubah seberapa luas kota itu terguncang.
      </p>
      <ul className="hantam-guide-list">
        <li><strong>Diameter</strong> 10 sampai 1.000 meter. Massa tumbuh sebanding pangkat tiga diameter.</li>
        <li><strong>Kecepatan</strong> 11 sampai 72 km/detik. Energi tumbuh sebanding kuadrat kecepatan.</li>
        <li><strong>Sudut</strong> 15 sampai 90 derajat. Tumbukan miring menghasilkan kawah lebih kecil.</li>
        <li><strong>Kontrol</strong>: panah mengubah slider, <kbd className="kbd">Spasi</kbd> menjatuhkan, <kbd className="kbd">?</kbd> membuka panduan ini.</li>
        <li><strong>Gerak dikurangi</strong>: guncangan 6 px dan percikan dimatikan, cincin dan kawah langsung tampil.</li>
      </ul>
      <p className="hantam-guide-foot">
        Angka adalah perkiraan edukatif dari skala empiris, bukan prediksi resmi. Nilai ekstrem dibatasi agar tetap
        terbaca di layar.
      </p>
    </div>
  );
}
