---
title: Kontrol demo
description: Kendalikan simulasi dengan curl ke endpoint kontrol, dengan body permintaan dari kontrak.
---

Endpoint kontrol mengubah jam simulasi dan menyuntikkan insiden simulasi. Endpoint ini disajikan oleh api
di http://localhost:8080 dan memerlukan stack yang sedang berjalan (lihat [Memulai](/guides/getting-started/)).
Setiap body permintaan di bawah adalah contoh dari kontrak OpenAPI; halaman
[Contoh REST](/reference/rest-examples/) mencantumkan semuanya beserta responsnya.

Setiap panggilan diteruskan ke simulator sebagai perintah. Api menjawab setelah simulator membalas.

## Kecepatan

```sh
curl -sS -X POST http://localhost:8080/api/v1/control/speed -H 'Content-Type: application/json' -d '{"multiplier":10}'
```

## Jeda dan lanjut

```sh
curl -sS -X POST http://localhost:8080/api/v1/control/pause
curl -sS -X POST http://localhost:8080/api/v1/control/resume
```

## Lompat ke suatu waktu

```sh
curl -sS -X POST http://localhost:8080/api/v1/control/jump -H 'Content-Type: application/json' -d '{"time":"07:25:00"}'
```

## Jenis hari

```sh
curl -sS -X POST http://localhost:8080/api/v1/control/day-type -H 'Content-Type: application/json' -d '{"day_type":"weekend_holiday"}'
```

## Kembali ke waktu nyata

Keluar dari semua mode demo: jam simulasi kembali mengikuti waktu WIB saat ini pada 1x, tidak dijeda,
dengan jenis hari sesuai tanggal hari ini. Insiden dan peringatan dihapus.

```sh
curl -sS -X POST http://localhost:8080/api/v1/control/realtime
```

## Menyuntikkan insiden

Fasilitas tidak beroperasi:

```sh
curl -sS -X POST http://localhost:8080/api/v1/control/incidents -H 'Content-Type: application/json' -d '{"type":"facility_out_of_service","facility_id":"ESC-P2"}'
```

Keterlambatan kereta:

```sh
curl -sS -X POST http://localhost:8080/api/v1/control/incidents -H 'Content-Type: application/json' -d '{"type":"train_delay","delay_minutes":5}'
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
curl -sS -X DELETE http://localhost:8080/api/v1/control/incidents/$INCIDENT_ID
```

## Reset

Kembali ke keadaan awal demo. Inilah yang dikirim `make demo-reset`.

```sh
curl -sS -X POST http://localhost:8080/api/v1/control/reset -H 'Content-Type: application/json' -d '{"seed":42,"day_type":"weekday","time":"07:35:00","multiplier":1}'
```

## Kode status

Setiap body error memiliki kunci `reason` yang stabil.

<div class="table-scroll" role="region" aria-label="Kode status" tabindex="0">

| Status | Arti | Yang perlu dilakukan |
|---|---|---|
| 400 | Input tidak valid | Perbaiki field yang tercantum di `details`, lalu kirim lagi |
| 404 | Id tidak dikenal | Gunakan id stasiun atau `incident_id` yang aktif; insiden yang sudah dihapus juga menjawab 404 |
| 409 | `replay_mode`: api sedang memutar ulang fixture, kontrol dinonaktifkan | Di `platform`, jalankan `make up` tanpa `REPLAY_FIXTURE` |
| 422 | Simulator menolak perintah; `reason` adalah alasan penolakannya | Ubah permintaan sesuai `reason`; `unknown_facility`, misalnya, memerlukan [`facility_id`](#id-fasilitas) lain |
| 503 | `broker_unavailable`: tidak ada koneksi ke RabbitMQ | Di `platform`, jalankan `make ps` dan tunggu sampai RabbitMQ sehat |
| 503 | `state_unavailable`: belum ada snapshot dari simulator | Coba lagi setelah 5 detik; jika tetap, jalankan `make ps` di `platform` dan periksa simulator |
| 504 | `simulator_timeout`: tidak ada balasan simulator dalam 2 detik | Baca `/api/v1/state` dulu: perintahnya mungkin sudah dijalankan |

</div>

Lihat [Referensi REST API](/reference/rest/) untuk skema lengkap setiap operasi.
