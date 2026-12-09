import type { MetadataRoute } from 'next'

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Me Controle',
    short_name: 'Me Controle',
    description: 'Gerencie suas finanças de forma inteligente e organizada',
    start_url: '/',
    display: 'standalone',
    background_color: '#F2F2EC',
    theme_color: '#111311',
    orientation: 'portrait',
    icons: [
      {
        src: '/icons/icon-192.png',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/icons/icon-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'any',
      },
    ],
  }
}
