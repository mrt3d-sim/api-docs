---
title: Memulai
description: Jalankan stack stasiun simulasi dengan make up, buka setiap layanan, dan jalankan situs dokumentasi ini sendiri.
---

Panduan ini menjalankan seluruh simulasi di satu mesin. Semua yang ditampilkannya adalah data simulasi. Untuk melihatnya tanpa
memasang apa pun, buka https://mrt3d.didapatria.com di browser; menonton tidak memerlukan akun.

## Sebelum clone

Seluruh stack memerlukan repositori `platform`, yang bersifat privat: hanya anggota organisasi
`mrt3d-sim` yang bisa meng-clone-nya. Sembilan repositori lainnya publik. Tanpa akses ke `platform`, Anda
tetap bisa menjalankan:

- [dashboard](https://github.com/mrt3d-sim/dashboard) dan
  [viewer](https://github.com/mrt3d-sim/viewer) dalam [mode mock](/guides/mock-modes/); keduanya membawa
  salinan fixture rekaman
- [simulator](https://github.com/mrt3d-sim/simulator) dengan `go run ./cmd/simulator --stdout`
- [api](https://github.com/mrt3d-sim/api) dalam mode replay, dengan rekaman pendek di repositorinya:
  `go run ./cmd/api --replay testdata/mini.ndjson`
- halaman landing [web](https://github.com/mrt3d-sim/web)
- [cms](https://github.com/mrt3d-sim/cms) dengan Docker dan PostgreSQL-nya sendiri, seperti di README-nya
- layanan [auth](https://github.com/mrt3d-sim/auth) dengan cara yang sama
- [situs dokumentasi ini](#menjalankan-situs-dokumentasi-ini-sendiri)

## Clone repositori berdampingan

`platform` membangun setiap layanan dari `../<repo>`, jadi semua repositori harus berada berdampingan
dalam satu folder (nama folder bebas). File model di `assets` memakai Git LFS.

```sh
mkdir mrt3d-sim
cd mrt3d-sim
git lfs install
git clone https://github.com/mrt3d-sim/platform.git
git clone https://github.com/mrt3d-sim/simulator.git
git clone https://github.com/mrt3d-sim/api.git
git clone https://github.com/mrt3d-sim/auth.git
git clone https://github.com/mrt3d-sim/cms.git
git clone https://github.com/mrt3d-sim/web.git
git clone https://github.com/mrt3d-sim/api-docs.git
git clone https://github.com/mrt3d-sim/dashboard.git
git clone https://github.com/mrt3d-sim/viewer.git
git clone https://github.com/mrt3d-sim/assets.git
```

## Prasyarat

- Daemon Docker yang berjalan dengan plugin `docker compose` (Makefile beralih ke `docker-compose` jika
  plugin tidak ada). OrbStack juga bisa.
- Git dengan Git LFS: `brew install git git-lfs`.
- Node 24 atau lebih baru (`.nvmrc` memakai 26) dan pnpm pada versi di field `packageManager` setiap
  repositori (api-docs memakai 11.9.0): `brew install node pnpm`. Node dari Homebrew tidak menyertakan corepack.
- Go, hanya untuk menjalankan api atau simulator di luar Docker (lihat [Mode mock](/guides/mock-modes/)).

## Menjalankan stack

Lanjutkan di folder `mrt3d-sim` dari langkah sebelumnya. `make up` membangun dan menjalankan setiap
layanan beserta RabbitMQ dan PostgreSQL, dan baru selesai ketika semua health check lolos (menunggu
paling lama 180 detik).

```sh
cd platform
make up
make ps
```

Pada pemakaian pertama, `make up` juga mengisi cms yang masih kosong dengan konten halaman landing, dari
`web/src/content/bundle.json`. Ini terjadi sekali saja: draf atau rilis yang sudah ada tidak pernah diubah.

Setiap layanan punya peran sendiri di PostgreSQL dan pengguna sendiri di RabbitMQ; tidak ada akun tamu. `make up` membuat
kuncinya sekali dan menulisnya ke file `.env` di `platform`. Git mengabaikan file itu. Jalankan stack dengan `make up`, bukan
`docker compose up`, karena hanya `make up` yang menyiapkan peran dan penggunanya.

`make ps` menampilkan status stack. Baca stasiun simulasi sekali untuk memastikan stack berjalan:

```sh
curl -sS http://localhost:8080/api/v1/state
```

Untuk mengirim permintaan apa pun ke api, cms, dan auth tanpa menulisnya sendiri, impor
[koleksi Bruno atau Postman](https://github.com/mrt3d-sim/api-docs/tree/main/collections).

Perintah-perintah berikut diawali `cd ../<repo>`, yang berfungsi dari repositori clone mana pun.

Hentikan semuanya dengan:

```sh
cd ../platform
make down
```

## Membuat akun pertama

Menonton simulasi tidak memerlukan akun. Kontrol langsung dan admin memerlukannya, dan tidak ada halaman
pendaftaran. Buat akun Anda sekali saja, dengan nama pengguna Anda sebagai ganti `me`:

```sh
cd ../platform
docker compose exec auth /auth user create --login me --role owner
```

Perintah itu menanyakan kredensial dua kali dan tidak menampilkan apa pun saat Anda mengetik; panjangnya minimal
15 karakter. Lalu tekan "Masuk" di dashboard, atau buka admin di http://localhost:8082. Viewer, halaman landing, dan situs
ini [tidak punya tombol masuk](/guides/sign-in/#di-mana-tombol-masuk-tampil). Pakai `localhost` di setiap alamat, bukan `127.0.0.1`: status masuk terikat pada nama itu.

Orang lain mendapat akun dari Anda, lewat undangan di admin. Surelnya tetap di mesin ini; baca di
http://localhost:8025. Lihat [Masuk dan izin](/guides/sign-in/).

### Kunci penanda tangan

`auth` menandatangani setiap token, juga yang untuk skrip. File compose `platform` mengisi `AUTH_DEV_MODE` dengan `true`, karena
stack ini untuk satu mesin: tanpa kunci, `auth` lalu membuatnya sendiri saat mulai dan menyimpannya di dalam container-nya,
jadi langkah ini boleh dilewati. Container baru, misalnya setelah `make up` membangun
versi baru, membuat kunci baru: token skrip dari sebelumnya tidak berlaku lagi, dan browser memperbarui sendiri. Untuk
memakai satu kunci tetap, cetak kuncinya:

```sh
cd ../platform
docker compose exec -T auth /auth key generate
```

Tulis nilainya di file `.env` di `platform` sebagai `AUTH_SIGNING_KEY`, lalu jalankan `make up` lagi. Jangan pernah
meng-commit kunci itu.

Tanpa `AUTH_DEV_MODE`, `auth` tidak mau berjalan jika kuncinya tidak ada. Itu yang diperlukan
[di server](/guides/sign-in/#di-server).

## Yang dijalankan

Semua port hanya dibuka di `127.0.0.1`.

<div class="table-scroll" role="region" aria-label="Layanan dan port" tabindex="0">

| Layanan | Port | Buka |
|---|---|---|
| api | 8080 | REST `/api/v1/*`, WebSocket, `/healthz`, `/readyz` |
| simulator | 8081 | hanya endpoint health |
| auth | 8083 / 9083 | http://localhost:8083/sign-in, http://localhost:8083/account, `/v1/session`, `/healthz`, `/readyz` / gRPC, untuk layanan lain dan skrip |
| cms | 8082 | admin di http://localhost:8082, API konten `/api/v1/*`, `/healthz`, `/readyz` |
| web | 4321 | halaman landing berbahasa Indonesia di http://localhost:4321/, berbahasa Inggris di http://localhost:4321/en/ |
| api-docs | 4322 | http://localhost:4322 |
| dashboard | 5173 | http://localhost:5173 |
| viewer | 5174 | http://localhost:5174 |
| RabbitMQ | 5672 / 15672 | AMQP / UI manajemen di http://localhost:15672, pengguna `mrt3d_admin` dengan `MQ_ADMIN_KEY` dari `platform/.env` |
| PostgreSQL | 5432 | basis data |
| Mailpit | 8025 | surel yang dikirim auth di mesin ini: http://localhost:8025 |

</div>

`make up` menjalankan layanan aplikasi hanya jika repositorinya berisi `Dockerfile`.

### Kunjungan pertama

Viewer dan dashboard masing-masing membuka tur enam langkah saat pertama kali Anda kunjungi di sebuah browser. "Lewati tur"
menutupnya, dan "Buka tur" di "Bantuan" menampilkannya lagi.

Simulasi mengikuti waktu di Jakarta. Karena itu, di luar jam sibuk pagi hari kerja, viewer terbuka dengan rekaman jam sibuk
tersebut, dan "Lihat waktu nyata" menampilkan stasiun saat ini. Dashboard terbuka di waktu nyata. Lihat
[rekaman jam sibuk](/guides/mock-modes/#rekaman-jam-sibuk).

## Mengatur ulang demo

Kembalikan simulator ke keadaan awal demo: seed 42, hari kerja, 07:35:00, 1x, tanpa insiden. `DEMO_LOGIN` adalah
nama pengguna akun yang boleh mengendalikan simulasi (peran `owner` atau `operator`).

```sh
cd ../platform
make demo-reset DEMO_LOGIN=me
```

Lihat [Kontrol demo](/guides/demo-controls/) untuk setiap panggilan kontrol.

## Menjalankan situs dokumentasi ini sendiri

Situs ini berupa build statis dan tidak memerlukan backend. Salinan kontraknya sudah ada di repositori ini:

```sh
cd ../api-docs
pnpm install
pnpm dev
```

Server pengembangan mendengarkan di http://localhost:4322. Untuk membuat situs statis:

```sh
cd ../api-docs
pnpm build
```

`pnpm build` memvalidasi kontrak di `contracts/` terlebih dahulu dan gagal jika ada kontrak yang tidak
valid. Salinan itu berasal dari `platform`; di sana Anda juga bisa memvalidasi aslinya:

```sh
cd ../platform
make lint-contracts
```

## Selanjutnya

- [Arsitektur](/guides/architecture/)
- [Mode mock](/guides/mock-modes/)
- [Kontrol demo](/guides/demo-controls/)
- [Masuk dan izin](/guides/sign-in/)
- [Referensi REST API](/reference/rest/)
- [Referensi API konten](/reference/content/)
- [Referensi API autentikasi](/reference/auth/)
