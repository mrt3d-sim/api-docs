---
title: Arsitektur
description: Cara simulator, broker, api, dan klien bertukar snapshot, delta, dan perintah.
---

Simulator Go memegang dunia stasiun yang disimulasikan dan menerbitkan event ke RabbitMQ. Api Go dan Gin
menyimpan snapshot terakhir di cache, menyebarkan state lewat WebSocket, dan meneruskan kontrol demo
kembali ke simulator sebagai perintah request-reply. Dashboard dan viewer membaca stream yang sama,
sehingga keduanya menampilkan state simulasi yang sama.

```text
simulator -events-> RabbitMQ -events-> api -WebSocket-> dashboard, viewer
    ^                                   | ^                  |
    +-------- commands, replies --------+ +------ REST ------+
                                        |
                                   PostgreSQL
                                        |
                                       cms -content commit, through GitHub-> web
```

Lewat REST, dashboard membaca data referensi dan mengirim kontrol demo. Viewer membaca data referensi
dan mengirim satu kontrol, yaitu kembali ke waktu nyata. PostgreSQL menyimpan data referensi serta
riwayat peringatan dan insiden.

## Event

Simulator menerbitkan dua jenis event ke satu exchange event:

- **delta**: setiap tick, hanya bagian yang berubah. Setiap delta membawa `seq` yang terus naik.
- **snapshot**: setiap 5 detik, seluruh state dunia beserta `seq` saat state itu berlaku.

Peringatan membawa kunci pesan, parameter, dan tingkat keparahan, tidak pernah kalimat jadi; klien yang
menyusun teksnya.

## Bergabung dan menyambung ulang

Yang menjawab klien baru adalah api, bukan simulator. Saat WebSocket tersambung, pesan pertama adalah
snapshot (snapshot terakhir di cache, dengan delta sudah diterapkan), lalu delta menyusul berurutan.
Klien mengikuti dua aturan:

1. Buang setiap delta yang `seq`-nya kurang dari atau sama dengan `seq` snapshot.
2. Jika ada celah pada `seq`, sambungkan ulang untuk mendapat snapshot baru.

Simulator adalah satu-satunya penulis state berjalan. Klien tidak pernah menghitung state sendiri.

## Kontrol

Kontrol demo (kecepatan, jeda dan lanjut, lompat ke suatu waktu, jenis hari, kembali ke waktu nyata,
serta menyuntik dan menghapus insiden) memerlukan akun yang sudah masuk dengan izin `sim.control`.
Perintahnya dikirim dari klien ke api lewat REST, lalu dari api ke simulator
sebagai perintah request-reply RabbitMQ. Api baru menjawab HTTP setelah simulator membalas. Jika tidak
ada balasan dalam 2 detik, api menjawab 504. Lihat [Kontrol demo](/guides/demo-controls/) untuk
panggilan dan pemetaan status.

## Konten

Cms menyimpan teks dan fakta stasiun untuk halaman landing, dalam skemanya sendiri di PostgreSQL yang sama.
Layanan ini tidak berada di jalur simulasi. Saat konten diterbitkan, cms meng-commit bundel konten ke
repositori `web` lewat GitHub. Halaman landing dibangun dari file itu dan tidak pernah memanggil cms. Cms juga
menyajikan konten terbit dan draf lewat REST; lihat [Referensi API konten](/reference/content/).

## Masuk

Layanan auth menyimpan akun, peran, dan izin, dalam skemanya sendiri di PostgreSQL yang sama. Layanan ini tidak
berada di jalur simulasi: menonton tidak memerlukan akun.

```text
dashboard, viewer, cms  -sign in, in the browser->  auth
                   cms  -gRPC, for the admin----->  auth
              api, cms  <-account events, RabbitMQ- auth
```

- Setiap aplikasi mengirim browser ke halaman masuk milik auth, lalu browser kembali dalam keadaan sudah masuk.
  Tidak ada layanan lain yang melihat kredensialnya.
- Token akses ditandatangani dan berlaku 10 menit. Browser mengirimnya sebagai cookie; skrip mengirimnya ke
  api di header. Api dan cms memeriksanya sendiri dengan kunci publik auth.
- Admin cms mengelola pengguna, peran, undangan, dan log audit lewat gRPC. Auth memutuskan setiap panggilan dari
  basis datanya sendiri.
- Saat hak sebuah akun berubah, auth menerbitkan event, lalu api dan cms menolak token yang lebih lama.

Lihat [Masuk dan izin](/guides/sign-in/).

## Referensi

- [Stream, event, dan perintah](/reference/stream/): setiap pesan WebSocket dan RabbitMQ beserta contohnya
- [Referensi REST API](/reference/rest/): setiap operasi REST
- [Referensi API konten](/reference/content/): teks dan fakta stasiun di halaman landing, dari layanan yang terpisah dari simulasi
- [Referensi API autentikasi](/reference/auth/), [gRPC](/reference/auth-grpc/), dan [event akun](/reference/auth-events/)
- [Mode mock](/guides/mock-modes/): menjalankan satu bagian tanpa bagian lain
