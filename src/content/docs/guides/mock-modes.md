---
title: Mode mock
description: Jalankan setiap bagian simulasi sendiri-sendiri dengan satu fixture rekaman, dan apa itu rekaman jam sibuk di stack lengkap.
---

Setiap repositori bisa berjalan sendiri. Bagian yang membaca stream berbagi satu fixture rekaman,
`platform/contracts/fixtures/bhi-weekday-am-peak.ndjson` (seed 42, hari kerja, 06:55:00 sampai 07:50:00),
yang direkam dari simulator. File `bhi-weekday-am-peak.history.json` di sebelahnya berisi 110 menit sebelum rekaman, supaya
grafiknya penuh sejak detik pertama.

<div class="table-scroll" role="region" aria-label="Mode mandiri per bagian" tabindex="0">

| Bagian | Mode mandiri |
|---|---|
| simulator | `--stdout`: tanpa RabbitMQ, event NDJSON ke stdout; mode rekam menulis fixture |
| api | Mode replay: memutar fixture, kontrol menjawab 409 |
| dashboard | Mode mock: memutar fixture; kontrolnya mengatur pemutaran di browser Anda |
| viewer | Mode mock: memutar fixture |
| auth | Memerlukan PostgreSQL dan kunci penanda tangan, atau `AUTH_DEV_MODE=true` di mesin sendiri; tanpa RabbitMQ, event akun tidak diterbitkan |
| cms | Hanya memerlukan PostgreSQL; tanpa auth, admin tidak bisa dibuka |
| web | Build statis, tanpa backend |
| api-docs | Build statis, tanpa backend |

</div>

