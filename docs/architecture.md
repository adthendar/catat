# Arsitektur Catet

Aplikasi web terhubung ke NestJS melalui rewrite Next.js. Android terhubung langsung dengan token sesi. Login dan pembuatan akun memerlukan server. Server menyimpan hash kata sandi scrypt dan hash token sesi. Ruang pribadi dibuat saat registrasi. Keanggotaan ruang keluarga ditentukan oleh server. Periksa keanggotaan setiap kali membaca, menulis dan berlangganan perubahan.

## Penyimpanan dan sinkronisasi

MySQL menyimpan perintah sebagai urutan Entry per Space. Tabel Member menghubungkan akun dan ruang. API mengunci baris Space ketika menulis, memeriksa requestId dan urutan, menjalankan ulang ledger, memvalidasi perintah baru, lalu menyimpan Entry dan versi dalam satu transaksi. Notifikasi WebSocket sesudah commit berisi ID ruang. Client mengambil ulang data melalui REST. Nama pencatat disimpan saat transaksi dibuat. Gunakan ID pengguna untuk membedakan anggota bernama sama. Ruang baru memiliki pemilik, editor dan pembaca. Ruang lama mempertahankan akses legacy sampai ada migrasi kepemilikan.

Di Android SQLite menyimpan cache per ruang dan antrean perintah dengan UUID. Server memproses ulang UUID yang sama tanpa menambah transaksi kedua. Jika permintaan pertama ditolak, antrean menunggu koreksi manual. Estimasi lokal untuk transaksi sederhana bersifat sementara. Payload cache dan antrean dienkripsi dengan AES-GCM dan kuncinya disimpan terpisah. Tidak ada sinkronisasi latar belakang ketika aplikasi ditutup.

## Aturan saldo

- Saldo bebas = saldo dompet dikurangi jumlah alokasi aktif. Saldo awal hanya dapat diubah sebelum ada aktivitas.
- Transfer antardompet (`transfer`) mengurangi sumber sebesar nominal dan biaya, menambah tujuan sebesar nominal. Hanya biaya menambah pengeluaran.
- Kiriman ke orang lain (`send`) mengurangi saldo sumber sebesar nominal dan biaya. Nominal masuk kategori pilihan atau Kirim uang dan biaya positif masuk Biaya admin. Nama penerima muncul di kedua catatan. Keduanya berasal dari satu perintah.
- Dompet bersaldo nol tanpa riwayat dapat dihapus. Dompet yang punya riwayat diarsipkan dan dapat dipulihkan dengan `restore`. Riwayat tetap masuk laporan selama diarsipkan.
- Alokasi tabungan mengurangi saldo bebas. Tarik mengembalikannya. Pakai mengurangi dana alokasi dan saldo dompet secara bersamaan.
- Titipan tanpa dompet penyimpan dicatat terpisah. Jika memilih dompet, dana yang dititipkan harus dikecualikan dari uang bebas. Cicilan harian menjadi nominal awal yang dapat disesuaikan. Pencairan sesuai tanggal server Asia/Jakarta dan dibatasi sisa titipan.
- Semua nominal berupa bilangan bulat rupiah. Urutan komit menentukan validasi saldo. Tanggal catatan menentukan bulan laporan.

## Batas penggunaan

Konfigurasi lokal menggunakan cache hasil replay di memori. Permintaan dengan versi dan tanggal yang sama dapat melewati transfer ulang. Saat berubah, klien masih mengambil data ruang dan penulisan dapat memerlukan replay penuh. Koreksi dan pembatalan menambah perintah baru dengan referensi versi. Server memeriksa kembali urutan transaksi untuk mencegah saldo yang tidak valid.

Lihat README utama untuk konfigurasi email dan cadangan. Pembatasan percobaan dan kode verifikasi dalam memori belum mendukung banyak replika. HTTPS publik, audit keamanan serta uji pemulihan lintas host masih diperlukan.
