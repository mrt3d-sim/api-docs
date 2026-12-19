// Labels are Indonesian (the root locale); Starlight prefixes the links with /en/ on English pages.
export const SIDEBAR = [
  {
    label: 'Panduan',
    translations: { en: 'Guides' },
    items: [
      { label: 'Memulai', translations: { en: 'Getting started' }, link: '/guides/getting-started/' },
      { label: 'Arsitektur', translations: { en: 'Architecture' }, link: '/guides/architecture/' },
      { label: 'Mode mock', translations: { en: 'Mock modes' }, link: '/guides/mock-modes/' },
      { label: 'Kontrol demo', translations: { en: 'Demo controls' }, link: '/guides/demo-controls/' },
      { label: 'Masuk dan izin', translations: { en: 'Sign-in and permissions' }, link: '/guides/sign-in/' },
    ],
  },
  {
    label: 'Referensi',
    translations: { en: 'Reference' },
    items: [
      { label: 'Referensi REST API', translations: { en: 'REST API reference' }, link: '/reference/rest/' },
      { label: 'Contoh REST', translations: { en: 'REST examples' }, link: '/reference/rest-examples/' },
      { label: 'Stream, event, dan perintah', translations: { en: 'Stream, events and commands' }, link: '/reference/stream/' },
      { label: 'Referensi API konten', translations: { en: 'Content API reference' }, link: '/reference/content/' },
      { label: 'Contoh API konten', translations: { en: 'Content API examples' }, link: '/reference/content-examples/' },
      { label: 'Referensi API autentikasi', translations: { en: 'Auth API reference' }, link: '/reference/auth/' },
      { label: 'Contoh API autentikasi', translations: { en: 'Auth API examples' }, link: '/reference/auth-examples/' },
      { label: 'gRPC autentikasi', translations: { en: 'Auth gRPC' }, link: '/reference/auth-grpc/' },
      { label: 'Event akun', translations: { en: 'Account events' }, link: '/reference/auth-events/' },
    ],
  },
];