Dashboard dan viewer juga bisa memutar rekaman ini saat tersambung ke api. Itu bukan mode mandiri, lihat
[rekaman jam sibuk](#rekaman-jam-sibuk). Ketiganya mudah tertukar:

<div class="table-scroll" role="region" aria-label="Tiga cara memutar rekaman" tabindex="0">

| Nama | Yang memutar fixture | Tempat | Kontrol |
|---|---|---|---|
| Mode replay | Api, untuk semua kliennya | Mesin Anda, dengan `--replay` atau `REPLAY_FIXTURE` | 409 `replay_mode` |
| Mode mock | Dashboard atau viewer, tanpa api | Mesin Anda, dengan `pnpm dev:mock` | Di dashboard, hanya untuk pemutaran ini |
| Rekaman jam sibuk | Dashboard atau viewer, di satu tab browser, sebagai ganti stream dari api | Stack lengkap dari `make up` dan situs yang di-hosting | Di dashboard, hanya untuk tab ini |

</div>

## Rekaman jam sibuk

Simulasi mengikuti waktu di Jakarta, jadi hampir sepanjang hari stasiunnya sepi, dan pada malam hari tutup. Kedua aplikasi
terbuka di waktu nyata pada jam berapa pun. Untuk melihat stasiun yang ramai, pilih rekaman pagi hari kerja, di stack lengkap maupun
di situs yang di-hosting. Rekaman itu berjalan di browser: api, simulator, dan pengunjung lain tidak terpengaruh.

- **Di viewer**, tekan jam, lalu "Lihat jam sibuk". Saat stasiun sepi atau tutup, bilah di bagian atas punya tombol yang sama.
  Selama rekaman diputar, bilah itu menyebutkannya dan punya tombol "Lihat waktu nyata".
- **Di dashboard**, tombol "Lihat jam sibuk" ada di halaman stasiun yang tutup dan di tampilan kontrol untuk orang yang tidak
  boleh mengendalikan simulasi. Yang diputar adalah rekaman yang sama. "Lihat waktu nyata" untuk kembali.
- **Cip mode di samping jam selalu menyebut yang mana**: "Rekaman jam sibuk" atau, misalnya, "Waktu nyata".

Parameter `replay` di alamat menentukannya untuk kedua aplikasi:

<div class="table-scroll" role="region" aria-label="Nilai replay" tabindex="0">

| `replay` | Yang tampil |
|---|---|
| tidak ada, atau `off` | Stream dari api, pada jam berapa pun |
| waktu Unix dalam detik | Rekaman. Angkanya adalah saat pesan pertamanya seharusnya diputar, jadi setiap tab dengan angka yang sama menampilkan detik yang sama. Setelah 55 menit rekaman mulai lagi |

</div>

Tombol-tombol itu memperbarui alamatnya, dan tautan antara kedua aplikasi membawa `replay`. Jadi orang yang mengikuti tautan
melihat hal yang sama di keduanya. Dua aplikasi yang dibuka sendiri-sendiri bisa berbeda: satu di waktu nyata, satu lagi
memutar rekaman.

Viewer punya satu rekaman lagi, juga dari simulator: Minggu pagi saat Car Free Day, pukul 06.55 sampai 07.50. Tekan jam, lalu
"Car Free Day, Minggu pagi". Cip modenya "Rekaman Minggu", dan parameternya `carfree`, juga dengan waktu Unix. Dashboard tidak
memutar rekaman ini: selama rekaman itu diputar, tautan ke dashboard membuka waktu nyata.

## Mode replay api

Replay tidak memerlukan simulator maupun RabbitMQ. Dari repositori `api`:

```sh
cd ../api
go run ./cmd/api --replay ../platform/contracts/fixtures/bhi-weekday-am-peak.ndjson
```

Tempo fixture mengikuti jeda antar-waktu `emitted_at`, dibagi `--replay-speed` (bawaan 1; 0 berarti
tanpa jeda). Replay berhenti dengan rapi di akhir file: state terakhir tetap disajikan dan klien
WebSocket tetap tersambung.

Endpoint kontrol menjawab 409 dengan reason `replay_mode`, dengan atau tanpa token akses:

```sh
curl -sS -X POST http://localhost:8080/api/v1/control/pause
```

Di stack compose, kontainer api membaca path fixture dari `REPLAY_FIXTURE`; file compose platform
me-mount `contracts/fixtures` ke `/fixtures` di kontainer itu.

```sh
cd ../platform
REPLAY_FIXTURE=/fixtures/bhi-weekday-am-peak.ndjson make up
```

## Mode mock dashboard

Dari repositori `dashboard`:

```sh
cd ../dashboard
pnpm install
pnpm dev:mock
```

Buka http://localhost:5173. Fixture diputar pada 1x (55 menit, peringatan pertama setelah sekitar 10
menit). Untuk demo yang lebih cepat, buka http://localhost:5173/?mockRate=10: pemutaran 10x, peringatan
pertama setelah sekitar 1 menit, satu putaran penuh sekitar 5,5 menit.

Mode mock tidak memerlukan akun. Kontrolnya menjeda, mempercepat, dan melompat di dalam rekaman, dan tidak ada yang
dikirim ke api. Di sini tidak ada "Lihat waktu nyata", karena tidak ada stream untuk kembali.

## Mode mock viewer

Mode mock tidak memerlukan api maupun akun. Dari repositori `viewer`:

```sh
cd ../viewer
pnpm install
pnpm dev:mock
```

Buka http://localhost:5174 di Chrome desktop, pada 1280×800 atau lebih besar, atau selebar sekitar 720 px
di samping dashboard. Fixture diputar pada 1x; http://localhost:5174/?mockRate=10 memutarnya pada 10x.
Tekan jam untuk melihat kecepatannya. Cip mode menyebut "Rekaman", tidak ada bilah di bagian atas, dan `replay` tidak
berpengaruh.

Viewer memutar salinan fixture miliknya sendiri, `public/mock/bhi-weekday-am-peak.ndjson` dan file di
sebelahnya. Jalankan `pnpm sync:upstream` di viewer untuk menyalin keduanya lagi dari
`platform/contracts/fixtures` setelah fixture berubah.

Tanpa repositori `assets` di sebelah viewer (atau dengan pointer Git LFS alih-alih file model), viewer
menampilkan adegan pengganti dengan ID yang sama, dan semua fungsi lain tetap berjalan.
