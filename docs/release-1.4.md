# Catet 1.4 · Cakupan lokal

Pengujian menggunakan Edge, data sintetis, Flutter test dan build APK debug. Pengujian Android fisik ditunda. Tidak menggunakan emulator.

| Area | Sebelumnya | Sekarang | Batas |
|---|---|---|---|
| 1. Antarmuka | Warna dan kontras berbeda per komponen | Gaya bersama untuk navigasi, kartu, form, modal, kalender dan laporan, termasuk landing web | Belum ada pemeriksaan visual untuk setiap kombinasi layar, tema dan perangkat |
| 2. Tema | Terang | Sistem, Terang, Gelap serta Madu, Mint, Lili | Preferensi lokal |
| 3. Ciko | Gambar bergerak utuh | Mata, sayap, kilau, koin di web. Gerakan tubuh dan kilau di Flutter | Tidak ada Rive. Mengikuti preferensi pengurangan gerak |
| 4. Kalender | Intensitas harian sejak 1.3 | Penanda ganda dan kontras web disesuaikan | Hanya tanggal jatuh tempo aktif |
| 5. Kesehatan | Estimasi saldo | Persentase indikator terpenuhi beserta uraian tiap indikator | Bergantung pada kelengkapan data di ruang aktif |
| 6. Keluarga | Anggota, peran dan laporan per pencatat | Pusat ringkasan dana, target, tagihan, anggaran dan batas harian bersama | Belum ada persetujuan nominal atau izin per dompet |
| 7. Kebutuhan Indonesia | Kategori manual | Templat jadwal Arisan, THR, Zakat, Kondangan dan PayLater | Belum ada daftar giliran anggota arisan, kalkulasi zakat dan bunga otomatis |
| 8. Kalkulator | Dua operand sejak 1.3 | Dapat diakses di form nominal dalam tema baru | Hasil harus rupiah utuh |
| 9. Favorit | Ulang transaksi | Sematkan catatan biasa per akun dan ruang | Referensi lokal, transaksi terbagi belum didukung |
| 10. Wrapped | Grafik | Empat bagian bulan atau tahun berjalan | Belum ekspor gambar |
| 11. Asisten | Kilat untuk input | Tanya Ciko menjawab pertanyaan kategori dan ringkasan dengan aturan lokal | Belum percakapan bebas atau analisis lintas ruang |
| 12. Notifikasi Android | Pengingat keluar | Akses opsional untuk menyaring pembayaran aktif saat diminta dan menampilkan draf | Perlu pengujian izin, format aplikasi, pencabutan izin dan kemungkinan duplikat pada HP |
| 13. Pengguna baru | Tombol dompet pertama | Petunjuk saldo awal, tema, dan panduan transaksi pertama di web | Belum tur bertahap lintas perangkat |
| 14. Keamanan dan kinerja | Pengecekan sesi koneksi, cache ruang berbasis versi | Koneksi WebSocket ditutup saat sesi kedaluwarsa, header API diperkuat, kueri kesehatan dibatasi, indeks tanggal web dipakai ulang | Pemeriksaan internal terarah, belum audit independen atau uji beban |

## Catatan audit lokal

- API memeriksa keanggotaan ruang sebelum mengembalikan hasil cache dan mengulang pemeriksaan peran saat menulis. Tes integrasi mencakup akses keluarga, pencabutan sesi, perubahan kata sandi, retry, dan perubahan saldo. Masa berlaku 30 hari belum diuji dengan menunggu kedaluwarsa nyata.
- Respons API langsung selama pengukuran memakai Cache-Control no-store, X-Content-Type-Options nosniff dan Referrer-Policy no-referrer. Header halaman dan konfigurasi proxy publik perlu diperiksa setelah tersedia.
- Pengukuran pada Kiri dengan satu dompet dan 30 transaksi, 15 pembacaan berurutan per kondisi. Median lokal untuk respons lengkap 16,1 ms dengan 14.948 byte. Respons versi sama 15,2 ms dengan 18 byte. Ukuran hanya badan respons. Tidak menyimpulkan kapasitas produksi dari pengukuran ini.
- Biaya membaca riwayat setelah versi berubah dan replay ledger masih meningkat seiring jumlah transaksi. Cache hanya di memori dan dibatasi jumlah ruang. Lanjutkan dengan pengukuran ruang besar, snapshot persisten dan transfer perubahan saja.
- Prioritas pra-rilis meliputi TLS, cookie aman, audit perizinan Android, pengujian isolasi lintas akun setelah logout, pengiriman email nyata, pembatasan terdistribusi, retensi dan enkripsi cadangan di luar host, serta lisensi logo.
