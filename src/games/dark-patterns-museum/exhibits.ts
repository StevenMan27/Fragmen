// Konten kuratorial Museum Gelap: 18 ruang pameran, masing-masing tiga kalimat penjelasan,
// satu contoh interaktif (selalu berlabel Contoh), satu pelajaran, dan satu kuis.
import type { Exhibit } from './types';

export const EXHIBITS = [
  {
    id: 'iklan-palsu',
    name: 'Iklan berpura-pura',
    example: 'button',
    description:
      'Tombol besar berwarna paling mencolok sering kali bukan tombol yang kamu cari. Ia hanya iklan atau tautan sponsor yang ditempel di dekat tombol asli. Desain seperti ini membuat matamu mengira sedang mengonfirmasi sesuatu, padahal kamu membuka halaman lain.',
    exampleLabel: 'Toko Contoh: tombol mencolok di sebelah tombol asli.',
    lesson: 'Cari tombol dengan kata kerja yang jelas dan warna yang konsisten, bukan yang paling mencolok.',
    quiz: {
      question: 'Apa ciri utama iklan yang berpura-pura menjadi tombol?',
      options: ['Warnanya paling mencolok dan letaknya di posisi tombol utama', 'Tulisan kecil di kaki halaman', 'Gambar produk yang terlalu besar'],
      answer: 0,
      why: 'Iklan seperti ini meniru bentuk, warna, dan posisi tombol asli agar diklik tanpa sadar.',
    },
  },
  {
    id: 'konfirmasi-palsu',
    name: 'Konfirmasi palsu',
    example: 'modal',
    description:
      'Muncul kotak yang seolah bertanya, tetapi kedua pilihannya sama-sama menyetujui. Tombol penolak diberi tulisan samar atau malah tidak ada. Kamu merasa sudah memilih, padahal tidak punya jalan keluar yang jujur.',
    exampleLabel: 'Contoh dialog: dua tombol, keduanya berbunyi setuju.',
    lesson: 'Jika tidak ada tombol untuk menolak dengan jelas, anggap persetujuan itu tidak sah.',
    quiz: {
      question: 'Mengapa dialog dengan dua tombol setuju disebut konfirmasi palsu?',
      options: ['Karena tulisannya terlalu panjang', 'Karena tidak ada pilihan yang benar-benar menolak', 'Karena warnanya kurang kontras'],
      answer: 1,
      why: 'Tanpa pilihan menolak yang setara, pengguna tidak pernah benar-benar setuju.',
    },
  },
  {
    id: 'hitung-mundur-palsu',
    name: 'Hitung mundur palsu',
    example: 'countdown',
    description:
      'Jam berdetak turun seolah penawaran akan habis dalam hitungan menit. Begitu mencapai nol, angka itu kembali dari awal saat halaman dimuat ulang. Tenggatnya hanya hiasan untuk membuatmu buru-buru memutuskan.',
    exampleLabel: 'Contoh penghitung: waktu habis, lalu kembali ke angka awal.',
    lesson: 'Tenggat yang muncul kembali setelah habis bukan tenggat, melainkan tekanan.',
    quiz: {
      question: 'Apa cara paling sederhana memeriksa hitung mundur yang mencurigakan?',
      options: ['Melihat apakah angkanya besar', 'Memuat ulang halaman dan melihat apakah waktunya kembali penuh', 'Menunggu sampai warnanya berubah'],
      answer: 1,
      why: 'Tenggat asli tidak akan berulang hanya karena halaman dimuat ulang.',
    },
  },
  {
    id: 'langganan-tersembunyi',
    name: 'Langganan tersembunyi',
    example: 'newsletter',
    description:
      'Saat mendaftar atau membeli, kotak centang berlangganan sudah terisi lebih dulu. Tulisan penjelasannya kecil dan letaknya jauh dari tombol utama. Kamu baru sadar ditagih bulanan setelah email tagihan pertama datang.',
    exampleLabel: 'Contoh formulir: kotak langganan sudah tercentang sejak awal.',
    lesson: 'Centang yang menyala tanpa kamu minta adalah persetujuan yang diambil, bukan diberikan.',
    quiz: {
      question: 'Kapan kotak centang berlangganan menjadi langganan tersembunyi?',
      options: ['Saat kotak itu terisi lebih dulu dan tersembunyi dari perhatian', 'Saat harganya terlalu murah', 'Saat formulirnya berbahasa asing'],
      answer: 0,
      why: 'Persetujuan yang dipilihkan untukmu tanpa disadari bukan persetujuan.',
    },
  },
  {
    id: 'cookie-menyusahkan',
    name: 'Cookie yang menyusahkan',
    example: 'cookie',
    description:
      'Tombol Setujui semuanya besar dan paling menonjol, sedangkan pilihan menolak disembunyikan di balik lapisan menu. Bahkan setelah menolak, spanduknya muncul lagi di setiap halaman. Kamu lelah lalu menyerah dan menekan tombol besar itu.',
    exampleLabel: 'Contoh spanduk cookie: tombol terima mudah, tombol tolak berlapis.',
    lesson: 'Penolakan yang membutuhkan lebih banyak klik daripada persetujuan adalah pilihan yang berat sebelah.',
    quiz: {
      question: 'Apa yang membuat spanduk cookie disebut menyusahkan?',
      options: ['Karena bahasanya sulit', 'Karena menolak harus melalui lebih banyak langkah daripada menyetujui', 'Karena warnanya mencolok'],
      answer: 1,
      why: 'Ketika menolak butuh tiga klik dan menyetujui cukup satu, desainnya memihak persetujuan.',
    },
  },
  {
    id: 'tombol-kabur',
    name: 'Tombol yang kabur',
    example: 'button',
    description:
      'Tombol untuk keluar, berhenti, atau membatalkan dibuat pudar, kecil, dan bergeser saat didekati. Sebaliknya tombol yang menguntungkan layanan dibuat besar dan selalu di depan. Kamu jadi mengira tidak ada pilihan lain.',
    exampleLabel: 'Contoh pendaftaran: tombol Batal mengecil dan bergeser saat didekati.',
    lesson: 'Pilihan yang sengaja dibuat sulit ditemukan tetap sebuah pilihan, dan itu tanda desain yang tidak jujur.',
    quiz: {
      question: 'Apa yang dilakukan tombol kabur terhadap pilihan yang tidak disukai pembuatnya?',
      options: ['Membuatnya lebih mudah dibaca', 'Membuatnya kecil, pudar, atau menghindar saat didekati', 'Menghapusnya sepenuhnya dari hukum'],
      answer: 1,
      why: 'Tombol kabur tetap ada, hanya dibuat sulit dijangkau agar kamu menyerah.',
    },
  },
  {
    id: 'biaya-tersembunyi',
    name: 'Biaya tersembunyi',
    example: 'button',
    description:
      'Harga yang dipajang terlihat murah, tetapi biaya layanan, ongkir, dan pajak baru muncul di langkah terakhir. Kamu sudah terlanjur mengisi data dan merasa sayang untuk membatalkan. Angka di layar akhir bisa jauh lebih besar daripada yang pertama kamu lihat.',
    exampleLabel: 'Contoh kasir: total di layar akhir bertambah setelah kamu menekan lanjut.',
    lesson: 'Harga yang jujur memuat semua biaya sejak awal, bukan di kejutan terakhir.',
    quiz: {
      question: 'Kapan biaya tersembunyi paling merugikan?',
      options: ['Saat muncul di halaman depan', 'Saat baru muncul setelah kamu merasa berkomitmen', 'Saat ditulis dengan huruf besar'],
      answer: 1,
      why: 'Kejutan di akhir memanfaatkan rasa sayang membuang usaha yang sudah dilakukan.',
    },
  },
  {
    id: 'batal-yang-menipu',
    name: 'Batal yang menipu',
    example: 'modal',
    description:
      'Tombol batal tetap terlihat, tetapi menekannya tidak membatalkan apa pun. Ia mungkin menutup dialog, lalu diam-diam mengaktifkan pilihan yang tadi kamu tolak. Kamu merasa sudah menolak, padahal persetujuanmu baru saja dicatat.',
    exampleLabel: 'Contoh dialog: menekan Batal justru mengaktifkan paket berbayar.',
    lesson: 'Setelah menekan batal, periksa apakah keputusanmu benar-benar berubah.',
    quiz: {
      question: 'Apa yang membuat tombol batal menipu?',
      options: ['Tulisannya salah ketik', 'Menekannya tidak mengubah apa pun atau malah menyetujui', 'Letaknya terlalu di kiri'],
      answer: 1,
      why: 'Tombol batal palsu memberi rasa aman tanpa memberi kendali.',
    },
  },
  {
    id: 'tawaran-tenggat',
    name: 'Tawaran tenggat',
    example: 'countdown',
    description:
      'Sebuah penawaran dikemas seolah hanya berlaku sekali seumur hidup. Ada jam, ada suara detak, dan ada peringatan bahwa kursi hampir habis. Padahal tawaran yang sama sudah muncul berkali-kali di kunjungan sebelumnya.',
    exampleLabel: 'Contoh penawaran: satu kursi tersisa, lalu penawaran yang sama muncul lagi.',
    lesson: 'Tawaran yang selalu kembali bukan kesempatan langka, melainkan jadwal tetap.',
    quiz: {
      question: 'Apa yang perlu dicurigai dari tawaran tenggat?',
      options: ['Harganya yang murah', 'Sensasi terburu-buru yang datang dari desain, bukan dari kenyataan', 'Fontnya yang kecil'],
      answer: 1,
      why: 'Tenggat buatan bekerja dengan mematikan waktu berpikir tenang.',
    },
  },
  {
    id: 'tawaran-bertingkat',
    name: 'Tawaran bertingkat',
    example: 'countdown',
    description:
      'Kamu menolak satu penawaran, lalu muncul penawaran kedua yang lebih kecil. Menolak lagi, muncul ketiga dengan diskon tambahan. Setiap penolakan dihargai dengan godaan baru sampai kamu merasa tidak enak untuk terus menolak.',
    exampleLabel: 'Contoh penawaran: setiap penolakan memunculkan harga yang lebih murah.',
    lesson: 'Kamu berhak menolak berkali-kali tanpa harus membeli untuk mengakhiri tawaran.',
    quiz: {
      question: 'Mengapa tawaran bertingkat bisa membuat orang menyerah?',
      options: ['Karena harganya selalu naik', 'Karena setiap penolakan memunculkan godaan baru', 'Karena tombolnya rusak'],
      answer: 1,
      why: 'Penolakan berulang menguras perhatian dan menimbulkan rasa tidak enak.',
    },
  },
  {
    id: 'iklan-samar',
    name: 'Iklan samar',
    example: 'button',
    description:
      'Modul berbayar diberi judul Artikel pilihan atau Konten sponsor dengan huruf yang nyaris sama dengan berita asli. Tidak ada garis pemisah, tidak ada label yang jelas. Pembaca mengira sedang menerima informasi netral, padahal itu iklan.',
    exampleLabel: 'Contoh laman berita: satu kartu berbayar menyamar di antara berita sungguhan.',
    lesson: 'Label sponsor harus terlihat sebelum kamu membaca isinya, bukan sesudahnya.',
    quiz: {
      question: 'Apa bahaya iklan samar?',
      options: ['Iklannya menjadi terlalu mahal', 'Pembaca mengira iklan sebagai informasi netral', 'Halamannya menjadi lebih lambat'],
      answer: 1,
      why: 'Ketika batas antara iklan dan berita hilang, penilaianmu ikut keliru.',
    },
  },
  {
    id: 'notifikasi-memaksa',
    name: 'Notifikasi memaksa',
    example: 'modal',
    description:
      'Laman meminta izin notifikasi sebelum kamu sempat membaca apa pun. Pilihan nanti tidak tersedia, hanya izinkan sekarang atau izinkan nanti. Izin yang seharusnya opsional berubah menjadi syarat untuk masuk.',
    exampleLabel: 'Contoh dialog izin: tidak ada tombol untuk menolak.',
    lesson: 'Izin yang tidak bisa ditolak bukan izin, dan kamu boleh menutupnya tanpa rasa bersalah.',
    quiz: {
      question: 'Apa yang salah dari dialog izin yang hanya punya pilihan mengizinkan?',
      options: ['Warnanya terlalu cerah', 'Tidak ada pilihan menolak yang setara', 'Izinnya diminta terlalu cepat'],
      answer: 1,
      why: 'Izin yang tulus selalu menyediakan jawaban tidak yang sama mudahnya.',
    },
  },
  {
    id: 'kelangkaan-buatan',
    name: 'Kelangkaan buatan',
    example: 'modal',
    description:
      'Laman menampilkan jumlah tiket tersisa atau jumlah orang yang sedang melihat barang ini. Angka itu berubah cepat tanpa alasan yang bisa kamu periksa. Rasa takut kehilangan mendorongmu membeli sebelum sempat bertanya.',
    exampleLabel: 'Contoh halaman produk: sisa dua kursi dan dua belas orang sedang melihat, angka berubah-ubah.',
    lesson: 'Angka keramaian dan stok yang berubah sendiri adalah tekanan, bukan bukti.',
    quiz: {
      question: 'Mengapa angka kelangkaan yang berubah cepat patut dicurigai?',
      options: ['Karena tidak bisa diverifikasi oleh pembeli', 'Karena angkanya terlalu kecil', 'Karena tertulis dengan warna merah'],
      answer: 0,
      why: 'Klaim kelangkaan yang tidak bisa kamu periksa dirancang untuk memicu rasa takut kehilangan.',
    },
  },
  {
    id: 'gulir-tak-berujung',
    name: 'Gulir tanpa ujung',
    example: 'button',
    description:
      'Halaman tidak pernah punya akhir yang jelas. Begitu kamu mendekati bawah, konten baru dimuat otomatis tanpa tombol berhenti. Kamu kehilangan titik untuk berhenti dan terus menggulir jauh lebih lama dari niat awal.',
    exampleLabel: 'Contoh laman: konten baru terus dimuat setiap kali kamu mendekati bawah.',
    lesson: 'Halaman yang tidak punya akhir membuatmu tidak pernah merasa cukup untuk berhenti.',
    quiz: {
      question: 'Apa yang hilang pada gulir tanpa ujung?',
      options: ['Warna halaman', 'Titik berhenti yang jelas bagi pengguna', 'Judul artikel'],
      answer: 1,
      why: 'Tanpa akhir yang terlihat, otak tidak pernah mendapat sinyal untuk berhenti.',
    },
  },
  {
    id: 'grup-dipaksa',
    name: 'Grup dipaksa',
    example: 'newsletter',
    description:
      'Pendaftaran akun otomatis memasukkanmu ke grup, buletin, atau komunitas yang tidak kamu pilih. Keluar dari grup itu butuh langkah terpisah yang tidak dijelaskan. Kamu dibanjiri pesan dari orang asing sejak hari pertama.',
    exampleLabel: 'Contoh pendaftaran: akun baru langsung masuk tiga grup bawaan.',
    lesson: 'Keanggotaan bawaan yang tidak kamu pilih adalah langganan yang menyamar sebagai fitur.',
    quiz: {
      question: 'Apa ciri grup dipaksa?',
      options: ['Kamu dimasukkan otomatis dan keluar butuh langkah tambahan', 'Grupnya terlalu ramai', 'Namanya sulit diingat'],
      answer: 0,
      why: 'Memasukkan otomatis lalu mempersulit keluar adalah pola yang sama dengan langganan tersembunyi.',
    },
  },
  {
    id: 'harga-palsu',
    name: 'Harga coret palsu',
    example: 'countdown',
    description:
      'Harga asli dicoret dengan angka yang tidak pernah benar-benar dijual. Diskon besar terlihat meyakinkan, padahal harga diskon itu adalah harga normalnya. Kamu merasa beruntung, lalu membeli lebih cepat dari biasanya.',
    exampleLabel: 'Contoh label harga: harga coret sembilan ratus ribu, harga diskon selalu sama.',
    lesson: 'Bandingkan dengan harga di tempat lain, bukan dengan angka coret di label yang sama.',
    quiz: {
      question: 'Apa yang membuat harga coret disebut palsu?',
      options: ['Angkanya terlalu besar', 'Harga aslinya tidak pernah benar-benar dipasarkan', 'Tulisannya miring'],
      answer: 1,
      why: 'Diskon palsu membandingkan harga dengan angka yang tidak pernah nyata.',
    },
  },
  {
    id: 'persetujuan-berlapis',
    name: 'Persetujuan berlapis',
    example: 'cookie',
    description:
      'Satu tombol setuju mengizinkan semua jenis pelacakan sekaligus. Untuk memilih satu per satu, kamu harus membuka beberapa lapisan menu dan mematikan banyak sakelar. Kelelahan membuatmu menekan tombol besar itu saja.',
    exampleLabel: 'Contoh persetujuan: tombol terima semua di depan, penolakan di balik tiga lapisan.',
    lesson: 'Persetujuan yang baik memisahkan setiap tujuan dan memberi tombol tolak yang setara.',
    quiz: {
      question: 'Mengapa persetujuan berlapis melelahkan?',
      options: ['Karena harus mematikan banyak sakelar di balik lapisan menu', 'Karena tombolnya berwarna gelap', 'Karena ada terlalu banyak bahasa'],
      answer: 0,
      why: 'Semakin banyak langkah untuk menolak, semakin besar peluang pengguna menyerah.',
    },
  },
  {
    id: 'hapus-akun-susah',
    name: 'Hapus akun yang susah',
    example: 'cookie',
    description:
      'Membuat akun cukup satu klik, tetapi menghapusnya harus lewat halaman bantuan dan formulir manual. Setiap langkah menawarkan diskon atau jeda sementara agar kamu tetap tinggal. Akhirnya banyak orang memilih membiarkan akunnya menggantung.',
    exampleLabel: 'Contoh pengaturan: tombol hapus akun terkubur dan dihalangi tawaran.',
    lesson: 'Hak untuk pergi harus semudah hak untuk bergabung.',
    quiz: {
      question: 'Apa tanda akun sulit dihapus?',
      options: ['Tombol daftar dan tombol hapus sama mudahnya', 'Menghapus akun butuh lebih banyak langkah daripada mendaftar', 'Halaman pengaturan berwarna putih'],
      answer: 1,
      why: 'Ketidakseimbangan usaha antara mendaftar dan keluar adalah pola desain yang merugikan.',
    },
  },
] as const satisfies readonly [Exhibit, ...Exhibit[]];

export const TOTAL_ROOMS = EXHIBITS.length;

// Sayap pameran mengikuti urutan ruang, bukan data, agar konten tetap ringkas.
const WINGS = ['Sayap Tipuan', 'Sayap Tekanan', 'Sayap Jebakan'] as const;

export function wingAt(index: number): string {
  const safe = Math.min(Math.max(Math.trunc(index), 0), TOTAL_ROOMS - 1);
  return WINGS[Math.min(2, Math.floor((safe * 3) / TOTAL_ROOMS))] ?? WINGS[0];
}

export function exhibitAt(index: number): Exhibit {
  const safe = Math.min(Math.max(Math.trunc(index), 0), TOTAL_ROOMS - 1);
  return EXHIBITS[safe] ?? EXHIBITS[0];
}