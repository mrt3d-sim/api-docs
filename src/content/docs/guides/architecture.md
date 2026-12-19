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
serta menyuntik dan menghapus insiden) dikirim dari klien ke api lewat REST, lalu dari api ke simulator
sebagai perintah request-reply RabbitMQ. Api baru menjawab HTTP setelah simulator membalas. Jika tidak
ada balasan dalam 2 detik, api menjawab 504. Lihat [Kontrol demo](/guides/demo-controls/) untuk
panggilan dan pemetaan status.

## Konten

Cms menyimpan teks dan fakta stasiun untuk halaman landing, dalam skemanya sendiri di PostgreSQL yang sama.
Layanan ini tidak berada di jalur simulasi. Saat konten diterbitkan, cms meng-commit bundel konten ke
repositori `web` lewat GitHub. Halaman landing dibangun dari file itu dan tidak pernah memanggil cms. Cms juga
menyajikan konten terbit dan draf lewat REST; lihat [Referensi API konten](/reference/content/).

## Referensi

- [Stream, event, dan perintah](/reference/stream/): setiap pesan WebSocket dan RabbitMQ beserta contohnya
- [Referensi REST API](/reference/rest/): setiap operasi REST
- [Referensi API konten](/reference/content/): teks dan fakta stasiun di halaman landing, dari layanan yang terpisah dari simulasi
- [Mode mock](/guides/mock-modes/): menjalankan satu bagian tanpa bagian lain
