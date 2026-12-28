# Catet! untuk Android

Klien Flutter untuk API Catet. Ikuti [panduan menjalankan aplikasi](../../README.md#android) untuk membangun APK debug, memasang lewat USB dan menghubungkan ke server lokal.

## Pengujian

Jalankan dari direktori ini dengan Flutter di PATH.

```powershell
flutter pub get
flutter analyze
flutter test
```

Tes widget menggunakan data contoh di memori. Untuk memeriksa SQLite di perangkat, masuk saat terhubung, catat transaksi saat offline, tutup dan buka ulang aplikasi lalu periksa antrean. Sambungkan kembali dan cocokkan saldo serta riwayat dengan web di ruang yang sama. Pastikan estimasi lokal cocok dengan saldo setelah server menerima transaksi. Uji pemindaian struk, input suara, widget, kunci perangkat dan pengingat secara terpisah. Buka kembali aplikasi setelah perangkat dimulai ulang untuk menjadwalkan ulang pengingat.

Logo bawaan dan lisensi tersedia di `assets/logos`. Periksa ketentuan penggunaan nonkomersial sebelum distribusi.