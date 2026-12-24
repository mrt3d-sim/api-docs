import { DISCLAIMER, DISCLAIMER_ID } from './disclaimer.ts';

/** Decision 147: Indonesian at the site root (ID first), English under /en/. */
export type Lang = 'id' | 'en';
export const LANGS: readonly Lang[] = ['id', 'en'];
/** Endonyms, the same in both languages (DESIGN, Language menu). */
export const LANG_NAMES: Record<Lang, string> = { id: 'Bahasa Indonesia', en: 'English' };

export const langOf = (path: string): Lang => (/^\/en(\/|$)/.test(path) ? 'en' : 'id');

/** The same page in `lang`. ThemeProvider repeats this inline, before first paint. */
export const pathIn = (path: string, lang: Lang): string => {
  const bare = path.replace(/^\/en(?=\/|$)/, '') || '/';
  return lang === 'en' ? `/en${bare}` : bare;
};

/** Link prefix of a locale: '' for the root locale, '/en' for English. */
export const base = (lang: Lang): string => (lang === 'en' ? '/en' : '');

export const UI = {
  id: {
    disclaimer: DISCLAIMER_ID,
    disclaimerLabel: 'Penafian',
    website: 'MRT3D Sim — situs web',
    theme: 'Tema',
    light: 'Terang',
    dark: 'Gelap',
    system: 'Ikuti sistem',
    language: 'Bahasa',
    saved: 'Pilihan disimpan di perangkat ini.',
    englishNote: 'Halaman referensi ini dibuat dari kontrak API dan ditampilkan dalam bahasa Inggris.',
    ownMachine: 'Perintah dan alamat localhost di halaman ini untuk salinan yang berjalan di mesin Anda sendiri, bukan untuk situs ini.',
    restTitle: 'Referensi REST API',
    restNote: '',
    restDescription: 'Setiap operasi dan model REST API simulasi stasiun 3D, dengan skema permintaan dan respons.',
    restLoading: 'Memuat referensi REST…',
    restFailed: 'Referensi REST gagal dimuat. Muat ulang halaman, atau buka',
    restNoScript: 'Referensi REST memerlukan JavaScript. Tanpa JavaScript, buka',
    or: 'atau',
    restExamplesTitle: 'Contoh REST',
    restExamplesDescription: 'Setiap contoh permintaan dan respons REST API simulasi stasiun 3D.',
    contentTitle: 'Referensi API konten',
    contentNote:
      'API ini milik cms, layanan yang terpisah dari simulasi. Halaman landing sendiri tidak memanggilnya, hanya halaman masukannya. Halaman ini menjelaskan kontraknya, bukan layanan yang sedang berjalan. Test Request di referensi tidak bisa membaca pratinjau (Draft bundle) dan tidak bisa memakai panggilan masukan: layanannya sengaja memblokir origin lain di sana.',
    contentDescription: 'Setiap operasi dan model API konten untuk teks, navigasi, footer, fakta stasiun, dan masukan di halaman landing serta teks halaman tentang proyek dan aksesibilitas, layanan yang terpisah dari simulasi.',
    contentExamplesTitle: 'Contoh API konten',
    contentExamplesDescription: 'Setiap contoh permintaan dan respons API konten untuk teks, navigasi, footer, fakta stasiun, dan masukan di halaman landing serta teks halaman tentang proyek dan aksesibilitas.',
    authTitle: 'Referensi API autentikasi',
    authNote:
      'API ini milik auth, layanan yang menangani masuk untuk dashboard dan admin cms. Halaman tempat orang mengetik sesuatu tidak termasuk kontrak ini. Test Request di referensi tidak bisa membaca jawabannya, karena auth hanya menjawab origin aplikasi yang diizinkan; pakai koleksi Bruno atau Postman.',
    authDescription: 'Setiap operasi dan model API autentikasi: siapa yang masuk, sesi, dan kunci publik untuk memeriksa token akses.',
    authExamplesTitle: 'Contoh API autentikasi',
    authExamplesDescription: 'Setiap contoh permintaan dan respons API autentikasi simulasi stasiun 3D.',
    authGrpcTitle: 'gRPC autentikasi',
    authGrpcDescription: 'Setiap panggilan gRPC untuk akun, peran, undangan, dan log audit, dengan izin yang diperlukan dan pesannya.',
    authEventsTitle: 'Event akun',
    authEventsDescription: 'Event RabbitMQ dari auth saat hak atau kredensial sebuah akun berubah atau sesinya diakhiri dari luar, dengan tabel payload dan contoh untuk setiap pesan.',
    streamTitle: 'Stream, event, dan perintah',
    streamDescription:
      'Stream WebSocket serta event dan perintah RabbitMQ simulasi stasiun 3D, dengan tabel payload dan contoh untuk setiap pesan.',
    operations: 'Operasi',
    models: 'Model',
  },
  en: {
    disclaimer: DISCLAIMER,
    disclaimerLabel: 'Disclaimer',
    website: 'MRT3D Sim — website',
    theme: 'Theme',
    light: 'Light',
    dark: 'Dark',
    system: 'Match system',
    language: 'Language',
    saved: 'Saved on this device.',
    englishNote: '',
    ownMachine: 'The commands and localhost addresses on this page are for a copy on your own machine, not for this site.',
    restTitle: 'REST API reference',
    restNote: '',
    restDescription: 'Every REST operation and model of the 3D station simulation API, with request and response schemas.',
    restLoading: 'Loading the REST reference…',
    restFailed: 'The REST reference did not load. Reload the page, or use the',
    restNoScript: 'The REST reference needs JavaScript. Without it, use the',
    or: 'or the',
    restExamplesTitle: 'REST examples',
    restExamplesDescription: 'Every request and response example of the 3D station simulation REST API.',
    contentTitle: 'Content API reference',
    contentNote:
      'This API belongs to cms, a service separate from the simulation. The landing page itself does not call it, only its feedback page does. This page describes the contract, not a running service. Test Request in the reference cannot read the preview (Draft bundle) and cannot use the feedback calls: the service blocks other origins there by design.',
    contentDescription: 'Every operation and model of the content API for the texts, navigation, footer, station facts and feedback of the landing page and the texts of the pages about the project and accessibility, a service separate from the simulation.',
    contentExamplesTitle: 'Content API examples',
    contentExamplesDescription: 'Every request and response example of the content API for the texts, navigation, footer, station facts and feedback of the landing page and the texts of the pages about the project and accessibility.',
    authTitle: 'Auth API reference',
    authNote:
      'This API belongs to auth, the service that handles sign-in for the dashboard and the admin of cms. The pages on which a person types something are not part of this contract. Test Request in the reference cannot read the answers, because auth answers only the origins of the allowed apps; use the Bruno or Postman collection.',
    authDescription: 'Every operation and model of the auth API: who is signed in, sessions, and the public keys that verify an access token.',
    authExamplesTitle: 'Auth API examples',
    authExamplesDescription: 'Every request and response example of the auth API of the 3D station simulation.',
    authGrpcTitle: 'Auth gRPC',
    authGrpcDescription: 'Every gRPC call for accounts, roles, invitations and the audit log, with the permission it needs and its messages.',
    authEventsTitle: 'Account events',
    authEventsDescription: 'RabbitMQ events of auth when the rights or the credentials of an account change or its sessions are ended from outside, with a payload table and example for each message.',
    streamTitle: 'Stream, events and commands',
    streamDescription:
      'WebSocket stream, RabbitMQ events and commands of the 3D station simulation, with a payload table and example for each message.',
    operations: 'Operations',
    models: 'Models',
  },
} as const satisfies Record<Lang, Record<string, string>>;

let flagScopes = 0;
/** A clip-path id scope per rendered language menu (header and phone menu both render one). */
export const nextFlagScope = (): string => String((flagScopes += 1));
