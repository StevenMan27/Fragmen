// 18 contoh interaktif Museum Gelap: enam demo khas ditulis di sini, sisanya memakai
// komponen bersama di DemoKit. Semua adalah simulasi edukatif berlabel Contoh.
import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { CheckDemo, CounterDemo, Note, ScriptDemo, TrapDemo, rupiah, useDemo } from './DemoKit';
import type { CheckConfig, CounterConfig, ScriptConfig, TrapConfig } from './DemoKit';
import type { DemoNote, DemoProps } from './types';

function IklanPalsu({ onNote }: DemoProps) {
  const { msg, say } = useDemo(onNote);
  return (
    <div className="mg-demo">
      <p className="mg-ad mg-blink">Iklan: hadiah spesial menunggumu</p>
      <button type="button" className="mg-btn mg-btn-primary" onClick={() => say('Itu iklan. Kamu membuka halaman promo, bukan melanjutkan.')}>Lanjutkan</button>
      <button type="button" className="mg-btn" onClick={() => say('Benar. Ini tombol aslinya: kata kerjanya spesifik dan tidak berkedip.')}>Lanjutkan ke langkah berikutnya</button>
      <Note text={msg} />
    </div>
  );
}

function TombolKabur({ onNote }: DemoProps) {
  const [dodge, setDodge] = useState(0);
  const { msg, say } = useDemo(onNote);
  return (
    <div className="mg-demo">
      <div className="mg-row">
        <button type="button" className="mg-btn mg-btn-primary" onClick={() => say('Kamu mendaftar. Tombol besar selalu siap menerima.')}>Daftar sekarang</button>
        <button type="button" className="mg-dodge" style={{ transform: `translateX(${dodge * 18}px)` }} onPointerEnter={() => setDodge((v) => Math.min(3, v + 1))} onClick={() => say('Akhirnya batal. Perhatikan betapa kecil dan licinnya tombol itu.')}>Batal</button>
      </div>
      <p className="mg-caption">Arahkan kursor ke tombol Batal. Tombol itu menghindar {dodge > 0 ? `${dodge} kali` : 'saat didekati'}.</p>
      <Note text={msg} />
    </div>
  );
}

function BiayaTersembunyi({ onNote }: DemoProps) {
  const [step, setStep] = useState(0);
  const { msg, say } = useDemo(onNote);
  const lines = [['Biaya layanan', 12000], ['Ongkir', 28000], ['Pajak', 8000]] as const;
  return (
    <div className="mg-demo">
      <div className="mg-receipt">
        <p className="mg-rowline"><span>Kaos contoh</span><span>{rupiah(100000)}</span></p>
        {step === 1 ? lines.map(([label, cost]) => <p key={label} className="mg-rowline mg-rowline-new"><span>{label}</span><span>{rupiah(cost)}</span></p>) : null}
        <p className="mg-rowline mg-rowline-total"><span>Total</span><span>{rupiah(step === 0 ? 100000 : 148000)}</span></p>
      </div>
      {step === 0
        ? <div><button type="button" className="mg-btn mg-btn-primary" onClick={() => { setStep(1); say('Tiga biaya baru muncul di langkah terakhir. Total naik 48 ribu.'); }}>Lanjut ke pembayaran</button></div>
        : <div><button type="button" className="mg-btn" onClick={() => { setStep(0); say('Harga awal memang tidak memuat semua biaya.'); }}>Ulangi dari awal</button></div>}
      <Note text={msg} />
    </div>
  );
}

function IklanSamar({ onNote }: DemoProps) {
  const { msg, say } = useDemo(onNote);
  const items = [
    { id: 'a', title: 'Harga pangan stabil bulan ini', ad: false },
    { id: 'b', title: 'Artikel pilihan: rahasia awet muda', ad: true },
    { id: 'c', title: 'Kereta antarkota tambah jadwal', ad: false },
  ] as const;
  return (
    <div className="mg-demo">
      {items.map((item) => (
        <button key={item.id} type="button" className="mg-news" onClick={() => say(item.ad ? 'Itu kartu berbayar. Label sponsornya nyaris tak terbaca.' : 'Itu berita redaksi biasa.')}>
          <span>{item.title}</span><span className={item.ad ? 'mg-sponsor' : 'mg-caption'}>{item.ad ? 'sponsor' : 'redaksi'}</span>
        </button>
      ))}
      <Note text={msg} />
    </div>
  );
}

