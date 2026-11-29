/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'cdn.sanity.io',
        port: '',
      },
    ],
  },
  // O endereço antigo da Vercel passa a apontar para o domínio próprio
  async redirects() {
    return [
      {
        source: '/:path*',
        has: [{ type: 'host', value: 'isabela-paglioni.vercel.app' }],
        destination: 'https://www.isapaglioni.com.br/:path*',
        permanent: true,
      },
      // Painel antigo (Sanity) → painel novo. O app antigo instalado no celular
      // da Isa abre direto na tela do Instagram do painel novo.
      { source: '/admin/aprovar', destination: '/painel/instagram', permanent: false },
      { source: '/admin/:path*', destination: '/painel', permanent: false },
      { source: '/admin', destination: '/painel', permanent: false },
    ];
  },
};

export default nextConfig;
