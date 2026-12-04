# FinSight · Buku Kas Modern

Blueprint desain dan panduan implementasi untuk FinSight. Sasaran rilis pertama adalah pengguna dapat masuk, membaca posisi keuangan bulan ini, mencatat pengeluaran, dan melihat hasilnya pada saldo, riwayat, dan anggaran. Angka dan tanggal pada gambar adalah data ilustrasi.

![Referensi beranda laptop dan HP](preview.png)

## 1. Susunan produk

| Tujuan navigasi | Rute | Pekerjaan pengguna |
|---|---|---|
| Ringkasan | /dashboard | Lihat saldo sekarang, pilih bulan, baca arus kas, periksa satu anggaran yang perlu perhatian, lalu catat transaksi. |
| Transaksi | /transactions | Telusuri riwayat, gunakan filter yang sudah ada, tambah, koreksi, atau hapus transaksi. Di HP, ketuk baris untuk melihat detail dan tindakan. |
| Rencana | /budgets sebagai tab awal, /goals, /debts | Tiga tab berlabel Anggaran, Target, dan Utang. Navigasi utama tetap menandai Rencana saat salah satu tab aktif. |
| Rekening | /accounts | Lihat saldo dalam mata uang asli, tambah rekening, edit detail, dan kelola visibilitas. |

Pertahankan tautan langsung ke /insights dan /forecast. Sediakan akses “Analisis” dan “Proyeksi” dari Ringkasan. Letakkan tabel aset, kewajiban, dan kekayaan bersih pada detail saldo, serta rincian cicilan di tab Utang. Sediakan Keluar pada menu akun di semua ukuran layar. Login dan daftar memakai tampilan tersendiri tanpa navigasi keuangan.

## 2. Spesifikasi visual

| Elemen | Nilai awal dan pemakaian |
|---|---|
| Permukaan | Kertas #FAF7F0, kartu #FFFCF6, tinta #20251F, teks sekunder #505A50, garis #D9D4C9. |
| Aksi | Pinus #17452E dengan teks putih untuk tombol utama dan panel saldo. Sage #DCE8D4 dengan teks gelap untuk tab aktif. |
| Status | Peringatan berlatar #FFF0CD dengan teks #624400. Merah #9C382E untuk kesalahan atau anggaran terlewati. Selalu sertakan ikon, tanda nominal, atau label. |
| Tipografi | Georgia untuk judul dan saldo agar terasa seperti buku kas. Pertahankan Inter untuk kontrol dan isi. Judul utama 36 px laptop / 28 px HP, saldo 44 / 32 px, isi 16 px. Nominal menggunakan angka selebar tetap dan rata kanan di tabel. |
| Tata letak | Jarak dasar 4 px, padding kartu 16–24 px, radius 12 px, batas tipis. Gunakan ikon Lucide dengan label. Target sentuh minimal 44 × 44 px. |
| Tema gelap | Gunakan token permukaan #17201B, teks #F3F2EA dan aksen #A6D5AE. Tentukan latar, teks, placeholder, dan fokus input bersamaan, termasuk autofill. Periksa kontras teks biasa minimal 4,5:1 pada kedua tema. |

### Ringkasan per ukuran layar

- **Laptop ≥1024 px** — sidebar sekitar 208 px. Header berisi judul, bulan, dan tombol catat. Di bawahnya tampil saldo selebar konten, tiga angka bulanan, grafik kumulatif dan panel anggaran berdampingan (3:2), lalu tabel transaksi terbaru.
- **Tablet 768–1023 px** — gunakan navigasi bawah dan ruang konten lebih lebar. Tiga angka bulanan tetap sejajar selama label dan nominal muat. Tumpuk grafik dan anggaran jika kolom terlalu sempit.
- **HP <768 px** — urutan atas ke bawah ialah bulan, saldo, tombol catat selebar layar, Masuk/Keluar, perhatian, dan transaksi terbaru. Sediakan “Lihat arus kas” untuk membuka grafik beserta selisih. Empat tujuan utama ada di bawah dengan ruang aman untuk indikator sistem. Baris transaksi memakai dua baris teks dan satu nominal rata kanan.
- **Interaksi grafik** — dua garis berlabel Masuk dan Keluar, dibedakan juga dengan pola atau penanda. Sediakan ringkasan angka yang dapat dibaca tanpa mengarahkan penunjuk ke grafik.

## 3. Kontrak angka dan periode

