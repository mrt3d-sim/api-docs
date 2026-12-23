---
title: Masuk dan izin
description: Cara satu kali masuk berlaku untuk semua aplikasi, izin yang diperlukan setiap panggilan, dan cara skrip mendapat token.
---

Satu layanan, `auth`, menangani masuk untuk dashboard dan admin `cms`. Menonton tidak memerlukan akun:
stream, data referensi, dan konten terbit terbuka untuk semua. Akun diperlukan untuk mengendalikan simulasi dan
membuka admin.

## Cara kerjanya

1. Aplikasi mengirim browser ke http://localhost:8083/sign-in dengan alamatnya sendiri di `return_to`.
2. Orangnya masuk di halaman itu. Tidak ada layanan lain yang melihat kredensialnya.
3. `auth` mengembalikan browser ke `return_to` dengan dua cookie yang sudah dipasang.

Setelah itu aplikasi memanggil `GET /v1/session` untuk mengetahui siapa yang masuk dan apa yang boleh dilakukannya.
`return_to` di luar aplikasi yang diizinkan diganti dengan halaman awal: admin untuk orang yang boleh melakukan lebih dari
mengendalikan simulasi, dashboard untuk yang lain.

Tidak ada halaman pendaftaran. Akun dibuat lewat baris perintah (lihat
[Memulai](/guides/getting-started/#membuat-akun-pertama)), oleh orang dengan izin `users.create` dan
`users.assign_roles`, atau lewat undangan.

## Di mana tombol masuk tampil

Sebuah aplikasi hanya menampilkan cara masuk jika orang bisa mengubah sesuatu di sana.

<div class="table-scroll" role="region" aria-label="Cara masuk per aplikasi" tabindex="0">

| Aplikasi | Belum masuk | Sudah masuk |
|---|---|---|
| dashboard | Tombol "Masuk" | Menu akun |
| Admin `cms`, halaman `auth` | Halaman masuk terbuka sendiri | Menu akun |
| viewer, halaman landing, situs ini | Tidak ada | Tidak ada |

</div>

Menu akun adalah tombol bundar di header, dengan foto atau inisial orangnya. Isinya nama dan peran, "Akun saya", "Admin" untuk orang yang punya izin di
admin, dan "Keluar".

Viewer menampilkan kontrol langsungnya hanya jika browser itu sudah masuk lewat aplikasi lain dengan izin `sim.control`. Halaman
landing menautkan admin sebagai "CMS", dan admin sendiri yang meminta orangnya masuk. Di situs ini, kotak "Authentication" pada
halaman referensi hanya mengisi header permintaan uji dan tidak membuat siapa pun masuk.

## Tautan dan halaman akun

Tidak ada yang memilih kredensial untuk orang lain. `auth` membuat tautan. Pemilik akun membukanya, memilih kredensial
atau [akun Google](#masuk-dengan-google), dan langsung masuk.

<div class="table-scroll" role="region" aria-label="Tautan" tabindex="0">

| Tautan | Dibuat oleh | Berlaku |
|---|---|---|
| Undangan, untuk akun baru | orang dengan `invitations.invite` | 72 jam |
| Tautan kredensial, untuk akun yang sudah ada | admin, untuk setiap akun yang dibuat di sana; setelahnya orang dengan `users.update` | 72 jam |
| Tautan kredensial lewat surel | pemilik akun, di http://localhost:8083/forgot | 1 jam |
| Tautan untuk mengonfirmasi alamat surel baru | pemilik akun, di halaman akun | 1 jam |

</div>

Sebuah tautan hanya bisa dipakai sekali. Tautan kredensial baru dari administrator mengakhiri semua tautan kredensial
sebelumnya untuk akun itu, sedangkan tautan dari `/forgot` hanya mengakhiri tautan sebelumnya dari `/forgot`. Memakai
tautan kredensial mengakhiri semua sesi lama dan hanya menyisakan cara masuk yang dipilih di sana.

Sebuah tautan tidak pernah bisa melakukan lebih dari yang boleh dilakukan pembuatnya saat itu. Tautan berhenti berlaku jika
pembuatnya dinonaktifkan, tidak boleh lagi membuat tautan, atau tidak memiliki izin yang dimiliki atau akan didapat akun
itu. Menonaktifkan akun atau mengganti alamat surelnya juga mengakhiri tautan kredensial yang masih terbuka. Jika `auth`
tidak punya server surel, orang yang membuat tautan menyerahkannya sendiri.

Jawaban `/forgot` sama untuk setiap nama, sehingga tidak memberi tahu akun mana yang ada. Pesan hanya dikirim ke akun
aktif, dan hanya ke alamat yang sudah dikonfirmasi pemiliknya, yang berasal dari baris perintah, atau yang diisi
administrator yang masih boleh membuat tautan untuk akun itu. Tanpa server surel, `/forgot` tidak mengirim apa pun.

Setiap orang yang sudah masuk punya halaman http://localhost:8083/account. Foto bisa diunggah di sana; selama akun Google
tertaut, yang tampil adalah foto dari Google. Mengganti alamat surel di sana, memilih
kredensial baru, serta menautkan atau melepas Google meminta kredensial yang sekarang. Akun
yang hanya punya Google perlu masuk lewat Google dalam 15 menit terakhir sebagai gantinya. Kredensial baru dan melepas
Google mengakhiri semua sesi lain. Lewat gRPC, mengganti alamat sendiri dan membuat tautan kredensial untuk diri sendiri
ditolak dengan `self_forbidden`.

Alamat surel baru untuk akun sendiri hanya berlaku setelah pemiliknya membuka tautan yang dikirim `auth` ke alamat itu,
dalam keadaan masuk dengan akun yang sama. Sampai saat itu alamat lama tetap dipakai, dan menerima pesan tentang permintaan
itu. Tanpa server surel, tidak ada yang bisa memberi dirinya alamat lain. Alamat yang diisi administrator langsung berlaku.

## Masuk dengan Google

Google hanya bisa dipakai masuk ke akun yang sudah ditautkan dan tidak pernah membuat akun. Pemilik akun menautkannya di
halaman akun, dengan undangan (Google harus sudah memverifikasi alamat yang diundang), atau dengan tautan kredensial.
Melepas Google ditolak selama Google adalah satu-satunya cara masuk.

Fitur ini mati sampai `AUTH_GOOGLE_CLIENT_ID` dan `AUTH_GOOGLE_CLIENT_KEY` diisi dua-duanya di `platform/.env`; jika hanya
satu yang diisi, `auth` tidak mau berjalan. Alamat pengalihan yang diisikan di konsol Google adalah `AUTH_PUBLIC_ORIGIN`
diikuti `/google/callback`, di mesin ini http://localhost:8083/google/callback.

Fitur ini hanya diuji dengan penyedia tiruan, belum pernah dengan Google sendiri.

## Cookie

<div class="table-scroll" role="region" aria-label="Cookie" tabindex="0">

| Cookie | Isi | Dikirim ke | Masa berlaku |
|---|---|---|---|
| `mrt3d_access` | Token akses | Semua layanan (path `/`) | 10 menit |
| `mrt3d_refresh`, lewat https `__Host-mrt3d_refresh` | Kode sekali pakai untuk mendapat cookie baru | Hanya `auth` (path `/v1/session`, lewat https `/`) | 12 jam tanpa dipakai, paling lama 7 hari |

</div>

Keduanya `HttpOnly`, sehingga skrip di halaman tidak bisa membacanya, dan `SameSite=Lax`. Keduanya `Secure` jika
`auth` disajikan lewat https. Browser menghapusnya saat ditutup.

Tiga cookie lain tidak membuat siapa pun masuk: `mrt3d_device` menandai browser yang pernah dipakai masuk, sehingga
percobaan yang salah dari tempat lain tidak menghalangi penggunanya, `mrt3d_google` ada selama orangnya berada di Google,
paling lama 10 menit, dan `mrt3d_prefs` menyimpan tema, bahasa, dan pilihan aksesibilitas selama satu tahun, misalnya
`theme=dark&lang=en&text=large`. Lewat https, dua yang pertama juga berawalan `__Host-`. Semua aplikasi membaca dan menulis
`mrt3d_prefs`, jadi cookie itu tidak `HttpOnly`; tidak ada yang bergantung padanya.

Saat sebuah panggilan menjawab 401, aplikasi mengirim `POST /v1/session/refresh` satu kali, lalu mengulang
panggilannya. Jika pembaruan itu juga menjawab 401, sesinya sudah berakhir dan orangnya perlu masuk lagi. Cookie
pembaruan yang datang lagi lebih dari 10 detik setelah dipakai mengakhiri sesi, karena berarti ada salinannya.

Cookie terikat pada nama host dan mengabaikan port, jadi di satu mesin semua aplikasi berbagi cookie yang sama. Buka
setiap aplikasi di `localhost`, jangan di `127.0.0.1`.

## Token akses

Token ini adalah JWT yang ditandatangani dengan ES256. Sebuah layanan memeriksa tanda tangannya dengan kunci publik di
http://localhost:8083/.well-known/jwks.json serta memeriksa tipe, penerbit, audiens, dan masa berlakunya. Lalu layanan itu
membaca id akun (`sub`), nama pengguna (`login`), versi keamanan (`ver`), dan izin (`perms`), tanpa perlu bertanya ke
`auth`.

Token juga bisa memuat nama tampilan (`name`) dan kode peran (`roles`). Keduanya hanya untuk menampilkan siapa yang masuk:
layanan harus tetap bekerja tanpa keduanya, dan tidak memutuskan apa pun dari sana. `GET /v1/session` memberi `roles` untuk keperluan
yang sama; yang boleh dilakukan orangnya ada di `permissions`.

## Saat hak atau kredensial berubah

Versi keamanan sebuah akun naik pada setiap perubahan di bawah, dan `auth` menerbitkan satu [event akun](/reference/auth-events/):

<div class="table-scroll" role="region" aria-label="Event akun" tabindex="0">

| Event | Terbit saat |
|---|---|
| `user.disabled` | Akun dinonaktifkan |
| `user.roles_changed` | Peran akun berubah, atau izin salah satu perannya |
| `user.deleted` | Akun dihapus |
| `user.credentials_changed` | Kredensial baru, lewat halaman akun, tautan, atau baris perintah; atau Google ditautkan atau dilepas |
| `user.sessions_ended` | Sesi diakhiri dari luar: oleh administrator, oleh orangnya dari browser lain, atau karena cookie pembaruan yang sudah dipakai datang lagi terlambat |

</div>

Bagi penerimanya, kelima event berarti sama. Api dan cms membaca `user_id` dan `security_version`, menyimpan angka itu sebagai batas
bawah selama 15 menit, dan menolak token akun itu dengan `ver` yang lebih rendah. Ini berlaku sekitar satu detik setelah perubahan,
juga untuk kredensial baru. Browser yang sesinya masih berjalan mendapat token baru saat memperbarui cookie-nya; skrip perlu token baru.

Event dikirim paling banyak sekali. Tanpa RabbitMQ, event itu hilang dan token lama tetap berlaku sampai 10 menitnya habis.

"Keluar" tidak mengirim event. Browser itu kehilangan cookie-nya, tetapi salinan token akses
masih diterima api dan cms paling lama 10 menit. `auth` langsung menolaknya, begitu juga penerbitan dan pemulihan rilis di cms,
karena cms bertanya dulu ke `auth`.

## Izin yang diperlukan setiap panggilan

Izin ditulis sebagai `<module>.<action>`. Panggilan simulasi yang hanya membaca tidak memerlukan izin.

<div class="table-scroll" role="region" aria-label="Izin per panggilan" tabindex="0">

| Panggilan | Perlu | Diperiksa oleh |
|---|---|---|
| Permintaan `GET` dan WebSocket api | tidak ada | |
| `/api/v1/control/*` di api | `sim.control` | api, di token |
| Konten terbit di cms, dan mengirim masukan di halaman landing | tidak ada | |
| `GET /api/v1/preview` di cms | `content.view` dan `station_facts.view` di cookie, atau kunci pratinjau di header | cms |
| Satu halaman admin | izin `view` halaman itu, misalnya `content.view` | cms, di token |
| Menyimpan draf | `content.view` dan `content.update`, atau dua izin yang sama dari `station_facts` | cms, di token |
| Menerbitkan atau memulihkan rilis | `releases.publish` atau `releases.restore` | cms, yang bertanya ke `auth` saat itu juga |
| Membaca masukan pengunjung, mengatur statusnya, menulis catatan | `content.update` | cms, di token |
| Menerbitkan, menarik kembali, atau menghapus masukan, dan melihat alamat surel pengirimnya | `releases.publish` | cms, yang bertanya ke `auth` saat itu juga; untuk alamat surel, di token |
| Pengguna, peran, undangan, log audit | per panggilan, lihat [gRPC autentikasi](/reference/auth-grpc/#calls) | `auth`, di basis datanya |

</div>

Dua aturan lain selalu berlaku. Tidak ada yang memberi atau mencabut izin yang tidak dimilikinya sendiri, misalnya lewat
peran. Tidak ada pula yang mengelola akun dengan izin yang tidak dimilikinya.

Akun mendapat izin dari perannya. Empat peran ini tersedia sejak awal:

<div class="table-scroll" role="region" aria-label="Peran" tabindex="0">

| Peran | Izin |
|---|---|
| `owner` | Semua izin; peran ini tidak bisa diubah |
| `editor` | `content.view`, `content.update`, `station_facts.view`, `station_facts.update`, `releases.view`, `revisions.view` |
| `operator` | `sim.control` |
| `viewer` | `content.view`, `station_facts.view`, `releases.view`, `revisions.view` |

</div>

Peran lain dibuat di admin. Kode peran baru tidak boleh berupa kata yang dipakai di alamat admin, misalnya `new` atau `matrix`:
`auth` menolaknya dengan `reserved_code`. Daftarnya ada di [CreateRole](/reference/auth-grpc/#call-CreateRole).
Satu akun atau undangan memiliki paling banyak 32 peran; lebih dari itu ditolak dengan `too_many_roles`.

Satu akun boleh mengirim 20 panggilan kontrol sekaligus, lalu 5 per detik. Di atas itu, api menjawab 429 `rate_limited` dan
tidak mengirim perintahnya: tunggu satu detik, lalu coba lagi. Jawaban 401, 403, dan 429 dijelaskan di
[Kontrol demo](/guides/demo-controls/#kode-status).

## Token untuk skrip

Skrip mengirim token yang sama di header. Perintah berikut mencetak satu token untuk akun `me`; pakai nama pengguna Anda
sendiri. Akun itu harus memiliki izin untuk panggilan yang Anda kirim.

```sh
cd ../platform
BEARER=$(docker compose exec -T auth /auth token mint --login me)
curl -sS -X POST http://localhost:8080/api/v1/control/pause -H "Authorization: Bearer $BEARER"
```

Di stack `make up`, perintah itu berjalan tanpa pengaturan tambahan, lihat
[kunci penanda tangan](/guides/getting-started/#kunci-penanda-tangan).

Panggilan kontrol api dan panggilan gRPC `auth` membaca token dari header. Cms dan `/v1/session` hanya membaca cookie:
tanpa cookie, `/v1/session` menjawab `signed_out`.

Perintah itu membuka sesi 10 menit untuk tokennya. Sesi ini ada di daftar halaman akun bersama sesi lain. Jika sesi itu
diakhiri di sana, `auth` langsung menolak tokennya, dan api sekitar satu detik kemudian.

Token berlaku 10 menit, jadi buat yang baru setiap kali skrip dijalankan dan jangan disimpan. Di
[koleksi Bruno dan Postman](https://github.com/mrt3d-sim/api-docs/tree/main/collections), token itu diisikan ke
variabel `bearer`. `make demo-reset DEMO_LOGIN=me` membuat tokennya sendiri.

## Panggilan gRPC dari skrip

Dengan `BEARER` yang sama, perintah ini bertanya ke `auth` apakah akun itu saat ini boleh mengendalikan simulasi. Setiap
akun boleh bertanya tentang dirinya sendiri. Jalankan `pnpm install` di `api-docs` sekali; `buf` ikut terpasang:

```sh
cd ../api-docs
pnpm exec buf curl --schema contracts/auth --protocol grpc --http2-prior-knowledge -H "Authorization: Bearer $BEARER" -d '{"permission":"sim.control"}' http://localhost:9083/mrt3d.auth.v1.AccessService/CheckPermission
```

```text
{
  "allowed": true,
  "securityVersion": 1
}
```

Saat sebuah aturan menolak panggilan, trailer `x-reason` menyebut alasannya, misalnya `session_ended`; tambahkan `-v`
untuk melihatnya. `UNAVAILABLE` (basis data tidak menjawab dalam 2 detik) dan `OUT_OF_RANGE` (pesan lebih dari 64 KiB) tidak punya alasan. Semua alasan ada
di [gRPC autentikasi](/reference/auth-grpc/#rules).

## Di server

`make up` menjalankan proyek ini di satu mesin. Jika Anda meng-hosting-nya:

- Beri setiap aplikasi subdomain dari satu domain, dan tulis domain itu di `AUTH_COOKIE_DOMAIN`. Aplikasi di domain
  lain tidak pernah menerima cookie dan menampilkan semua orang sebagai belum masuk. Jangan pakai domain itu untuk hal lain,
  karena setiap host di bawahnya menerima cookie akses.
- Sajikan semuanya lewat https, dan tulis alamat https `auth` di `AUTH_PUBLIC_ORIGIN`: hanya dengan begitu cookie-nya
  `Secure`. `AUTH_ALLOWED_ORIGINS` berisi alamat aplikasi-aplikasinya, dan `CONTROL_ALLOWED_ORIGINS` milik api berisi
  alamat yang mengirim kontrol dengan cookie.
- Atur reverse proxy agar menimpa satu header dengan alamat browser, dan tulis nama header itu di `AUTH_CLIENT_ADDRESS_HEADER`.
  Tanpa itu, semua orang berbagi satu batas percobaan masuk.
- Buat kunci penanda tangan dengan `auth key generate` dan simpan di luar container: sebagai `AUTH_SIGNING_KEY`, atau di sebuah volume
  dengan path file-nya di `AUTH_KEY_FILE`. Jangan isi `AUTH_DEV_MODE`. Tanpa kunci, `auth` lalu tidak mau berjalan, sehingga kunci
  tidak pernah diam-diam berganti. File compose `platform` mengisinya dengan `true`; tulis `AUTH_DEV_MODE=` yang kosong di `.env`.
- Untuk mengganti kunci, pindahkan yang lama ke `AUTH_SIGNING_KEY_PREVIOUS` selama 15 menit.
- Tutup port 9083 (gRPC) dari luar; hanya cms yang memanggilnya.

## Referensi

- [Referensi API autentikasi](/reference/auth/) dan [contohnya](/reference/auth-examples/)
- [gRPC autentikasi](/reference/auth-grpc/)
- [Event akun](/reference/auth-events/)
