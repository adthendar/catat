# Catet!

MVP lokal untuk pencatatan keuangan pribadi dan keluarga. Buka [halaman pengenalan](http://127.0.0.1:54800) atau langsung [masuk ke aplikasi](http://127.0.0.1:54800/app) dan daftar dengan email dan nama panggilan. Gunakan data uji. File Catet.html adalah prototipe lama dan tidak terhubung ke server.

## Menjalankan di Windows

Dari direktori proyek dengan Node.js 24 dan Kiri yang sudah aktif, jalankan perintah berikut.

```powershell
.\scripts\start.ps1
docker --context kiri compose ps -a
```

Skrip membuat .env jika belum ada. Simpan .env bersama cadangan lokal terpisah dari Git. Jangan ganti kredensial pada volume aktif tanpa merotasi akun MySQL. Migrasi selesai dengan status Exited (0). Untuk menghentikan layanan gunakan `docker --context kiri compose stop`. Untuk menjalankan ulang gunakan `docker --context kiri compose start db api web backup`. Volume catet_mysql menyimpan database.

## Alur pertama

1. Buat dompet dari Beranda. Pilih Bank, E-money atau Tunai dan masukkan saldo awal. Nama bebas seperti BCA, Flazz atau GoPay. Bank dan e-money dicatat manual.
2. Tekan tombol tambah untuk mencatat pemasukan atau pengeluaran. Di Insight, pilih bulan lalu ketuk kategori untuk melihat bagian pengeluarannya pada diagram cincin. Untuk top up, pilih Transfer lalu Dompet sendiri. Hanya biaya admin yang masuk pengeluaran. Untuk mencatat kiriman ke seseorang, pilih Ke orang lain dan isi nama penerima. Nominal dan biaya admin tercatat terpisah. Catet tidak mengirim uang.
3. Pilih Keluarga, buat ruang bersama, lalu buat kode undangan. Pasangan mendaftar di profil browser lain atau HP dan memasukkan kode dalam waktu 15 menit. Satu kode untuk satu kali pakai. Kode baru menggantikan kode lama. Pemilik ruang baru dapat mengatur akses pencatat atau pembaca dan mencabut keanggotaan. Pilih Pribadi untuk kembali.
4. Di Tabungan buat tujuan terpisah untuk HP, sekolah dan kuliah. Dana yang disisihkan tetap ada dalam dompet, tetapi tidak bisa dibelanjakan langsung. Pilih Pakai untuk mencatat pengeluaran atau Tarik untuk melepaskan alokasi.
5. Di Titip Bayar isi nama penitip, keperluan, target, cicilan harian dan tanggal. Catat setiap setoran manual. Pada atau setelah jatuh tempo pilih Bayar dengan nama penerima atau Serahkan ke penitip. Bisa sebagian sesuai uang yang tersedia. Tidak ada pemindahan uang nyata.

Ketuk kartu di Dompet, Tabungan atau Titip Bayar untuk membuka rincian dan tindakan. Ketuk lagi untuk menutup. Dompet bersaldo nol yang punya riwayat bisa diarsipkan. Buka Arsip dompet di bawah kartu aktif untuk melihat riwayat atau memilih Pulihkan.

## Android

Flutter lokal tersedia di D:\CatetSDK\flutter. APK debug menggunakan koneksi USB lokal ke komputer. Setelah USB debugging diaktifkan dan perangkat menyetujui akses ADB, jalankan dari root proyek.

```powershell
$env:Path = "D:\CatetSDK\flutter\bin;$env:Path"
Push-Location apps/mobile
flutter pub get
flutter build apk --debug
Pop-Location
.\scripts\android.ps1
```

Skrip memasang APK debug dan membuat ADB reverse ke port 54801. Jika USB tersambung ulang, jalankan kembali ADB reverse atau skrip. Untuk beberapa HP gunakan parameter -Serial. APK debug hanya untuk pengujian lokal. Untuk server lain build ulang dengan `--dart-define=API_URL=https://domain-api-anda` setelah server HTTPS tersedia. Aplikasi mobile memerlukan koneksi saat login pertama. Saat offline, periksa antrean untuk membedakan estimasi lokal dan saldo yang sudah dikonfirmasi server. Buka antrean untuk memeriksa catatan yang belum tersinkron. Pilih ruang yang memiliki antrean dan sambungkan kembali. Aksi yang ditolak perlu diperiksa atau dibatalkan sebelum mengirim ulang input yang benar.

## Struktur dan verifikasi

- apps/web berisi Next.js, TypeScript, Motion dan desain Ciko. Web memakai cookie HTTP-only, REST lewat /api dan Socket.IO untuk notifikasi perubahan.
- apps/api berisi API NestJS dan aturan ledger. MySQL 8.4 hanya di jaringan Compose. Prisma menerapkan migrasi. GET /health memeriksa tabel Space.
- apps/mobile berisi Flutter, SQLite melalui sqflite, serta penyimpanan token terpisah lewat flutter_secure_storage. Sinkronisasi ruang aktif setiap 25 detik saat layar utama aktif atau lewat refresh.
- tests memuat skenario API, Socket.IO dan browser. Pengujian integrasi membuat akun acak dengan domain example.test di database lokal dan tidak menghapus data lama.

```powershell
npm ci
npx prisma generate
npm test
node tests/web.mjs
node tests/family.mjs
node tests/forms.mjs
node tests/insight-archive.mjs
node tests/reports.mjs
node tests/cards.mjs
node tests/planner.mjs
node tests/calendar.mjs
node tests/theme.mjs
Push-Location apps/mobile
flutter analyze
flutter test
Pop-Location
```

Gunakan Edge untuk tes browser. Lihat [arsitektur](docs/architecture.md) serta [backlog](backlog/README.md) untuk batasan dan pekerjaan lanjutan.

## Form dan logo

Form web memakai Mantine dan kalender Indonesia. Di web dan Android, pilih bank atau e-money saat menambah dompet, atau isi nama sendiri dan unggah PNG, JPG atau WebP maksimal 2 MB. Aplikasi memperkecil logo sebelum dikirim. Logo dompet bersama terlihat oleh seluruh anggota ruang. Di Catet baru, pilih Pengeluaran atau Pemasukan lalu Buat kategori. Kategori tersimpan dalam ruang aktif dan langsung dipilih.

Koleksi SVG berasal dari [idn-finlogos 2.5.0](https://github.com/hafidznoor/idn-finlogos) oleh Hafidz Noor Fauzi. Lisensi [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/). Perubahan hanya berupa penambahan namespace SVG agar logo bisa dimuat sebagai gambar mandiri. Merek dimiliki pemegangnya. Periksa izin atau ganti aset sebelum penggunaan komersial. Lihat apps/web/public/logos/NOTICE dan LICENSE-ASSETS.
## Mencoba versi 1.2

- Buka Aman hari ini dan atur tanggal gajian serta batas cadangan. Tambahkan tagihan, coba simulasi pengeluaran, lalu bandingkan hasilnya. Estimasi bergantung pada kelengkapan catatan.
- Catat belanja Rp120.000 dengan metode QRIS dari BCA. Bagi Rp40.000 ke kategori kedua. Riwayat mencatat dua bagian dengan total Rp120.000. Pembatalan berlaku untuk keduanya.
- Coba anggaran, pembayaran sebagian, utang dan piutang. Gunakan pencarian riwayat dan ekspor data di web untuk mencocokkan transaksi.
- Ganti sandi untuk mencabut sesi lain. Verifikasi email dan lupa sandi memerlukan MAIL_FROM dan MAIL_TOKEN pada .env untuk [Resend](https://resend.com/docs/api-reference/emails/send-email). Jalankan kembali skrip start setelah konfigurasi. Kode berlaku sepuluh menit dan hilang saat API dimulai ulang. Jangan gunakan email nyata untuk pengujian tanpa persetujuan.
- Layanan backup memeriksa tanggal UTC setiap jam dan menyimpan satu dump harian dalam volume catet_backups. Jalankan `node scripts/verify-backup.mjs` untuk mencoba pemulihan dump terbaru di MySQL sementara yang terisolasi. Periksa jumlah ruang dan catatan. Cadangan lokal belum terenkripsi dan belum punya batas retensi. Siapkan salinan terenkripsi di host terpisah sebelum produksi.

## Versi 1.3

- Kalender web dan Android memakai empat tingkat jingga untuk jumlah keluar relatif terhadap pengeluaran harian tertinggi bulan itu. Titik hijau menandai uang masuk, ungu menandai tanggal jatuh tempo aktif yang sudah tercatat. Jadwal berulang menampilkan jatuh tempo aktif berikutnya. Angka pada hari dengan kedua arus menunjukkan pengeluaran. Ketuk tanggal untuk melihat rincian.
- Ketuk ikon kalkulator di kolom nominal untuk menghitung dua bilangan. Gunakan Pakai hasil untuk mengisi form. Penyimpanan tetap memerlukan konfirmasi.
- Di Kilat, tulis satu pembelian seperti “Bakso 15rb, es teh 5rb pakai GoPay”. Catet membuat draf Rp20.000 untuk satu kategori. Tuliskan satuan harga di setiap item. Hindari mencampur saldo, diskon dan jumlah barang dengan beberapa harga. Periksa nominal, kategori dan dompet sebelum menyimpan.
- Tes Flutter dijalankan tanpa emulator. Fitur sensor, OCR, izin, widget dan operasi latar belakang tetap perlu divalidasi pada perangkat fisik.


## Versi 1.4

Buka ikon palet di Beranda atau saat masuk untuk memilih Sistem, Terang atau Gelap. Aksen Madu, Mint dan Lili disimpan di perangkat. Pengaturan gerak perangkat membatasi animasi Ciko.

- Gunakan Tanya Ciko, Kesehatan dan Catet Wrapped di Beranda setelah sinkronisasi. Angka mengikuti ruang yang sedang dibuka. Tanya Ciko memakai kata kunci lokal. Wrapped merangkum bulan atau tahun berjalan.
- Skor menghitung persentase indikator yang terpenuhi, dibulatkan ke bilangan bulat. Semua indikator berbobot sama. Indikator yang berlaku bergantung pada data pemasukan, dana bebas hingga gajian, anggaran dan jatuh tempo. Skor baru muncul jika ada catatan bulan ini dan sedikitnya dua indikator. Data yang tidak lengkap dapat mengubah hasil.
- Di Keluarga, pilih ruang bersama untuk melihat uang bebas, tabungan, tagihan dan anggaran. Pencatat adalah orang yang memasukkan catatan, belum tentu orang yang berbelanja.
- Di web, buka Kilat lalu pilih bintang untuk menyematkan transaksi biasa dari Catat lagi. Di Android, buka transaksi dari Riwayat lalu Tambah atau hapus favorit. Hanya ID referensi disimpan lokal per akun dan ruang. Templat mengikuti koreksi transaksi asal. Tinjau ulang metode dan kategori sebelum menyimpan.
- Di Tagihan, pilih templat Arisan, THR, Zakat, Kondangan atau PayLater. Sesuaikan arah uang, nominal dan jadwal. Konfirmasi transaksi ketika dibayar. Hentikan sendiri jadwal cicilan terakhir.

### Privasi draf notifikasi Android

Fitur opsional ini memerlukan persetujuan di pengaturan Android. Akses notifikasi memberi aplikasi hak luas untuk melihat notifikasi. Android dapat menghubungkan layanan selama izin aktif. Implementasi ini meminta daftar aktif saat pengguna mengetuk Notifikasi dan mengonfirmasi. Tidak ada pencatatan otomatis. Cabut akses kapan pun di pengaturan akses notifikasi Android.

Penyaring lokal hanya meneruskan label layanan dan nominal yang sesuai dari notifikasi pembayaran berhasil dalam satu jam terakhir. Teks asli tidak disimpan atau dikirim oleh Catet. Draf ditinjau di ruang aktif, termasuk dompet dan kemungkinan nominal sama. Simpan hanya jika benar, terutama dekat pergantian hari. Format layanan belum diverifikasi dengan perangkat nyata. Lihat [dokumentasi Android](https://developer.android.com/reference/android/service/notification/NotificationListenerService).

Lihat [cakupan dan pemeriksaan versi 1.4](docs/release-1.4.md).

## Membaca Insight dan riwayat dompet

Ringkasan kategori mengikuti pemilih bulan di atas diagram. Grafik enam bulan punya pilihan sendiri untuk membandingkan uang masuk dan keluar. Panel Bulan berjalan menggunakan data bulan saat ini. Buka Aset bersih tercatat untuk melihat komponen saldo saat ini.

Di Dompet, buka kartu dan pilih Riwayat. Catatan dikelompokkan per tanggal. Untuk transfer antardompet, sisi sumber memuat jumlah kiriman beserta biaya admin. Dompet tujuan hanya menerima nominal kiriman. Hanya biaya masuk laporan pengeluaran.