| Tampilan | Sumber dan aturan |
|---|---|
| Saldo saat ini | Gunakan saldo rekening dari API dan aturan inklusi rekening yang sama seperti dashboard lama. Cantumkan “Saldo saat ini” agar pemilihan bulan lampau tetap jelas. Pertahankan pilihan mata uang tampilan. |
| Masuk, Keluar, Selisih | Ambil seluruh transaksi milik pengguna dalam bulan terpilih. Masuk = jumlah positif, Keluar = nilai absolut jumlah negatif, Selisih = Masuk − Keluar. Kecualikan kedua sisi transfer internal. |
| Arus kas | Akumulasikan Masuk dan Keluar per tanggal lokal menggunakan sumber yang sama dengan ringkasan. Pada bulan berjalan, akhiri garis di hari ini. Nilai terakhir tiap garis harus sama dengan angka ringkasan. |
| Perlu perhatian | Pakai periode aktif anggaran, transaksi terkait, mata uang anggaran dan ambang peringatannya. Dahulukan yang terlewati, lalu persentase terpakai terbesar yang mencapai ambang. Tampilkan satu beserta akhir periode dan tautan ke anggaran terkait. Pada bulan lampau, tampilkan hanya peringatan yang bisa dihitung untuk periode itu. |
| Transaksi terbaru | Tampilkan hingga lima transaksi terakhir pada bulan terpilih. “Lihat semua” membawa bulan yang sama ke daftar lengkap. Tampilkan mata uang asli pada setiap baris. |

Dashboard saat ini memanggil /api/transactions?limit=5. Lima transaksi cukup untuk cuplikan riwayat. Untuk total bulanan, tambahkan handler baca yang diusulkan di app/api/dashboard/summary/route.ts. Terima bulan YYYY-MM, zona waktu pengguna, dan mata uang tampilan. Validasi ketiganya. Pakai sesi server, filter user_id dan RLS seperti handler transaksi. Terapkan batas waktu mulai inklusif dan awal bulan berikutnya eksklusif pada occurred_at. Jika membaca per halaman, urutkan stabil dengan occurred_at dan id serta ambil semua halaman sebelum menjumlah.

Kembalikan periode, mata uang, total masuk/keluar/selisih, titik kumulatif harian, dan cuplikan transaksi. Baca is_transfer dari sumber karena pemetaan GET transaksi saat ini hanya mengelompokkan nominal menurut tanda. Pisahkan transaksi lama yang memang tidak ditandai transfer sesuai klasifikasi tersimpan. Konversikan sebelum menjumlah, gunakan satu set kurs untuk seluruh tampilan, dan beri label “perkiraan” saat memakai kurs cadangan. Jika kurs pasangan tidak tersedia, tampilkan subtotal per mata uang atau status belum tersedia. Format tampilan memakai id-ID dan presisi mata uang asal.

## 4. Alur catat transaksi

1. Tombol “Catat transaksi” di Ringkasan dan Transaksi membuka formulir yang sama. Pada laptop gunakan dialog, pada HP panel dari bawah. Jika belum ada rekening, arahkan ke “Tambah rekening pertama”.
2. Fokus masuk ke nominal. Pilih Keluar atau Masuk, rekening, tanggal, dan kategori. Sediakan pilihan anggaran, deskripsi, dan catatan mengikuti kontrak formulir berjalan. Gunakan mata uang rekening sebagai pilihan awal.
3. Validasi nominal lebih dari nol sebelum mengubah tandanya untuk API. Saat mengedit, isi formulir dari data detail agar rekening, tanggal, dan hubungan anggaran tetap tersimpan.
4. Saat menyimpan, cegah klik ganda. Setelah server mengonfirmasi, tutup panel, kembalikan fokus ke pemicu, umumkan keberhasilan, lalu muat ulang saldo, ringkasan, riwayat, dan anggaran terdampak. Saldo mengikuti hasil database. Jika penyimpanan berhasil tetapi pemuatan ulang gagal, tawarkan “Muat ulang” tanpa mengulang penyimpanan.
5. Jika validasi atau penyimpanan gagal, pertahankan isian dan tampilkan pesan dekat field atau tombol. Tombol Escape menutup dialog, navigasi Tab tetap berada di dialog, dan pembaca layar mendapatkan judulnya.

**Transfer.** Handler POST saat ini membuat satu baris transaksi dan menerima rekening tujuan. Sebelum mengaktifkan pilihan Transfer, verifikasi perubahan kedua saldo, hubungan antarbaris, pengecualian dari arus kas, dan perilaku saat proses gagal atau dicoba ulang. Rilis awal formulir dapat memakai Masuk dan Keluar sambil menunggu pengujian transfer.

## 5. Urutan implementasi

