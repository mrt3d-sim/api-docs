---
title: Arsitektur
description: Cara simulator, broker, api, dan klien bertukar snapshot, delta, dan perintah.
---

Simulator Go memegang dunia stasiun yang disimulasikan dan menerbitkan event ke RabbitMQ. Api Go dan Gin
menyimpan snapshot terakhir di cache, menyebarkan state lewat WebSocket, dan meneruskan kontrol demo
kembali ke simulator sebagai perintah request-reply. Dashboard dan viewer membaca stream yang sama,
sehingga keduanya menampilkan state simulasi yang sama. Masing-masing juga bisa memutar rekaman di browser sebagai ganti
stream itu, dan menyebutkannya di layar: lihat [rekaman jam sibuk](/guides/mock-modes/#rekaman-jam-sibuk).

```text
simulator -events-> RabbitMQ -events-> api -WebSocket-> dashboard, viewer
    ^                                   | ^                  |
    +-------- commands, replies --------+ +------ REST ------+
                                        |
                                   PostgreSQL
                                        |
                                       cms -latest release, every 30 s-> web
```

Lewat REST, dashboard membaca data referensi dan mengirim kontrol demo. Viewer membaca data referensi
dan mengirim satu kontrol, yaitu kembali ke waktu nyata. PostgreSQL menyimpan data referensi serta
riwayat peringatan dan insiden.

Setiap layanan punya pengguna sendiri di RabbitMQ, dan api, cms, serta auth masing-masing punya peran sendiri di PostgreSQL,
yang hanya menjangkau skemanya sendiri. Tidak ada akun tamu.

## Event

Simulator menerbitkan dua jenis event ke satu exchange event:

- **delta**: setiap tick, hanya bagian yang berubah. Setiap delta membawa `seq` yang terus naik.
- **snapshot**: setiap 5 detik, seluruh state dunia beserta `seq` saat state itu berlaku, dan apa yang terjadi dalam 110 menit
  sebelumnya.

Peringatan membawa kunci pesan, parameter, dan tingkat keparahan, tidak pernah kalimat jadi; klien yang
menyusun teksnya.

## Bergabung dan menyambung ulang

Yang menjawab klien baru adalah api, bukan simulator. Saat WebSocket tersambung, pesan pertama adalah
snapshot (snapshot terakhir di cache, dengan delta sudah diterapkan), lalu delta menyusul berurutan.
Klien mengikuti dua aturan:

1. Buang setiap delta yang `seq`-nya kurang dari atau sama dengan `seq` snapshot.
2. Jika ada celah pada `seq`, sambungkan ulang untuk mendapat snapshot baru.

Stream tidak membawa 110 menit sebelumnya, supaya tetap ringan. Klien yang punya grafik memintanya lewat REST dengan
`GET /api/v1/state?history=true`. Jawabannya adalah state dengan field `history`: seberapa penuh setiap sisi peron tiap 15 detik,
kapan kereta berhenti dan berangkat, dan insiden yang sudah berakhir, semuanya dalam waktu simulasi. Minta lagi setelah setiap
snapshot di WebSocket; setelah setiap lompatan waktu juga ada satu. Batalkan permintaan yang belum terjawab begitu sebuah delta
melompat dalam waktu, supaya jawaban tentang hari yang lama tidak masuk ke hari yang baru, dan perlakukan jawaban yang `seq`-nya
mendahului stream sebagai snapshot baru. Field ini opsional: tanpanya, klien menghitung sejak pesan pertamanya sendiri.

Simulator adalah satu-satunya penulis state berjalan. Klien tidak pernah menghitung state sendiri.

## Kontrol

Kontrol demo (kecepatan, jeda dan lanjut, lompat ke suatu waktu, jenis hari, kembali ke waktu nyata,
serta menyuntik dan menghapus insiden) memerlukan akun yang sudah masuk dengan izin `sim.control`.
Perintahnya dikirim dari klien ke api lewat REST, lalu dari api ke simulator
sebagai perintah request-reply RabbitMQ. Api baru menjawab HTTP setelah simulator membalas. Jika tidak
ada balasan dalam 2 detik, api menjawab 504. Lihat [Kontrol demo](/guides/demo-controls/) untuk
panggilan dan pemetaan status.

## Konten

Cms menyimpan teks, navigasi, footer, dan fakta stasiun untuk halaman landing, serta teks halaman tentang proyek dan
aksesibilitas, dalam skemanya sendiri di PostgreSQL yang sama.
Layanan ini tidak berada di jalur simulasi. Menerbitkan konten membuat sebuah rilis:

1. Cms menyimpan rilis itu. Jika punya kunci GitHub, cms juga meng-commit bundel konten ke repositori `web`. Commit itu
   menjadi catatan publik, dan isi image `web` berikutnya.
2. Kontainer `web` menanyakan rilis terbaru ke cms setiap 30 detik. Jika ada yang baru, kontainer membangun ulang halaman
   statisnya dan menyajikannya, dalam sekitar dua menit dan tanpa deploy.
3. Daftar rilis di admin menampilkan "Tayang" pada rilis yang sedang disajikan halaman landing.

Yang meminta konten ke cms hanya kontainer itu, tidak pernah browser pengunjung. Jika cms tidak menjawab, halamannya tetap
seperti semula. Tanpa pengaturan `CMS_URL`, kontainer memakai konten dari image-nya.

Pengunjung bisa mengirim masukan dari halaman landing, tanpa akun. Hanya halaman masukannya yang memanggil cms dari browser,
dan alamat IP pengirim tidak pernah disimpan. Cms menyimpan setiap masukan selama dua belas bulan, dengan nama dan alamat surel
jika pengirim mengisinya. Masukan itu menjadi publik hanya jika pengirimnya setuju dan pemilik situs menerbitkannya, dan alamat
surelnya tidak pernah ikut.

Cms menyajikan konten terbit dan draf serta menerima masukan lewat REST; lihat [Referensi API konten](/reference/content/).

Semua yang diterbitkan ada dalam satu bundel:

<div class="table-scroll" role="region" aria-label="Isi bundel" tabindex="0">

| Field | Isi |
|---|---|
| `schema_version` | Versi bentuk bundel, sekarang 2 |
| `texts` | Teks halaman, setiap kunci dalam bahasa Indonesia dan Inggris |
| `navbar` | Tautan di header, sesuai urutannya |
| `story_order` | Urutan empat bab cerita: `view`, `clock`, `incident`, `dashboard` |
| `app_links` | Kartu aplikasi, sesuai urutannya; kartu pertama yang terlihat ditonjolkan |
| `footer` | Catatan, kelompok tautan di bagian bawah halaman, dan alamat profil yang opsional |
| `pages` | Teks halaman tentang proyek dan aksesibilitas, dengan judul, daftar, dan tautan. Sebuah halaman baru ada di sini setelah diubah di admin; sampai saat itu `web` menampilkan teksnya sendiri |
| `facts` | Fakta stasiun dengan sumber dan tanggal aksesnya |

</div>

- `target` sebuah tautan adalah salah satu dari dua bentuk: `app` (`viewer`, `dashboard`, `api-docs`, atau `cms`), yang alamatnya
  berasal dari pengaturan build `web`, atau `href`, yaitu alamat https atau path di situs itu sendiri.
- Tautan atau kartu dengan `visible: false` tetap ada di bundel, tetapi tidak tampil di halaman.
- Rilis tidak pernah berubah. Rilis dari sebelum versi 2 tetap memakai `schema_version` 1, tanpa `navbar`, `story_order`,
  `app_links`, dan `footer`. Klien yang membaca rilis perlu memeriksa `schema_version` lebih dulu.

## Masuk

Layanan auth menyimpan akun, peran, dan izin, dalam skemanya sendiri di PostgreSQL yang sama. Layanan ini tidak
berada di jalur simulasi: menonton tidak memerlukan akun.

```text
dashboard, cms  -sign in, in the browser->  auth
           cms  -gRPC, for the admin----->  auth
      api, cms  <-account events, RabbitMQ- auth
```

- Dashboard dan admin mengirim browser ke halaman masuk milik auth, lalu browser kembali dalam keadaan sudah masuk.
  Viewer, halaman landing, dan situs ini tidak punya tombol masuk, karena dibuat untuk dilihat dan dibaca. Tidak ada layanan lain yang melihat kredensialnya.
- Token akses ditandatangani dan berlaku 10 menit. Browser mengirimnya sebagai cookie; skrip mengirimnya ke
  api di header. Api dan cms memeriksanya sendiri dengan kunci publik auth.
- Admin cms mengelola pengguna, peran, undangan, dan log audit lewat gRPC. Auth memutuskan setiap panggilan dari
  basis datanya sendiri.
- Saat hak atau kredensial sebuah akun berubah, atau sesinya diakhiri dari luar, auth menerbitkan event, lalu api dan cms menolak token yang lebih lama.

Lihat [Masuk dan izin](/guides/sign-in/).

## Referensi

- [Stream, event, dan perintah](/reference/stream/): setiap pesan WebSocket dan RabbitMQ beserta contohnya
- [Referensi REST API](/reference/rest/): setiap operasi REST
- [Referensi API konten](/reference/content/): teks, navigasi, footer, fakta stasiun, dan masukan di halaman landing, dari layanan yang terpisah dari simulasi
- [Referensi API autentikasi](/reference/auth/), [gRPC](/reference/auth-grpc/), dan [event akun](/reference/auth-events/)
- [Mode mock](/guides/mock-modes/): menjalankan satu bagian tanpa bagian lain