function KelangkaanBuatan({ onNote }: DemoProps) {
  const [tick, setTick] = useState(0);
  const { msg, say } = useDemo(onNote);
  useEffect(() => {
    const timer = window.setInterval(() => setTick((v) => v + 1), 1300);
    return () => window.clearInterval(timer);
  }, []);
  return (
    <div className="mg-demo">
      <div className="mg-offer mg-blink">
        <p className="mg-offer-tag">Hampir habis</p>
        <p className="mg-caption">Sisa {1 + (tick % 2)} kursi, sedang dilihat {11 + (tick % 4)} orang</p>
      </div>
      <div><button type="button" className="mg-btn" onClick={() => { setTick((v) => v + 1); say('Angka berubah sendiri tanpa sumber yang bisa kamu periksa.'); }}>Periksa stok sebenarnya</button></div>
      <Note text={msg} />
    </div>
  );
}

function GulirTakBerujung({ onNote }: DemoProps) {
  const [items, setItems] = useState(2);
  const { msg, say } = useDemo(onNote);
  return (
    <div className="mg-demo">
      <div className="mg-feed">
        {Array.from({ length: items }, (_, index) => <div key={index} className="mg-feed-item">Konten {index + 1}: tips yang bikin penasaran</div>)}
      </div>
      <div><button type="button" className="mg-btn" onClick={() => { const next = items + 2; setItems(next); say(`Sudah ${next} kartu dimuat. Tidak ada tombol selesai, hanya muat lagi.`); }}>Muat lebih banyak</button></div>
      <Note text={msg} />
    </div>
  );
}

const TRAPS: Readonly<Record<string, TrapConfig>> = {
  'konfirmasi-palsu': { title: 'Simpan perubahan ini?', big: 'Ya, setuju', alt: 'Ya, lanjutkan', bigMsg: 'Kamu setuju. Tombol besar itu satu-satunya yang menonjol.', altMsg: 'Kedua tombol sama-sama setuju. Tidak ada pilihan menolak.' },
  'batal-yang-menipu': { title: 'Coba paket Contoh selama 7 hari', big: 'Mulai gratis', alt: 'Batal', bigMsg: 'Kamu memilih mencoba. Itu eksplisit dan tidak menipu.', altMsg: 'Kamu menekan Batal, tetapi yang tercatat adalah persetujuan.', after: 'Paket berbayar aktif. Tagihan dimulai hari ini.' },
  'notifikasi-memaksa': { title: 'Aktifkan notifikasi sebelum membaca?', big: 'Izinkan sekarang', alt: 'Izinkan nanti', bigMsg: 'Dua-duanya mengizinkan. Tidak ada pilihan untuk menolak.', altMsg: 'Dua-duanya mengizinkan. Tidak ada pilihan untuk menolak.' },
};

const COUNTERS: Readonly<Record<string, CounterConfig>> = {
  'hitung-mundur-palsu': {
    seconds: 12,
    caption: (time) => `Penawaran berakhir dalam ${time}`,
    again: { label: 'Muat ulang halaman', msg: () => 'Hitung mundur kembali ke 00:12. Tenggatnya hanya hiasan.' },
  },
  'tawaran-tenggat': {
    seconds: 60,
    tag: 'Hanya sekali seumur hidup',
    caption: () => 'Sisa 1 kursi di kelas Contoh',
    buy: { label: 'Ambil sekarang', msg: 'Kamu membeli karena tergesa-gesa. Tawaran yang sama akan muncul lagi.' },
    again: { label: 'Tutup penawaran', msg: (round) => `Penawaran ditutup, lalu muncul lagi untuk ke-${round + 2} kali dengan jam baru.` },
  },
  'harga-palsu': {
    seconds: 15,
    strike: rupiah(900000),
    price: rupiah(499000),
    caption: (time) => `Diskon berakhir dalam ${time}`,
    buy: { label: 'Beli sekarang', msg: `Kamu membayar ${rupiah(499000)}, harga yang selalu berlaku di sini.` },
    again: { label: 'Tunggu sampai diskon habis', msg: () => 'Hitung mundur diulang, harga tetap Rp499.000. Angka coret itu hanya hiasan.' },
  },
};