| Tahap | Pekerjaan di repo | Syarat lanjut |
|---|---|---|
| 1 · Fondasi | Definisikan token di app/globals.css dan tailwind.config.js. Terapkan pada Button, Card, Input, Modal, Table di components/ui. Sesuaikan app/layout.tsx ke bahasa Indonesia. Terapkan token pada /auth/login dan /auth/signup. | Input email dan password terbaca pada tema terang, gelap, fokus, dan autofill. Login membawa pengguna ke dashboard. |
| 2 · Navigasi | Ubah components/Navigation.tsx menjadi sidebar dan bilah bawah. Pertahankan logout. Gunakan satu pemetaan rute untuk status aktif dan tambahkan tab Rencana. | Semua tujuan, termasuk analisis dan proyeksi, dapat dibuka lewat navigasi maupun URL langsung. |
| 3 · Data Ringkasan | Buat handler ringkasan sesuai bagian 3. Gunakan kembali utilitas mata uang di lib/utils/currency.ts dan logika relevan di lib/finance. Samakan periode, klasifikasi, dan anggaran antarhalaman. | Angka tetap benar untuk bulan kosong, lebih dari 500 transaksi, transaksi batas bulan, mata uang campuran, dan transfer. |
| 4 · Beranda | Susun ulang app/dashboard/page.tsx. Pakai komponen kartu yang ada dan perluas components/charts/Charts.tsx berbasis Recharts. Simpan bulan pada URL agar tautan dan tombol kembali mempertahankan konteks. | Beranda laptop/HP sesuai urutan preview. Saat ganti bulan cepat, respons lama tidak menimpa bulan aktif. |
| 5 · Pencatatan | Ekstrak formulir dari app/transactions/page.tsx. Pertahankan POST untuk tambah dan PUT untuk edit, manfaatkan lib/validation.ts di server. Sambungkan kedua pemicu, validasi, dan pemuatan ulang data. | Satu pengeluaran berhasil tercatat tepat sekali. Saldo, anggaran, daftar, dan ringkasan sepakat setelah refresh. |
| 6 · Halaman lain | Terapkan desain ke Rekening, Anggaran, Target, Utang, Analisis, dan Proyeksi. Gunakan kembali aksi edit/hapus, pilihan mata uang, dan strategi pelunasan. Bedakan proyeksi dari angka aktual dengan label dan pola garis. | Setiap fungsi lama punya tujuan yang bisa dicapai pada HP dan laptop. Saldo rekening asli tetap dapat dilihat. |

**Keadaan halaman.** Saat memuat, tampilkan kerangka dengan ukuran kartu akhir. Untuk rekening pertama, tawarkan tambah rekening. Untuk bulan kosong, tampilkan nol beserta ajakan mencatat. Jika permintaan data gagal, tampilkan “Coba lagi” pada panel terkait. Tampilkan “Masuk kembali” jika sesi berakhir. Nilai nol hanya ditampilkan setelah permintaan data berhasil.

## 6. Uji penerimaan dan serah terima

Gunakan akun uji dengan rekening IDR dan saldo awal Rp1.000.000, anggaran Makan Rp200.000 tanpa transaksi sebelumnya, dan satu pemasukan Rp100.000 pada bulan uji.

1. Catat Makan siang Rp35.000, pilih Keluar dan anggaran Makan. Setelah simpan dan refresh, saldo Rp1.065.000, Masuk Rp100.000, Keluar Rp35.000, Selisih +Rp65.000, dan sisa anggaran Rp165.000.
2. Edit pengeluaran menjadi Rp40.000. Saldo menjadi Rp1.060.000 dan sisa anggaran Rp160.000. Hapus transaksi uji dan pastikan saldo kembali Rp1.100.000 serta anggaran Rp200.000.
3. Ganti ke bulan kosong. Saldo saat ini tetap, arus kas periode nol, daftar periode kosong. Uji dua transaksi di sekitar tengah malam akhir bulan menurut zona waktu yang sama.
4. Uji setidaknya 501 transaksi di satu bulan. Jumlahkan secara independen, lalu bandingkan dengan kartu dan titik terakhir grafik. Cek pengguna kedua hanya melihat datanya sendiri.
5. Uji 360, 390, 768, dan 1440 px, tema terang/gelap, nominal panjang, zoom 200%, keyboard, dan autofill. Pastikan tombol simpan tetap terjangkau saat keyboard HP terbuka, fokus terlihat, dan halaman tidak bergeser horizontal.
6. Simulasikan koneksi putus saat baca dan simpan. Verifikasi pesan pemulihan, isian tetap ada, dan percobaan ulang tidak menggandakan transaksi.
7. Jalankan npm run lint, npx tsc --noEmit, dan npm run build. Periksa alur login → ringkasan → catat → refresh pada lingkungan uji dengan Supabase terkonfigurasi. Bandingkan tangkapan layar laptop dan HP dengan preview sebelum rilis.
