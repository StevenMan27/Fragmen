// Kumpulan keputusan Kerajaan: 59 urusan umum, 2 krisis kas, 2 urusan warisan.
// Tiap baris: id, jenis, fokus, judul, isi, lalu empat opsi (label, hasil, efek, biaya).
import type { EventOption, Focus, GameEvent, StatEffect } from './types';

type Kind = GameEvent['kind'];
type Opt = readonly [label: string, outcome: string, effect: StatEffect, cost?: number];
type Row = readonly [id: string, kind: Kind, focus: Focus, title: string, body: string, a: Opt, b: Opt, c: Opt, d: Opt];

function opt([label, outcome, effect, cost = 0]: Opt): EventOption {
  return { label, outcome, effect, cost };
}

function build(row: Row): GameEvent {
  const [id, kind, focus, title, body, a, b, c, d] = row;
  return { id, kind, focus, title, body, options: [opt(a), opt(b), opt(c), opt(d)] };
}

const ROWS: readonly Row[] = [
  ['panen-raya', 'umum', 'pangan', 'Panen raya di lembah', 'Lumbung penuh setelah musim yang ramah. Para petua desa menunggu titah raja.',
    ['Isi lumbung kerajaan', 'Gudang negara penuh sampai musim dingin.', { pangan: 22, rakyat: 3 }, 30], ['Bagi rata ke desa', 'Rakyat bersorak, lumbung tetap ringan.', { rakyat: 9, iman: 2, pangan: 4 }, 10], ['Jual ke kerajaan tetangga', 'Kas menebal, hati rakyat sedikit kecewa.', { kas: 70, rakyat: -3 }], ['Simpan untuk pasukan', 'Bekal tentara aman sepanjang tahun.', { pangan: 12, pasukan: 3 }, 15]],
  ['hama-belalang', 'umum', 'pangan', 'Belalang menyerbu sawah', 'Awan belalang terlihat di ufuk timur. Petani memohon keputusan sebelum fajar.',
    ['Beli obat hama dari kota', 'Tanaman selamat, kas menipis.', { pangan: 10, rakyat: 2, kas: -45 }], ['Kerahkan warga menangkis', 'Warga lelah, panen tetap aman.', { pangan: 6, rakyat: -3 }], ['Bakar sebagian ladang', 'Hama mundur, panen berkurang.', { pangan: -10, rakyat: -2 }], ['Bagi bibit baru', 'Petani bersemangat, kas terpakai.', { pangan: 8, rakyat: 4 }, 25]],
  ['lumbung-bocor', 'umum', 'pangan', 'Atap lumbung bocor', 'Hujan semalam membasahi padi di gudang utama. Bau apek mulai tercium.',
    ['Perbaiki atap segera', 'Padi selamat, kas berkurang.', { pangan: 8, kas: -35 }], ['Jual padi basah murah', 'Kas masuk sedikit, pangan menyusut.', { kas: 25, pangan: -12 }], ['Bagi yang masih kering', 'Rakyat terbantu, lumbung kosong.', { rakyat: 6, pangan: -6 }], ['Biarkan sampai surut', 'Sebagian padi membusuk.', { pangan: -14, rakyat: -2 }]],
  ['pasar-pagi', 'umum', 'kas', 'Pasar fajar tumbuh ramai', 'Pedagang dari tiga desa berjualan di alun-alun. Mereka butuh tempat tetap.',
    ['Bangun kios beratap', 'Pasar ramai, kas terpakai.', { kas: 20, rakyat: 5 }, 25], ['Turunkan bea masuk', 'Harga murah, kas lambat.', { rakyat: 6, kas: -15 }], ['Pungut sewa kios tinggi', 'Kas naik, pedagang mengeluh.', { kas: 45, rakyat: -4 }], ['Serahkan pada desa', 'Pasar berjalan sendiri.', { rakyat: 3, kas: 10 }]],
  ['salju-awal', 'umum', 'rakyat', 'Salju turun lebih awal', 'Musim dingin datang sebulan lebih cepat. Asap tungku menipis di rumah warga.',
    ['Bagikan kayu bakar', 'Warga hangat, kas terpakai.', { rakyat: 6, pangan: -4 }, 20], ['Buka lumbung cadangan', 'Perut terisi, lumbung terkuras.', { rakyat: 5, pangan: -10 }], ['Tutup pintu gerbang', 'Stok aman, rakyat kedinginan.', { pangan: 6, rakyat: -5 }], ['Pindahkan warga ke istana', 'Balai penuh, kas terpakai.', { rakyat: 7, kas: -40 }]],
  ['gerobak-gandum', 'umum', 'pangan', 'Karavan gandum dari timur', 'Pedagang membawa gandum dan garam. Mereka menawarkan harga khusus untuk istana.',
    ['Beli semua gandum', 'Lumbung penuh, kas terkuras.', { pangan: 24 }, 45], ['Beli setengah muatan', 'Cukup untuk musim dingin.', { pangan: 12 }, 22], ['Tukar dengan garam kerajaan', 'Barang ditukar, kas tetap.', { pangan: 10, kas: -10 }], ['Pajaki karavan', 'Kas bertambah, pedagang kesal.', { kas: 20, rakyat: -2 }]],
  ['ternak-baru', 'umum', 'pangan', 'Tawaran kambing susu', 'Penggembala menawarkan kawanan kambing sehat dengan harga bersahabat.',
    ['Beli kawanan', 'Susu dan daging bertambah.', { pangan: 10, rakyat: 2 }, 30], ['Minta desa memelihara', 'Desa mulai beternak.', { pangan: 6, rakyat: 3 }, 10], ['Ambil dengan paksa', 'Pangan cukup, rakyat marah.', { pangan: 8, rakyat: -5 }], ['Tolak tawaran', 'Kas aman, penggembala pergi.', { rakyat: 1 }]],
  ['kebun-angur', 'umum', 'kas', 'Lereng selatan subur', 'Tanah di lereng selatan cocok untuk kebun anggur atau ladang sayur.',
    ['Tanam kebun anggur', 'Kelak menjadi kebanggaan kerajaan.', { kas: 15, rakyat: 4, iman: 2 }, 35], ['Tanam sayuran saja', 'Cepat panen, rakyat makan.', { pangan: 10, rakyat: 2 }, 15], ['Sewakan ke bangsawan', 'Kas masuk tanpa kerja.', { kas: 35, rakyat: -3 }], ['Biarkan semak tumbuh', 'Tak ada untung, tak ada rugi.', { iman: 1 }]],
  ['pajak-baru', 'umum', 'kas', 'Usul pajak jendela', 'Bendahara mengusulkan pajak jendela. Tukang kayu gelisah, kas kerajaan kurus.',
    ['Sahkan pajak jendela', 'Kas naik, rakyat mengeluh di pasar.', { kas: 90, rakyat: -6 }], ['Pajak tanah bangsawan', 'Bangsawan menahan diri, kas cukup.', { kas: 55, iman: -2 }], ['Tunda usul itu', 'Kas tetap tipis, rakyat tenang.', { rakyat: 4 }], ['Pungut sekali saja', 'Kas dan rakyat sedikit diuntungkan.', { kas: 35, rakyat: -2 }]],
  ['koin-palsu', 'umum', 'kas', 'Koin palsu beredar', 'Perak palsu membanjiri pasar. Pedagang mulai menolak koin bergambar takhta.',
    ['Tarik semua koin palsu', 'Pasar panik sejenak, kas selamat.', { kas: -25, rakyat: 2 }], ['Ganti koin rakyat', 'Rakyat percaya, kas terkuras.', { kas: -40, rakyat: 5, iman: 2 }], ['Tutup mata', 'Pasar makin curiga.', { kas: 15, rakyat: -5, iman: -2 }], ['Hukum pemalsunya', 'Pemalsu takut, rakyat ngeri.', { kas: 20, rakyat: -3, iman: -3 }]],
  ['pinjaman-bangsawan', 'umum', 'kas', 'Pinjaman tuan tanah', 'Seorang tuan tanah menawarkan pinjaman besar dengan bunga ringan.',
    ['Terima pinjaman penuh', 'Kas segar, utang bertambah.', { kas: 100, utang: 80 }], ['Terima separuh', 'Cukup untuk kebutuhan mendesak.', { kas: 50, utang: 35 }], ['Tolak pinjaman', 'Bebas utang, kas apa adanya.', { iman: 2, rakyat: 1 }], ['Minta sebagai upeti', 'Bangsawan geram, kas naik.', { kas: 45, iman: -4, rakyat: -2 }]],
  ['lelang-pelabuhan', 'umum', 'kas', 'Lelang pelabuhan', 'Hak mengelola pelabuhan ditawarkan. Tiga saudagar sudah menanti di ruang depan.',
    ['Lelang ke penawar tertinggi', 'Kas tebal, rakyat tak dapat apa-apa.', { kas: 80, rakyat: -3 }], ['Kelola sendiri pelabuhan', 'Butuh modal, kelak untung besar.', { kas: -15, rakyat: 3, pangan: 6 }], ['Serahkan ke nelayan', 'Nelayan sejahtera.', { rakyat: 6, pangan: 6 }], ['Tutup pelabuhan asing', 'Penyelundupan hilang, dagang sepi.', { kas: -15, iman: 3 }]],
  ['tambang-perak', 'umum', 'kas', 'Urat perak di bukit', 'Pemuda desa menemukan urat perak. Kabar itu cepat sampai ke istana.',
    ['Buka tambang kerajaan', 'Kas berlimpah, desa terusik.', { kas: 95, rakyat: -5 }], ['Beri izin warga', 'Warga makmur, kas kecil.', { kas: 25, rakyat: 7 }], ['Sembunyikan dari bangsawan', 'Kas aman diam-diam.', { kas: 45, iman: -2 }], ['Biarkan bukit utuh', 'Iman terjaga, kas tetap.', { iman: 4 }]],
  ['bea-pasar', 'umum', 'kas', 'Bea pasar menurun', 'Petugas melaporkan pendapatan bea pasar turun sejak bulan lalu.',
    ['Naikkan bea', 'Kas naik, dagang melambat.', { kas: 40, rakyat: -4 }], ['Turunkan bea', 'Pasar ramai, kas lambat.', { rakyat: 5, kas: -10 }], ['Audit petugas bea', 'Korupsi ketahuan, kas kembali.', { kas: 30, iman: -1 }], ['Biarkan apa adanya', 'Pendapatan stabil.', { kas: 5, rakyat: 1 }]],
  ['pajak-tanah', 'umum', 'kas', 'Sengketa batas tanah', 'Dua desa berselisih soal batas ladang. Keduanya mengaku sudah membayar pajak tanah.',
    ['Ukur ulang semua batas', 'Adil, tetapi memakan waktu dan biaya.', { kas: -20, rakyat: 4 }], ['Menangkan desa yang lebih kaya', 'Kas masuk, desa lain kecewa.', { kas: 30, rakyat: -4 }], ['Bagi tanah sengketa', 'Kedua desa menerima separuh.', { rakyat: 2, pangan: -2 }], ['Biarkan mereka berunding', 'Desa berdamai sendiri.', { rakyat: 3 }]],
  ['hakim-desa', 'umum', 'umum', 'Hakim desa diragukan', 'Warga mengeluh hakim desa memihak kerabatnya sendiri dalam perkara sengketa warisan.',
    ['Ganti hakim desa', 'Rakyat puas, hakim lama dendam.', { rakyat: 5, iman: -1 }], ['Tegur hakim', 'Hakim berhati-hati.', { rakyat: 2, iman: 2 }], ['Biarkan urusan desa', 'Desa makin tak percaya hukum.', { rakyat: -4, iman: -2 }], ['Bawa perkara ke istana', 'Kas dan tenaga terkuras.', { kas: -15, rakyat: 4, iman: 2 }]],
  ['bandit-jalan', 'umum', 'pasukan', 'Bandit di jalan sutra', 'Kafilah pedagang dirampok tiga kali bulan ini. Jalan menuju pelabuhan kian sunyi.',
    ['Kirim patroli berkuda', 'Jalan aman lagi, kas terkuras.', { pasukan: 3, rakyat: 4, kas: -40 }], ['Tawar perdamaian', 'Bandit berubah jadi penjaga jalan.', { rakyat: 3, iman: -2, kas: 15 }], ['Tinggikan bea pelabuhan', 'Kas bertambah, pedagang menjauh.', { kas: 45, rakyat: -4 }], ['Biarkan saja', 'Rakyat merasa raja tak peduli.', { rakyat: -6, pasukan: -2 }]],
  ['menara-jaga', 'umum', 'pasukan', 'Menara jaga perbatasan', 'Menara di perbatasan utara sudah tua. Pengintai melaporkan gerakan asing di bukit.',
    ['Bangun menara baru', 'Perbatasan aman, kas terpakai.', { pasukan: 6, rakyat: 2 }, 35], ['Perbaiki yang ada', 'Cukup untuk mengawasi lembah.', { pasukan: 3 }, 15], ['Tarik penjaga ke kota', 'Kota aman, perbatasan kosong.', { pasukan: 2, rakyat: -4 }], ['Minta desa berjaga', 'Desa waswas tetapi perbatasan terpantau.', { pasukan: 4, rakyat: -3 }]],
  ['pasukan-bayaran', 'umum', 'pasukan', 'Pasukan menuntut upah', 'Kapten pengawal datang tanpa diundang. Upah dua bulan belum dibayar.',
    ['Bayar penuh', 'Tentara setia, kas terasa.', { pasukan: 6, kas: -70 }], ['Bayar separuh', 'Tentara menerima dengan gerutu.', { pasukan: -2, kas: -35 }], ['Berikan tanah perbatasan', 'Mereka menjadi tuan tanah kecil.', { pasukan: 3, rakyat: -4 }], ['Tolak tuntutan', 'Sebagian tentara pulang ke desa.', { pasukan: -7, kas: 10 }]],
  ['kuda-perang', 'umum', 'pasukan', 'Kuda perang dari padang', 'Pedagang kuda menawarkan kuda tangguh dari padang timur. Harganya tidak murah.',
    ['Beli sepuluh ekor', 'Pasukan berkuda makin ditakuti.', { pasukan: 8, kas: -60 }], ['Beli tiga ekor', 'Cukup untuk perwira.', { pasukan: 4, kas: -25 }], ['Tangkap liar di padang', 'Gratis, tetapi berisiko.', { pasukan: 5, rakyat: -2 }], ['Tolak', 'Kas aman, pasukan jalan kaki.', { rakyat: 1 }]],
  ['perisai-baru', 'umum', 'pasukan', 'Pandai besi istana', 'Pandai besi menawarkan perisai baru untuk seluruh penjaga gerbang.',
    ['Pesan perisai baru', 'Penjaga makin percaya diri.', { pasukan: 6, kas: -40 }], ['Cukup perbaiki yang lama', 'Perisai kembali kokoh.', { pasukan: 2, kas: -12 }], ['Minta upah lebih murah', 'Pandai besi bekerja malas.', { pasukan: 2, kas: -20, iman: -1 }], ['Tunda pesanan', 'Penjaga memakai perisai tua.', { pasukan: -2 }]],
  ['perang-suku', 'umum', 'pasukan', 'Suku bukit menyerang', 'Suku bukit menyerang desa perbatasan dan membawa ternak warga.',
    ['Kirim bala bantuan', 'Warga merasa dilindungi.', { pasukan: 4, rakyat: 5, kas: -45 }], ['Tegosiasi dengan kepala suku', 'Damai tercapai, upeti kecil.', { rakyat: 3, kas: -20, iman: 2 }], ['Rebut kembali ternak', 'Pasukan menang telak, korban jatuh.', { pasukan: 5, rakyat: -3, pangan: 6 }], ['Biarkan desa mengungsi', 'Rakyat kehilangan rumah.', { rakyat: -8, pangan: -5 }]],
  ['serdadu-sewaan', 'umum', 'pasukan', 'Tawaran serdadu sewaan', 'Kompi serdadu dari selatan menawarkan jasa kepada kerajaan.',
    ['Sewa kompi penuh', 'Pasukan bertambah besar, kas terkuras.', { pasukan: 10, kas: -80, rakyat: -2 }], ['Sewa separuh kompi', 'Cukup untuk penjagaan.', { pasukan: 5, kas: -40 }], ['Tolak, latih warga', 'Warga terlatih, kas ringan.', { pasukan: 3, rakyat: 2 }, 15], ['Suruh mereka pergi', 'Tak ada perubahan.', { iman: 1 }]],
  ['upacara-suci', 'umum', 'iman', 'Persiapan upacara suci', 'Pendeta besar menyiapkan upacara tahunan. Rakyat menanti di depan kuil.',
    ['Biayai upacara penuh', 'Iman rakyat memuncak.', { iman: 10, rakyat: 4, kas: -50 }], ['Upacara sederhana', 'Cukup untuk menggembirakan warga.', { iman: 4, rakyat: 2, kas: -15 }], ['Serahkan pada desa', 'Desa merayakan dengan cara sendiri.', { rakyat: 5, iman: 3 }], ['Batalkan upacara', 'Pendeta kecewa berat.', { iman: -8, rakyat: -2 }]],
  ['kuil-runtuh', 'umum', 'iman', 'Menara kuil retak', 'Menara kuil tua miring setelah hujan panjang. Pendeta memohon bantuan takhta.',
    ['Biayai pemugaran', 'Iman rakyat menguat, kas menipis.', { iman: 10, rakyat: 3, kas: -60 }], ['Runtuhkan, bangun balai', 'Balai pasar berdiri di tempatnya.', { kas: 40, iman: -6 }], ['Serahkan pada desa', 'Desa bergotong royong, raja dipuji.', { rakyat: 5, iman: 3 }], ['Tutup kuil sementara', 'Pendeta murung, kas aman.', { iman: -8 }]],
  ['pendeta-menentang', 'umum', 'iman', 'Pendeta menentang kebijakan', 'Seorang pendeta senior mengkritik kebijakan pajak dari mimbar. Warga mulai berbisik.',
    ['Bungkam pendeta', 'Kritik berhenti, iman retak.', { iman: -6, rakyat: -3 }], ['Ajak berunding', 'Pendeta melunak, kas kecil terkuras.', { iman: 5, kas: -20 }], ['Turuti permintaannya', 'Kebijakan dicabut, rakyat bingung.', { iman: 6, rakyat: -2, kas: -30 }], ['Biarkan ia berkhotbah', 'Warga tetap mendengarkan.', { iman: 2, rakyat: 1 }]],
  ['biara-baru', 'umum', 'iman', 'Rencana biara di lembah', 'Ordo pendeta ingin membangun biara di lembah terpencil.',
    ['Donasi tanah dan kayu', 'Biara berdiri, iman tumbuh.', { iman: 8, rakyat: 3, kas: -35 }], ['Beri sedikit bantuan', 'Biara tumbuh perlahan.', { iman: 4, kas: -15 }], ['Minta mereka mengajar desa', 'Pendeta mengajar membaca.', { iman: 5, rakyat: 4 }], ['Tolak rencana', 'Lembah tetap liar.', { kas: 5 }]],
  ['ramalan-gerhana', 'umum', 'iman', 'Ramalan gerhana', 'Seorang peramal mengabarkan gerhana akan datang. Warga ketakutan.',
    ['Umumkan tafsir kerajaan', 'Warga tenang, iman terjaga.', { iman: 6, rakyat: 2 }], ['Adakan doa bersama', 'Kegelapan jadi malam ibadah.', { iman: 8, rakyat: 3, kas: -20 }], ['Tertawakan peramal', 'Sebagian warga tersinggung.', { iman: -4, rakyat: -2 }], ['Usir peramal dari kota', 'Kabar makin liar.', { iman: -2, rakyat: -3, kas: 5 }]],
  ['pesta-panen', 'umum', 'rakyat', 'Pesta panen di ibu kota', 'Rakyat ingin pesta tiga hari. Pedagang sudah memasang lentera di alun-alun.',
    ['Biayai pesta penuh', 'Kota bersorak, kas berkurang.', { rakyat: 10, iman: 3, kas: -55 }], ['Pesta kecil di kuil', 'Cukup untuk senyum rakyat.', { rakyat: 5, iman: 2, kas: -20 }], ['Kerja bakti saja', 'Jalan desa jadi rapi.', { rakyat: 2, pangan: 3 }], ['Batalkan pesta', 'Alun-alun sepi dan kecewa.', { rakyat: -5 }]],
  ['wabah-demam', 'umum', 'rakyat', 'Demam musim hujan', 'Banyak warga demam setelah hujan deras. Tabib desa kewalahan.',
    ['Buka rumah obat', 'Warga segera pulih, kas terkuras.', { rakyat: 6, kas: -50 }], ['Bagikan ramuan tradisional', 'Membantu sedikit.', { rakyat: 3, kas: -15 }], ['Isolasi desa sakit', 'Wabah tertahan, desa kecewa.', { rakyat: -4, iman: -2 }], ['Minta doa bersama', 'Warga tenang, penyakit tetap.', { iman: 5, rakyat: -5 }]],
  ['pengungsi-perbatasan', 'umum', 'rakyat', 'Pengungsi di perbatasan', 'Rombongan keluarga melarikan diri dari perang di timur. Gerbang masih tertutup.',
    ['Buka gerbang', 'Desa baru tumbuh, kas terpakai.', { rakyat: 8, kas: -45, pangan: -4 }], ['Terima yang sehat saja', 'Sebagian masuk, sebagian menunggu.', { rakyat: 3, pangan: -2 }], ['Tolak rombongan', 'Kas aman, hati rakyat keras.', { rakyat: -6, iman: -3 }], ['Rekrut mereka jadi tentara', 'Pasukan bertambah, desa waswas.', { pasukan: 6, rakyat: -3 }]],
  ['upah-tukang', 'umum', 'rakyat', 'Tukang menuntut upah', 'Tukang batu yang membangun jembatan belum menerima upah penuh.',
    ['Bayar semua upah', 'Tukang bekerja setia.', { rakyat: 5, kas: -45 }], ['Bayar dengan bahan makanan', 'Tukang menerima, lumbung berkurang.', { rakyat: 3, pangan: -8 }], ['Tunda sampai panen', 'Tukang mogok kerja.', { rakyat: -5, kas: 10 }], ['Janjikan gelar kehormatan', 'Tukang bangga, kas tetap.', { rakyat: 2, iman: 2 }]],
  ['jalan-rusak', 'umum', 'rakyat', 'Jalan utama berlubang', 'Jalan ke pelabuhan rusak parah. Kereta pedagang sering terbalik.',
    ['Perbaiki jalan utama', 'Perdagangan lancar, kas terkuras.', { rakyat: 5, kas: 15, pangan: 4 }, 40], ['Tambal lubang terbesar', 'Cukup untuk sementara.', { rakyat: 3 }, 15], ['Serahkan pada desa', 'Desa memperbaiki sendiri.', { rakyat: 4, pasukan: 1 }], ['Tutup jalan sampai tenang', 'Pedagang memutar jauh.', { rakyat: -3, kas: -10 }]],
  ['gudang-desa', 'umum', 'rakyat', 'Gudang desa terbakar', 'Gudang pangan sebuah desa terbakar. Warga kehilangan cadangan musim dingin.',
    ['Kirim bantuan pangan', 'Desa bertahan, lumbung berkurang.', { rakyat: 6, pangan: -10 }], ['Kirim kayu dan paku', 'Desa membangun ulang cepat.', { rakyat: 4, kas: -25 }], ['Biarkan desa mengurus', 'Desa merasa ditinggalkan.', { rakyat: -6 }], ['Pungut sumbangan bangsawan', 'Bangsawan enggan, iman turun.', { rakyat: 3, iman: -2 }]],
  ['pemain-keliling', 'umum', 'rakyat', 'Pemain keliling di kota', 'Grup pemain sandiwara meminta izin tampil di alun-alun.',
    ['Izinkan gratis', 'Warga terhibur.', { rakyat: 6, iman: 2 }], ['Minta mereka bayar sewa', 'Kas kecil, pemain kecewa.', { kas: 15, rakyat: -2 }], ['Bayar mereka untuk istana', 'Pesta istana meriah.', { rakyat: 2, iman: 3, kas: -20 }], ['Tolak', 'Alun-alun tetap sepi.', { rakyat: -2 }]],
  ['harga-roti', 'umum', 'rakyat', 'Harga roti melonjak', 'Toko roti menaikkan harga. Warga miskin mulai kesulitan makan.',
    ['Atur harga roti', 'Roti terjangkau, pembuat roti mengeluh.', { rakyat: 5, kas: -15 }], ['Buka dapur umum', 'Perut terisi, lumbung kosong.', { rakyat: 6, pangan: -10 }], ['Impor gandum murah', 'Roti murah, kas terkuras.', { rakyat: 4, kas: -35 }], ['Biarkan pasar bekerja', 'Warga miskin semakin sulit.', { rakyat: -6, kas: 10 }]],
  ['pernikahan-rakyat', 'umum', 'rakyat', 'Pernikahan agung rakyat', 'Putri kepala desa menikah. Seluruh lembah diundang.',
    ['Hadiri dan beri hadiah', 'Rakyat merasa dihormati.', { rakyat: 6, kas: -20 }], ['Kirim hadiah saja', 'Rakyat tetap senang.', { rakyat: 3, kas: -8 }], ['Jadikan pernikahan kerajaan', 'Iman dan rakyat naik, kas terkuras.', { rakyat: 8, iman: 3, kas: -40 }], ['Abaikan undangan', 'Rakyat sedikit tersinggung.', { rakyat: -3 }]],
  ['pemuda-tani', 'umum', 'rakyat', 'Pemuda enggan bertani', 'Ladang kekurangan tenaga muda. Banyak pemuda pindah ke kota.',
    ['Beri tanah dan benih', 'Pemuda kembali ke ladang.', { pangan: 8, rakyat: 3 }, 25], ['Umumkan wajib tani', 'Ladang terisi, pemuda kesal.', { pangan: 6, rakyat: -5 }], ['Latih mereka jadi tentara', 'Pasukan bertambah.', { pasukan: 5, pangan: -4 }], ['Biarkan mereka pergi', 'Kota ramai, ladang sepi.', { pangan: -6, kas: 10 }]],
  ['sungai-kering', 'umum', 'pangan', 'Sungai mulai kering', 'Debit sungai turun setengah. Sawah di hilir mulai mengering.',
    ['Bangun irigasi', 'Sawah hijau lagi, kas terkuras.', { pangan: 12, rakyat: 4, kas: -55 }], ['Bagi air bergilir', 'Semua desa dapat bagian kecil.', { pangan: -4, rakyat: 3 }], ['Utamakan sawah kerajaan', 'Kas dan pangan aman, desa marah.', { pangan: 8, kas: 20, rakyat: -7 }], ['Beli air dari pegunungan', 'Air cukup, kas terkuras.', { pangan: 5, kas: -45 }]],
  ['gudang-garam', 'umum', 'pangan', 'Garam langka di pasar', 'Garam untuk mengawetkan ikan mulai langka. Harga naik dua kali lipat.',
    ['Beli garam dari selatan', 'Garam cukup, kas menipis.', { pangan: 10, kas: -35 }], ['Atur harga garam', 'Rakyat mampu membeli.', { pangan: 4, rakyat: 3, kas: -10 }], ['Olah garam pantai sendiri', 'Butuh tenaga, hasil melimpah.', { pangan: 12, rakyat: 2 }, 20], ['Biarkan kelangkaan', 'Harga tinggi, rakyat mengeluh.', { pangan: -8, rakyat: -3 }]],
  ['tanam-paksa', 'umum', 'pangan', 'Sisa benih musim dingin', 'Bendahara pangan menghitung sisa benih untuk musim dingin. Jumlahnya tipis.',
    ['Beli benih tambahan', 'Cadangan aman.', { pangan: 16 }, 30], ['Tukar dengan hasil tambang', 'Benih cukup, perak berkurang.', { pangan: 12, kas: -15 }], ['Hemat benih', 'Risiko gagal panen.', { pangan: 4, rakyat: -2 }], ['Minta sumbangan desa', 'Desa memberi dengan berat hati.', { pangan: 8, rakyat: -4 }]],
  ['rumah-terbakar', 'umum', 'rakyat', 'Kebakaran di perkampungan', 'Lima rumah terbakar di pinggir kota. Warga kehilangan tempat tinggal.',
    ['Bangun rumah baru', 'Warga kembali beratap, kas terkuras.', { rakyat: 7, kas: -45 }], ['Buka balai istana', 'Warga sementara menumpang.', { rakyat: 5, pangan: -4 }], ['Minta bangsawan membantu', 'Bantuan datang sedikit.', { rakyat: 3, iman: 2 }], ['Biarkan warga membangun sendiri', 'Warga kecewa pada raja.', { rakyat: -7 }]],
  ['pajak-gagal', 'umum', 'kas', 'Pajak musim dingin gagal', 'Banyak keluarga tak mampu membayar pajak musim dingin.',
    ['Kurangi pajak musim dingin', 'Rakyat lega, kas kurang.', { rakyat: 6, kas: -35 }], ['Beri tempo pembayaran', 'Kas lambat, rakyat berterima kasih.', { rakyat: 4, kas: -15 }], ['Paksa bayar', 'Kas masuk, rakyat menderita.', { kas: 20, rakyat: -7 }], ['Minta bangsawan menutup', 'Bangsawan tak senang.', { kas: 25, iman: -3 }]],
  ['dagang-rempah', 'umum', 'kas', 'Rempah dari pelabuhan', 'Kapal dagang membawa rempah dan kain. Istana berhak membeli lebih dulu.',
    ['Beli rempah untuk dijual', 'Untung besar, kas terpakai.', { kas: 50 }, 35], ['Beli untuk pesta', 'Iman dan rakyat naik.', { iman: 4, rakyat: 3, kas: -25 }], ['Pajaki kapal', 'Kas bertambah, kapten kesal.', { kas: 35, rakyat: -2 }], ['Tolak, pasar sudah cukup', 'Tidak ada perubahan.', { kas: 5 }]],
  ['pengampunan', 'umum', 'umum', 'Permohonan pengampunan', 'Seorang tahanan tua memohon pengampunan. Ia sudah sepuluh tahun di sel istana.',
    ['Ampuni dia', 'Rakyat memuji belas kasih raja.', { rakyat: 5, iman: 2 }], ['Kurangi hukumannya', 'Ia bekerja di ladang kerajaan.', { rakyat: 2, pangan: 3 }], ['Tolak permohonan', 'Hukum tetap tegak.', { kas: 5 }], ['Suruh ia mengabdi di kuil', 'Pendeta menerima, rakyat netral.', { iman: 4 }]],
  ['pesta-istana', 'umum', 'umum', 'Pesta bangsawan di istana', 'Bangsawan meminta pesta mewah untuk merayakan ulang tahun raja.',
    ['Adakan pesta mewah', 'Bangsawan senang, kas terkuras.', { iman: 4, kas: -60, rakyat: -3 }], ['Pesta sederhana', 'Cukup untuk menjaga hubungan.', { iman: 2, kas: -25 }], ['Arahkan dana ke desa', 'Rakyat memuji, bangsawan tersinggung.', { rakyat: 7, iman: -2 }], ['Batalkan pesta', 'Bangsawan kecewa.', { iman: -4 }]],
  ['penyair-istana', 'umum', 'umum', 'Penyair istana wafat', 'Penyair istana yang mencatat sejarah kerajaan telah wafat.',
    ['Cari pengganti terbaik', 'Kronik kerajaan berlanjut.', { iman: 4, kas: -20 }], ['Minta pendeta menulis', 'Kronik ditulis ulang dengan gaya suci.', { iman: 6 }], ['Biarkan rakyat bercerita', 'Kisah tersebar dari mulut ke mulut.', { rakyat: 5, iman: 2 }], ['Jual buku lamanya', 'Kas bertambah, sejarah hilang.', { kas: 30, iman: -5 }]],
  ['pasar-malam', 'umum', 'kas', 'Pasar malam di gerbang', 'Pedagang ingin membuka pasar malam di luar gerbang kota.',
    ['Izinkan dengan pajak', 'Kas bertambah, kota hidup.', { kas: 30, rakyat: 3 }], ['Izinkan gratis', 'Rakyat senang, kas tetap.', { rakyat: 6 }], ['Tolak, keamanan sulit', 'Kas aman, rakyat bosan.', { rakyat: -2 }], ['Bangun sendiri', 'Kas terpakai, untung berlanjut.', { kas: 10, rakyat: 4 }, 20]],
  ['jembatan-batu', 'umum', 'umum', 'Jembatan batu roboh', 'Jembatan batu di utara roboh diterjang banjir. Dua desa terputus.',
    ['Bangun jembatan baru', 'Desa terhubung lagi, kas terkuras.', { rakyat: 6, kas: -55 }, 10], ['Buat jembatan kayu darurat', 'Cukup untuk musim ini.', { rakyat: 3, pangan: -3 }, 15], ['Minta desa bergotong royong', 'Desa membangun sendiri.', { rakyat: 4, pangan: 2 }], ['Biarkan arus membawa pergi', 'Desa makin terisolasi.', { rakyat: -6, pangan: -4 }]],
  ['pengungsi-kota', 'umum', 'umum', 'Warga kota menolak pendatang', 'Pedagang kota menolak pendatang baru dari desa yang terlantar.',
    ['Lindungi pendatang', 'Pendatang berterima kasih, kota kesal.', { rakyat: 2, iman: 2, kas: -10 }], ['Cari tempat di luar kota', 'Kedua pihak tenang.', { rakyat: 2, pangan: 3 }], ['Usir pendatang', 'Kota tenang, nurani tersinggung.', { rakyat: -4, iman: -4 }], ['Berdayakan mereka di ladang', 'Ladang kembali hidup.', { pangan: 8, rakyat: 2 }]],
  ['pahlawan-perang', 'umum', 'umum', 'Pahlawan perang pulang', 'Seorang pahlawan perang kembali ke kampung dengan banyak pengikut.',
    ['Beri tanah dan rumah', 'Pahlawan setia, kas terkuras.', { pasukan: 4, rakyat: 4, kas: -30 }], ['Angkat jadi perwira', 'Pasukan makin kuat.', { pasukan: 6 }], ['Abaikan saja', 'Pahlawan kecewa.', { pasukan: -3, rakyat: -2 }], ['Suruh ia menjaga kuil', 'Iman naik, pasukan kecewa.', { iman: 5, pasukan: -2 }]],
  ['gerbang-baru', 'umum', 'umum', 'Gerbang kota perlu diperlebar', 'Pedagang mengeluh gerbang kota terlalu sempit untuk kereta besar.',
    ['Perlebar gerbang', 'Perdagangan lancar, kas terpakai.', { kas: 20, rakyat: 3 }, 30], ['Buka gerbang samping', 'Cukup untuk kereta kecil.', { rakyat: 2 }, 10], ['Bangun gerbang kedua', 'Kota makin megah.', { iman: 3, kas: 15 }, 45], ['Biarkan seperti apa adanya', 'Keluhan berlanjut.', { kas: -5, rakyat: -2 }]],
  ['gudang-pajak', 'umum', 'kas', 'Simpanan pajak di lemari', 'Bendahara melaporkan sebagian pajak tersimpan di lemari pribadi pejabat.',
    ['Sita dan hukum pejabat', 'Kas kembali, pejabat gemetar.', { kas: 50, iman: -2, rakyat: 2 }], ['Minta dikembalikan diam-diam', 'Kas kembali, pejabat berutang budi.', { kas: 35, iman: -3 }], ['Pecat pejabat itu', 'Bersih, tetapi kas tak kembali.', { iman: 3, rakyat: 2 }], ['Biarkan, nanti ketahuan', 'Korupsi makin menjadi.', { kas: -15, iman: -4 }]],
  ['musim-damai', 'umum', 'umum', 'Musim semi yang damai', 'Tidak ada kabar buruk dari perbatasan. Rakyat menikmati musim semi.',
    ['Rayakan dengan pasar rakyat', 'Rakyat bergembira.', { rakyat: 6, kas: -15 }], ['Kumpulkan cadangan pajak', 'Kas bertambah, rakyat kecil kecewa.', { kas: 35, rakyat: -2 }], ['Latih pasukan lebih keras', 'Pasukan kuat, rakyat lelah.', { pasukan: 5, rakyat: -2 }], ['Biarkan rakyat beristirahat', 'Rakyat pulih sendiri.', { rakyat: 4, iman: 2 }]],
  ['ahli-waris-lahir', 'umum', 'umum', 'Kabar kelahiran di istana', 'Keluarga raja menyambut kelahiran seorang anak. Seluruh kota menunggu pengumuman.',
    ['Umumkan dengan pesta', 'Rakyat bersuka cita.', { rakyat: 6, iman: 2, kas: -25 }], ['Bagikan sedekah', 'Rakyat miskin terbantu.', { rakyat: 5, iman: 3, kas: -15 }], ['Umumkan singkat saja', 'Kabar tersebar pelan.', { rakyat: 2 }], ['Langsung umumkan ahli waris', 'Takhta tenang, bangsawan berbisik.', { iman: 3, rakyat: 2 }]],
  ['utusan-asing', 'umum', 'umum', 'Utusan dari negeri asing', 'Utusan membawa rempah, sutra, dan tawaran aliansi yang terdengar terlalu manis.',
    ['Terima aliansi', 'Perdagangan lancar, pengaruh asing masuk.', { kas: 60, iman: -4, pasukan: 2 }], ['Tolak dengan hormat', 'Raja menjaga kemandirian.', { iman: 4, rakyat: 2 }], ['Minta upeti lebih dulu', 'Mereka tersinggung, kas tetap naik.', { kas: 35, iman: -2, pasukan: -2 }], ['Tahan utusannya', 'Rumor perang mulai terdengar.', { pasukan: 4, rakyat: -4, iman: -3 }]],
  ['bangsawan-ingkar', 'umum', 'umum', 'Tuan tanah menolak pajak', 'Tiga bangsawan menahan upeti. Mereka mengaku tanahnya milik leluhur.',
    ['Rebut tanah mereka', 'Kas bertambah, bangsawan bermusuhan.', { kas: 60, iman: -4, rakyat: 2 }], ['Negosiasi ulang', 'Upeti kecil tetap mengalir.', { kas: 30, rakyat: 2 }], ['Nikahkan putra dengan putri mereka', 'Ikatan baru, warisan makin rumit.', { kas: 20, iman: 4 }], ['Abaikan', 'Bangsawan makin berani.', { kas: -20, rakyat: -3 }]],
  ['skriptorium', 'umum', 'iman', 'Usul skriptorium', 'Pendeta muda ingin menyalin kitab untuk desa. Ia butuh kertas, tinta, dan ruang.',
    ['Dirikan skriptorium', 'Desa belajar membaca, kas terkuras.', { iman: 8, rakyat: 4, kas: -45 }], ['Sumbang kertas saja', 'Usaha kecil tetap berjalan.', { iman: 4, kas: -15 }], ['Minta pendeta bekerja di ladang', 'Pangan naik, iman turun.', { pangan: 6, iman: -5 }], ['Tolak usul', 'Pendeta menyimpan kecewa.', { iman: -3 }]],
  ['wabah-sapi', 'umum', 'pangan', 'Wabah pada ternak', 'Sapi di tiga desa jatuh sakit. Tabib desa meminta keputusan cepat sebelum menyebar.',
    ['Karantina ternak', 'Wabah terhenti, sebagian daging hilang.', { pangan: -8, rakyat: -2 }], ['Beli obat dari kota', 'Ternak pulih, kas berkurang.', { pangan: 6, rakyat: 3, kas: -50 }], ['Sembelih semua ternak sakit', 'Daging dibagi, wabah padam.', { pangan: 10, rakyat: -4 }], ['Doa bersama di kuil', 'Rakyat tenang, ternak tetap sakit.', { iman: 6, pangan: -12 }]],
  ['krisis-kas', 'krisis', 'kas', 'Kas kerajaan kosong', 'Peti kas tinggal debu. Upah, kayu, dan upeti tidak bisa dibayar minggu ini.',
    ['Pinjam dari bank kuil', 'Kas kembali, bunga menumpuk.', { kas: 120, utang: 90 }], ['Jual perhiasan takhta', 'Kas cukup, iman rakyat retak.', { kas: 85, iman: -6 }], ['Pajak darurat', 'Kas terisi, rakyat marah.', { kas: 70, rakyat: -10 }], ['Kosongkan gudang', 'Pangan terjual murah, rakyat waswas.', { kas: 45, pangan: -18 }]],
  ['krisis-kas-lanjut', 'krisis', 'kas', 'Kas masih kosong', 'Bendahara datang lagi dengan wajah pucat. Tanpa uang, kerajaan berhenti bernapas.',
    ['Pinjam lagi', 'Utang menumpuk seperti salju.', { kas: 90, utang: 80 }], ['Lepas tanah perbatasan', 'Kas masuk, wilayah menyusut.', { kas: 70, pasukan: -5, rakyat: -4 }], ['Jual gelar bangsawan', 'Kas terisi, istana penuh orang baru.', { kas: 60, iman: -5 }], ['Serahkan kas pada rakyat', 'Kas kecil, rakyat percaya.', { kas: 25, rakyat: 8 }]],
  ['warisan-pendidikan', 'warisan', 'umum', 'Pendidikan ahli waris', 'Ahli waris tumbuh cepat. Guru istana menanyakan jalan hidup yang dipilihnya.',
    ['Latih ilmu pemerintahan', 'Calon raja paham pajak dan rakyat.', { iman: 3, rakyat: 3, kas: -20 }], ['Latih pedang dan kuda', 'Calon raja disegani pasukan.', { pasukan: 6, kas: -20 }], ['Kirim ke kuil', 'Calon raja dekat dengan rakyat kecil.', { iman: 7, rakyat: 2 }], ['Biarkan ia memilih', 'Ia belajar dari jalan sendiri.', { rakyat: 4, kas: 10 }]],
  ['warisan-pernikahan', 'warisan', 'umum', 'Lamaran dari selatan', 'Raja muda selatan melamar ahli waris. Perjanjian damai ikut dalam mahar.',
    ['Terima lamaran', 'Damai di selatan, kas bertambah.', { kas: 55, iman: 3, pasukan: 2 }], ['Tunda sampai panen', 'Kedua pihak menunggu, takhta tenang.', { rakyat: 3 }], ['Tolak lamaran', 'Kebanggaan terjaga, tetangga tersinggung.', { iman: 4, pasukan: -2 }], ['Cari pasangan lain', 'Pilihan lebih bebas, kas terpakai.', { rakyat: 5, kas: -25 }]],

];

const EVENT_LIST: readonly GameEvent[] = ROWS.map(build);

export const EVENTS: readonly GameEvent[] = EVENT_LIST;
export const GENERAL: readonly GameEvent[] = EVENT_LIST.filter((event) => event.kind === 'umum');
export const CRISIS: readonly GameEvent[] = EVENT_LIST.filter((event) => event.kind === 'krisis');
export const HEIR_EVENTS: readonly GameEvent[] = EVENT_LIST.filter((event) => event.kind === 'warisan');

export function eventById(id: string): GameEvent | undefined {
  return EVENTS.find((event) => event.id === id);
}
