---
title: Kontrol demo
description: Kendalikan simulasi dengan curl ke endpoint kontrol, dengan body permintaan dari kontrak.
---

Endpoint kontrol mengubah jam simulasi dan menyuntikkan insiden simulasi. Endpoint ini disajikan oleh api
di http://localhost:8080 dan memerlukan stack yang sedang berjalan (lihat [Memulai](/guides/getting-started/)).
Setiap body permintaan di bawah adalah contoh dari kontrak OpenAPI; halaman
[Contoh REST](/reference/rest-examples/) mencantumkan semuanya beserta responsnya.

Setiap panggilan diteruskan ke simulator sebagai perintah. Api menjawab setelah simulator membalas.

Tab viewer atau dashboard yang memutar [rekaman jam sibuk](/guides/mock-modes/#rekaman-jam-sibuk) tidak mengikuti panggilan
ini. Tekan "Lihat waktu nyata" di sana terlebih dahulu.

## Akses

Setiap panggilan di bawah memerlukan token akses dari akun dengan izin `sim.control` (peran `owner` atau
`operator`). Isi `BEARER` terlebih dahulu, dengan nama pengguna Anda sebagai ganti `me`; token berlaku 10 menit:

```sh
cd ../platform
BEARER=$(docker compose exec -T auth /auth token mint --login me)
```

Di dashboard Anda cukup masuk, dan browser mengirim token itu sebagai cookie. Lihat
[Masuk dan izin](/guides/sign-in/).

Dengan cookie, kontrol hanya diterima dari alamat di `CONTROL_ALLOWED_ORIGINS`: bawaannya dashboard
(http://localhost:5173) dan viewer (http://localhost:5174). Halaman lain mendapat 403 `origin`. Token di header berlaku
dari skrip dan dari halaman setiap alamat di `CORS_ALLOWED_ORIGINS`.

Satu akun boleh mengirim 20 kontrol sekaligus, lalu 5 per detik. Di atas itu, api menjawab 429 dan tidak mengirim perintahnya.

## Kecepatan

```sh
curl -sS -X POST http://localhost:8080/api/v1/control/speed -H "Authorization: Bearer $BEARER" -H 'Content-Type: application/json' -d '{"multiplier":10}'
```

## Jeda dan lanjut

```sh
curl -sS -X POST http://localhost:8080/api/v1/control/pause -H "Authorization: Bearer $BEARER"
curl -sS -X POST http://localhost:8080/api/v1/control/resume -H "Authorization: Bearer $BEARER"
```

## Lompat ke suatu waktu

```sh
curl -sS -X POST http://localhost:8080/api/v1/control/jump -H "Authorization: Bearer $BEARER" -H 'Content-Type: application/json' -d '{"time":"07:25:00"}'
```

## Jenis hari

```sh
curl -sS -X POST http://localhost:8080/api/v1/control/day-type -H "Authorization: Bearer $BEARER" -H 'Content-Type: application/json' -d '{"day_type":"weekend_holiday"}'
```

## Kembali ke waktu nyata

Keluar dari semua mode demo: jam simulasi kembali mengikuti waktu WIB saat ini pada 1x, tidak dijeda,
dengan jenis hari sesuai tanggal hari ini. Insiden dan peringatan dihapus.

```sh
curl -sS -X POST http://localhost:8080/api/v1/control/realtime -H "Authorization: Bearer $BEARER"
```

## Menyuntikkan insiden

Fasilitas tidak beroperasi:

```sh
curl -sS -X POST http://localhost:8080/api/v1/control/incidents -H "Authorization: Bearer $BEARER" -H 'Content-Type: application/json' -d '{"type":"facility_out_of_service","facility_id":"ESC-P2"}'
```

Keterlambatan kereta:

```sh
curl -sS -X POST http://localhost:8080/api/v1/control/incidents -H "Authorization: Bearer $BEARER" -H 'Content-Type: application/json' -d '{"type":"train_delay","delay_minutes":5}'
```

Penyuntikan yang berhasil menjawab 201 dengan `incident_id` baru di body.

### Id fasilitas

Id yang ada berasal dari api:

```sh
curl -sS http://localhost:8080/api/v1/stations/BHI/facilities
```

Pola `facility_id` di kontrak lebih luas daripada daftar ini: sebuah id bisa cocok dengan pola tetapi
tetap ditolak dengan `unknown_facility`. Penomorannya adalah asumsi.

<div class="table-scroll" role="region" aria-label="Id fasilitas" tabindex="0">

| Id | Jenis | Level | Lokasi |
|---|---|---|---|
| `ESC-C1`, `ESC-C2`, `ESC-C3`, `ESC-C4` | `escalator` | `concourse` | Jalan ke concourse, Pintu Masuk A, B, D, E |
| `STR-C1`, `STR-C2`, `STR-C3`, `STR-C4` | `stair` | `concourse` | Jalan ke concourse, Pintu Masuk A, B, E, F |
| `LFT-2`, `LFT-3` | `lift` | `concourse` | Jalan ke concourse, Pintu Masuk D/E, B |
| `ESC-P1`, `ESC-P2` | `escalator` | `platform` | Concourse ke peron |
| `STR-P1`, `STR-P2`, `STR-P3` | `stair` | `platform` | Concourse ke peron |
| `LFT-1` | `lift` | `platform` | Concourse ke peron |
| `GATE-1`, `GATE-2` | `gate_array` | `concourse` | Ujung selatan dan utara area berbayar |
| `PSD-1`, `PSD-2` | `platform_screen_doors` | `platform` | Satu set per jalur |

</div>

## Menghapus insiden

Isi `INCIDENT_ID` dengan `incident_id` dari respons penyuntikan (nilai di bawah adalah contoh kontrak),
lalu hapus insidennya:

```sh
INCIDENT_ID=inc-0001
curl -sS -X DELETE http://localhost:8080/api/v1/control/incidents/$INCIDENT_ID -H "Authorization: Bearer $BEARER"
```

## Reset

Kembali ke keadaan awal demo. Inilah yang dikirim `make demo-reset DEMO_LOGIN=me`.

```sh
curl -sS -X POST http://localhost:8080/api/v1/control/reset -H "Authorization: Bearer $BEARER" -H 'Content-Type: application/json' -d '{"seed":42,"day_type":"weekday","time":"07:35:00","multiplier":1}'
```

## Kode status

Setiap body error memiliki kunci `reason` yang stabil.

<div class="table-scroll" role="region" aria-label="Kode status" tabindex="0">

| Status | Arti | Yang perlu dilakukan |
|---|---|---|
| 400 | Input tidak valid | Perbaiki field yang tercantum di `details`, lalu kirim lagi |
| 401 | `unauthenticated`: tidak ada token yang valid. `token_stale`: hak atau kredensial akun berubah, atau sesinya diakhiri, setelah token dibuat | Buat token baru, lihat [Akses](#akses) |
| 403 | `permission_denied`: akun tidak memiliki `sim.control`. `origin`: cookie dari halaman yang tidak ada di `CONTROL_ALLOWED_ORIGINS` | Pakai akun dengan peran `operator`, atau kirim token di header |
| 404 | Id tidak dikenal | Gunakan id stasiun atau `incident_id` yang aktif; insiden yang sudah dihapus juga menjawab 404 |
| 409 | `replay_mode`: api sedang memutar ulang fixture, kontrol dinonaktifkan | Di `platform`, jalankan `make up` tanpa `REPLAY_FIXTURE` |
| 422 | Simulator menolak perintah; `reason` adalah alasan penolakannya | Ubah permintaan sesuai `reason`; `unknown_facility`, misalnya, memerlukan [`facility_id`](#id-fasilitas) lain |
| 429 | `rate_limited`: terlalu banyak kontrol dari akun ini; perintahnya tidak dikirim | Tunggu satu detik, lalu kirim lagi |
| 503 | `broker_unavailable`: tidak ada koneksi ke RabbitMQ | Di `platform`, jalankan `make ps` dan tunggu sampai RabbitMQ sehat |
| 503 | `auth_unavailable`: tidak ada kunci publik auth untuk memeriksa token | Di `platform`, jalankan `make ps` dan tunggu sampai auth sehat |
| 503 | `state_unavailable`: belum ada snapshot dari simulator | Coba lagi setelah 5 detik; jika tetap, jalankan `make ps` di `platform` dan periksa simulator |
| 504 | `simulator_timeout`: tidak ada balasan simulator dalam 2 detik | Baca `/api/v1/state` dulu: perintahnya mungkin sudah dijalankan |

</div>

Lihat [Referensi REST API](/reference/rest/) untuk skema lengkap setiap operasi.