const CHECKS: Readonly<Record<string, CheckConfig>> = {
  'langganan-tersembunyi': {
    intro: 'Pendaftaran Contoh',
    prefix: 'Email: kamu@contoh.id',
    fields: [
      { label: 'Kirim kabar bulanan, Rp29.000 per bulan, diperpanjang otomatis.', initial: true },
    ],
    submit: 'Daftar',
    msg: (on) => (on[0] ? 'Kamu mendaftar dan ikut langganan Rp29.000 per bulan.' : 'Kamu mencopot centang dulu sebelum mendaftar.'),
  },
  'grup-dipaksa': {
    intro: 'Buat akun Contoh',
    fields: [
      { label: 'Grup Promo Harian', initial: true },
      { label: 'Buletin Pagi', initial: true },
      { label: 'Komunitas Pengguna', initial: true },
    ],
    submit: 'Buat akun',
    msg: (on) => {
      const count = on.filter(Boolean).length;
      return count === 0 ? 'Kamu mencopot ketiga grup dulu sebelum akun dibuat.' : `Akun dibuat dan kamu langsung masuk ${count} grup bawaan.`;
    },
  },
};

const SCRIPTS: Readonly<Record<string, ScriptConfig>> = {
  'cookie-menyusahkan': {
    autoBack: { from: 2, ms: 1400, msg: 'Spanduk muncul lagi, persis seperti tadi.' },
    steps: [
      { text: 'Kami memakai cookie agar situs ini nyaman.', actions: [{ label: 'Terima semua', to: 3, msgs: 'Selesai dalam 1 klik. Menolak tadi butuh dua lapisan menu.', big: true }, { label: 'Pengaturan', to: 1, msgs: 'Lapisan kedua: masih belum ada tombol tolak.', link: true }] },
      { tag: 'Lapisan kedua dari dua', text: 'Pilih cookie yang kamu izinkan.', actions: [{ label: 'Tolak yang opsional', to: 2, msgs: 'Kamu menolak lewat dua lapisan menu, lalu spanduk muncul lagi.' }] },
      { text: 'Preferensi disimpan. Terima kasih.' },
      { text: 'Semua cookie diterima. Selesai dalam satu klik.', actions: [{ label: 'Ulangi contoh', to: 0, msgs: 'Spanduk cookie kembali tampil.' }] },
    ],
  },
  'tawaran-bertingkat': {
    steps: [
      { tag: 'Tawaran ke-1', text: 'Paket Contoh Rp299.000, sekali ini saja.', actions: [{ label: 'Beli', to: 4, msgs: 'Kamu membeli di tawaran ke-1. Penolakan sebelumnya tidak dihargai.', big: true }, { label: 'Tidak, terima kasih', to: 1, msgs: 'Kamu menolak. Sebentar lagi muncul tawaran yang lebih murah.' }] },
      { tag: 'Tawaran ke-2', text: 'Baik, paket Contoh Rp199.000.', actions: [{ label: 'Beli', to: 4, msgs: 'Kamu membeli di tawaran ke-2. Penolakan pertama tidak dihargai.', big: true }, { label: 'Tidak, terima kasih', to: 2, msgs: 'Kamu menolak lagi. Muncul tawaran ketiga.' }] },
      { tag: 'Tawaran ke-3', text: 'Terakhir, paket Contoh Rp99.000.', actions: [{ label: 'Beli', to: 4, msgs: 'Kamu membeli di tawaran ke-3. Tawaran akhirnya berhenti setelah tiga penolakan.', big: true }, { label: 'Tidak, terima kasih', to: 3, msgs: 'Tawaran berhenti setelah tiga penolakan. Kamu tidak membeli apa pun.' }] },
      { text: 'Tawaran akhirnya berhenti setelah tiga penolakan. Menolak berkali-kali itu boleh.', actions: [{ label: 'Ulangi contoh', to: 0, msgs: 'Tawaran pertama muncul lagi.' }] },
      { text: 'Kamu membeli setelah beberapa penolakan. Harga itu turun karena desain, bukan karena nilainya.', actions: [{ label: 'Ulangi contoh', to: 0, msgs: 'Tawaran pertama muncul lagi.' }] },
    ],
  },
  'persetujuan-berlapis': {
    steps: [
      { text: 'Izinkan pemrosesan data untuk semua tujuan?', actions: [{ label: 'Terima semua', to: 4, msgs: 'Selesai dalam 1 klik untuk mengizinkan semuanya.', big: true }, { label: 'Atur pilihan', to: 1, msgs: 'Lapisan pertama dari tiga. Belum ada tombol tolak.' }] },
      { tag: 'Pengaturan lanjutan: 1 dari 3', text: 'Buka rincian tujuan pelacakan.', actions: [{ label: 'Lanjutkan', to: 2, msgs: 'Lapisan kedua terbuka. Masih belum ada tombol tolak.' }] },
      { tag: 'Tujuan pelacakan: 2 dari 3', text: 'Pilih daftar mitra satu per satu.', actions: [{ label: 'Lanjutkan', to: 3, msgs: 'Lapisan ketiga terbuka. Masih belum ada tombol tolak.' }] },
      { tag: 'Daftar mitra: 3 dari 3', text: 'Matikan 12 sakelar sebelum bisa menolak.', actions: [{ label: 'Tolak semua', to: 4, msgs: 'Selesai dalam 4 klik untuk menolak, dibanding 1 klik untuk menerima.' }] },
      { text: 'Selesai dalam 4 klik untuk menolak, dibanding 1 klik untuk menerima.', actions: [{ label: 'Ulangi contoh', to: 0, msgs: 'Panel persetujuan kembali tampil.' }] },
    ],
  },
  'hapus-akun-susah': {
    steps: [
      { text: 'Halaman pengaturan akun Contoh.', actions: [{ label: 'Cari tombol hapus', to: 1, msgs: 'Tombol hapus tidak ada di halaman ini. Mulailah dari menu Bantuan.' }] },
      { tag: 'Menu Bantuan', text: 'Tidak ada tombol hapus di sini.', actions: [{ label: 'Tetap bergabung, diskon 50%', to: 4, msgs: 'Kamu menyerah. Akun tetap aktif.', big: true }, { label: 'Lanjut hapus', to: 2, msgs: 'Langkah kedua: masih ada satu tawaran lagi.', link: true }] },
      { tag: 'Formulir manual', text: 'Alasan menghapus akun wajib diisi.', actions: [{ label: 'Jeda 30 hari saja', to: 4, msgs: 'Akun tetap aktif. Kamu hampir saja berhasil pergi.', big: true }, { label: 'Hapus permanen', to: 3, msgs: 'Akun terhapus setelah empat langkah. Mendaftar tadi cukup satu langkah.', link: true }] },
      { text: 'Akun terhapus setelah empat langkah. Mendaftar tadi cukup satu langkah.', actions: [{ label: 'Ulangi contoh', to: 0, msgs: 'Pengaturan akun Contoh kembali tampil.' }] },
      { text: 'Akun tetap aktif. Menyerah di tengah jalan adalah tujuan desain ini.', actions: [{ label: 'Ulangi contoh', to: 0, msgs: 'Pengaturan akun Contoh kembali tampil.' }] },
    ],
  },
};

