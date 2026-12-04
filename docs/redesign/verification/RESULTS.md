# Verifikasi redesign FinSight

Tangkapan layar berasal dari Chrome yang membuka aplikasi Next.js dengan data sintetis. API aplikasi dijalankan dengan PostgreSQL 17 lokal dan layanan pengujian yang menirukan Supabase Auth dan PostgREST. Pengujian ini memakai kebijakan RLS dan trigger saldo dari repo. Fixture menyelaraskan kolom yang berbeda antara varian skema repo dengan kontrak handler yang sedang dipakai.

- [Dashboard laptop](dashboard-laptop.png) · 1440 px
- [Dashboard HP](dashboard-hp.png) · 390 px
- [Formulir catat transaksi di HP](catat-transaksi-hp.png) · 390 px
- [Login gelap dengan input terfokus](login-gelap.png) · 390 px

## Hasil teramati

`npm run lint`, `npx tsc --noEmit`, `npm run build`, serta tiga tes perhitungan lulus.

Saldo awal Rp1.000.000, pemasukan Rp100.000 dan anggaran Makan Rp200.000.

| Langkah | Saldo rekening | Keluar | Sisa anggaran |
|---|---:|---:|---:|
| Catat Makan siang | Rp1.065.000 | Rp35.000 | Rp165.000 |
| Ubah nominal | Rp1.060.000 | Rp40.000 | Rp160.000 |
| Hapus | Rp1.100.000 | Rp0 | Rp200.000 |

- Setelah tambah, selisih Rp65.000 dan titik terakhir grafik sama dengan total masuk Rp100.000 serta keluar Rp35.000. Refresh mempertahankan hasil.
- Bulan kosong menampilkan nol arus kas dengan saldo rekening tetap. Tombol kembali memulihkan bulan sebelumnya.
- Dataset 1.004 baris pada bulan uji menghasilkan arus masuk Rp100.110 dan keluar Rp0 setelah mengabaikan dua sisi transfer. Hasil cocok dengan pembanding SQL dan titik terakhir grafik. Daftar riwayat dapat memuat halaman berikutnya, dari 50 menjadi 100 baris.
- Permintaan baca yang diputus pulih lewat Coba lagi. Ketika respons simpan sengaja diputus setelah database menyimpan data, formulir mempertahankan nominal dan memuat ulang riwayat, dengan tepat satu POST dan satu baris tercatat.
- Ringkasan dua pengguna menampilkan riwayat masing-masing. Permintaan tanpa sesi menerima 401. Pengujian RLS langsung menemukan satu rekening milik subjek dan nol rekening pengguna lain.
- Chrome merender 11 rute pada 360, 390, 768, dan 1440 px tanpa gulir horizontal. Pemeriksaan tambahan mencakup tujuh halaman keuangan dalam tema gelap, reflow simulasi 200%, navigasi Tab dan Escape pada dialog, kembalinya fokus ke tombol Catat transaksi, serta nama input pada pohon aksesibilitas browser.
- Aksi yang diuji dengan fixture meliputi pendaftaran hingga layar konfirmasi, pesan login gagal, login sukses, keluar, membuat rekening tersembunyi, membuat anggaran, kontribusi target, pembayaran utang, menandai temuan dibaca, serta proyeksi 30 hari dan perubahan skenario.
- [Tes perhitungan](../../../tests/ledger.test.ts) mencakup batas bulan dan DST, konversi dan kurs hilang, pengecualian transfer, titik kumulatif grafik, dan anggaran yang mencakup hari terakhir.

## Batas verifikasi dan keputusan data

- Pada trigger saldo yang diuji, memindahkan transaksi Rp500 ke rekening lain membuat saldo rekening asal lebih rendah Rp500 dari hitungan pembanding. Formulir edit mempertahankan rekening asal hingga perilaku kedua saldo terverifikasi. Form baru memakai mata uang rekening, sesuai cara trigger menerapkan nominal. Transfer lama tetap tampil pada riwayat dan detail baca. Pengaktifan pengelolaan Transfer menunggu verifikasi trigger pasangan dan kedua saldo.
- Verifikasi Supabase produksi memerlukan lingkungan uji yang mencerminkan skema aktif, sesi uji, dan trigger di project tujuan. Konfirmasi email sungguhan, layanan AI eksternal, autofill dari pengelola kata sandi, pembaca layar dan keyboard HP fisik masih perlu diperiksa di lingkungan tersebut.
