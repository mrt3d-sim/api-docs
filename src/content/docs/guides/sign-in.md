---
title: Masuk dan izin
description: Cara satu kali masuk berlaku untuk semua aplikasi, izin yang diperlukan setiap panggilan, dan cara skrip mendapat token.
---

Satu layanan, `auth`, menangani masuk untuk dashboard, viewer, dan admin `cms`. Menonton tidak memerlukan akun:
stream, data referensi, dan konten terbit terbuka untuk semua. Akun diperlukan untuk mengendalikan simulasi dan
membuka admin.

## Cara kerjanya

1. Aplikasi mengirim browser ke http://localhost:8083/sign-in dengan alamatnya sendiri di `return_to`.
2. Orangnya masuk di halaman itu. Tidak ada layanan lain yang melihat kredensialnya.
3. `auth` mengembalikan browser ke `return_to` dengan dua cookie yang sudah dipasang.

Setelah itu aplikasi memanggil `GET /v1/session` untuk mengetahui siapa yang masuk dan apa yang boleh dilakukannya.
`return_to` di luar aplikasi yang diizinkan diganti dengan halaman bawaan.

Tidak ada halaman pendaftaran. Akun dibuat lewat baris perintah (lihat
[Memulai](/guides/getting-started/#membuat-akun-pertama)), oleh orang dengan izin `users.create`, atau lewat
undangan.

## Cookie

<div class="table-scroll" role="region" aria-label="Cookie" tabindex="0">

| Cookie | Isi | Dikirim ke | Masa berlaku |
|---|---|---|---|
| `mrt3d_access` | Token akses | Semua layanan (path `/`) | 10 menit |
| `mrt3d_refresh` | Kode sekali pakai untuk mendapat cookie baru | Hanya `auth` (path `/v1/session`) | 12 jam tanpa dipakai, paling lama 7 hari |

</div>

Keduanya `HttpOnly`, sehingga skrip di halaman tidak bisa membacanya, dan `SameSite=Lax`. Keduanya `Secure` jika
`auth` disajikan lewat https.

Saat sebuah panggilan menjawab 401, aplikasi mengirim `POST /v1/session/refresh` satu kali, lalu mengulang
panggilannya. Jika pembaruan itu juga menjawab 401, sesinya sudah berakhir dan orangnya perlu masuk lagi.

Cookie terikat pada nama host dan mengabaikan port, jadi di satu mesin semua aplikasi berbagi cookie yang sama. Buka
setiap aplikasi di `localhost`, jangan di `127.0.0.1`.

## Token akses

Token ini adalah JWT yang ditandatangani dengan ES256. Sebuah layanan memeriksa tanda tangannya dengan kunci publik di
http://localhost:8083/.well-known/jwks.json serta memeriksa penerbit, audiens, dan masa berlakunya. Lalu layanan itu
membaca id akun (`sub`), nama pengguna (`login`), versi keamanan (`ver`), dan izin (`perms`), tanpa perlu bertanya ke
`auth`.

Saat hak sebuah akun berubah, versi keamanannya naik dan `auth` menerbitkan [event akun](/reference/auth-events/).
Sekitar satu detik kemudian api dan cms menolak token yang lebih lama. Tanpa RabbitMQ, event itu hilang dan token lama
tetap berlaku sampai 10 menitnya habis.

## Izin yang diperlukan setiap panggilan

Izin ditulis sebagai `<module>.<action>`. Panggilan simulasi yang hanya membaca tidak memerlukan izin.

<div class="table-scroll" role="region" aria-label="Izin per panggilan" tabindex="0">

| Panggilan | Perlu | Diperiksa oleh |
|---|---|---|
| Permintaan `GET` dan WebSocket api | tidak ada | |
| `/api/v1/control/*` di api | `sim.control` | api, di token |
| Konten terbit di cms | tidak ada | |
| `GET /api/v1/preview` di cms | `content.view`, atau kunci pratinjau | cms, di token |
| Satu halaman admin | izin `view` halaman itu, misalnya `content.view` | cms, di token |
| Menyimpan draf | `content.update` atau `station_facts.update` | cms, di token |
| Menerbitkan atau memulihkan rilis | `releases.publish` atau `releases.restore` | cms, yang bertanya ke `auth` saat itu juga |
| Pengguna, peran, undangan, log audit | per panggilan, lihat [gRPC autentikasi](/reference/auth-grpc/#calls) | `auth`, di basis datanya |

</div>

Akun mendapat izin dari perannya. Empat peran ini tersedia sejak awal:

<div class="table-scroll" role="region" aria-label="Peran" tabindex="0">

| Peran | Izin |
|---|---|
| `owner` | Semua izin; peran ini tidak bisa diubah |
| `editor` | `content.view`, `content.update`, `station_facts.view`, `station_facts.update`, `releases.view`, `revisions.view` |
| `operator` | `sim.control` |
| `viewer` | `content.view`, `station_facts.view`, `releases.view`, `revisions.view` |

</div>

Jawaban 401 dan 403 dari panggilan kontrol dijelaskan di
[Kontrol demo](/guides/demo-controls/#kode-status).

## Token untuk skrip

Skrip mengirim token yang sama di header. Perintah berikut mencetak satu token untuk akun `me`; pakai nama pengguna Anda
sendiri. Akun itu harus memiliki izin untuk panggilan yang Anda kirim.

```sh
cd ../platform
BEARER=$(docker compose exec -T auth /auth token mint --login me)
curl -sS -X POST http://localhost:8080/api/v1/control/pause -H "Authorization: Bearer $BEARER"
```

Perintah itu memerlukan `AUTH_SIGNING_KEY` di `platform/.env`, lihat
[Memulai](/guides/getting-started/#membuat-akun-pertama). Api dan cms menerima token seperti ini; `auth` tidak, karena
tidak ada sesi yang memilikinya.

Token berlaku 10 menit, jadi buat yang baru setiap kali skrip dijalankan dan jangan disimpan. Di
[koleksi Bruno dan Postman](https://github.com/mrt3d-sim/api-docs/tree/main/collections), token itu diisikan ke
variabel `bearer`. `make demo-reset DEMO_LOGIN=me` membuat tokennya sendiri.

## Di server

Proyek ini berjalan di satu mesin dan tidak di-hosting. Jika Anda meng-hosting salinannya:

- Beri setiap aplikasi subdomain dari satu domain, dan tulis domain itu di `AUTH_COOKIE_DOMAIN`. Aplikasi di domain
  lain tidak pernah menerima cookie dan menampilkan semua orang sebagai belum masuk.
- Sajikan semuanya lewat https.
- Tutup port 9083 (gRPC) dari luar; hanya cms yang memanggilnya.

## Referensi

- [Referensi API autentikasi](/reference/auth/) dan [contohnya](/reference/auth-examples/)
- [gRPC autentikasi](/reference/auth-grpc/)
- [Event akun](/reference/auth-events/)