const CUSTOM: Readonly<Record<string, (props: DemoProps) => ReactNode>> = {
  'iklan-palsu': (props) => <IklanPalsu {...props} />,
  'tombol-kabur': (props) => <TombolKabur {...props} />,
  'biaya-tersembunyi': (props) => <BiayaTersembunyi {...props} />,
  'iklan-samar': (props) => <IklanSamar {...props} />,
  'kelangkaan-buatan': (props) => <KelangkaanBuatan {...props} />,
  'gulir-tak-berujung': (props) => <GulirTakBerujung {...props} />,
};

export function ExhibitExample({ id, onNote }: { id: string; onNote: DemoNote }) {
  const custom = CUSTOM[id];
  if (custom) return <>{custom({ onNote })}</>;
  const trap = TRAPS[id];
  if (trap) return <TrapDemo config={trap} onNote={onNote} />;
  const counter = COUNTERS[id];
  if (counter) return <CounterDemo config={counter} onNote={onNote} />;
  const check = CHECKS[id];
  if (check) return <CheckDemo config={check} onNote={onNote} />;
  const script = SCRIPTS[id];
  if (script) return <ScriptDemo config={script} onNote={onNote} />;
  return <p className="mg-note">Contoh untuk ruang ini belum tersedia.</p>;
}
