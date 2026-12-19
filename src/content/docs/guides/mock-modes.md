---
title: Mode mock
description: Jalankan setiap bagian simulasi sendiri-sendiri dengan satu fixture rekaman.
---

Setiap repositori bisa berjalan sendiri. Bagian yang membaca stream berbagi satu fixture rekaman,
`platform/contracts/fixtures/bhi-weekday-am-peak.ndjson` (seed 42, hari kerja, 06:55:00 sampai 07:50:00),
yang direkam dari simulator.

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
dikirim ke api. Di stack lengkap, pengunjung yang belum masuk bisa memutar rekaman yang sama dari tampilan kontrol.

## Mode mock viewer

Mode mock tidak memerlukan api maupun akun. Dari repositori `viewer`:

```sh
cd ../viewer
pnpm install
pnpm dev:mock
```

Buka http://localhost:5174 di Chrome desktop, pada 1280×800 atau lebih besar, atau selebar sekitar 720 px
di samping dashboard. Fixture diputar pada 1x; http://localhost:5174/?mockRate=10 memutarnya pada 10x,
dan banner menampilkan kecepatannya jika bukan 1.

Viewer memutar salinan fixture miliknya sendiri, `public/mock/bhi-weekday-am-peak.ndjson`. Jalankan
`pnpm sync:upstream` di viewer untuk menyalinnya lagi dari `platform/contracts/fixtures` setelah fixture
berubah.

Tanpa repositori `assets` di sebelah viewer (atau dengan pointer Git LFS alih-alih file model), viewer
menampilkan adegan pengganti dengan ID yang sama, dan semua fungsi lain tetap berjalan.
