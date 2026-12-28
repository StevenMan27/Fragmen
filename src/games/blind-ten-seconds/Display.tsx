// Panggung Sepuluh Detik: ajakan mulai saat idle, layar hitam tanpa jam saat menghitung, dan ajakan selesai.
import { EyeOff, Play, Square } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import type { GameState } from './logic';

interface DisplayProps {
  state: GameState;
  paused: boolean;
  calm: boolean;
  onStart: () => void;
  onFinish: () => void;
}

export function Display({ state, paused, calm, onStart, onFinish }: DisplayProps) {
  const counting = state.phase === 'counting';
  return (
    <div
      className="sepuluh-stage"
      data-black={counting ? 'true' : 'false'}
      data-phase={state.phase}
      data-calm={calm ? 'true' : 'false'}
    >
      {counting ? (
        <div className="sepuluh-dark" data-testid="sepuluh-dark">
          <p className="sepuluh-dark-note" aria-hidden="true">
            Layar hitam. Tidak ada jam yang terlihat.
          </p>
          <Button
            variant="primary"
            className="sepuluh-stop"
            aria-keyshortcuts="Spasi"
            disabled={paused}
            onClick={onFinish}
          >
            <Square size={18} aria-hidden="true" />
            Selesai
          </Button>
        </div>
      ) : (
        <div className="sepuluh-ready">
          <span className="sepuluh-ready-icon" aria-hidden="true">
            <EyeOff size={22} />
          </span>
          <p className="sepuluh-ready-title">
            {state.phase === 'done' ? 'Putaran selesai.' : 'Tutup mata, hitung dalam kepala.'}
          </p>
          <p className="sepuluh-ready-text">
            {state.phase === 'done'
              ? 'Lihat hasil di bawah, lalu tekan Main lagi untuk mencoba lebih dekat ke sepuluh detik.'
              : 'Tekan mulai, layar akan menghitam. Tanpa jam, tanpa petunjuk. Tekan selesai saat kamu yakin sepuluh detik telah lewat.'}
          </p>
          <Button
            variant="primary"
            className="sepuluh-start"
            aria-keyshortcuts="Spasi"
            disabled={paused}
            onClick={onStart}
          >
            <Play size={18} aria-hidden="true" />
            {state.phase === 'done' ? 'Mulai lagi' : 'Mulai'}
          </Button>
        </div>
      )}
    </div>
  );
}
