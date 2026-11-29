/** @type {import('next').NextConfig} */
const nextConfig = {
  // O endereço antigo da Vercel passa a apontar para o domínio próprio
  async redirects() {
    return [
      {
        source: '/:path*',
        has: [{ type: 'host', value: 'isabela-paglioni.vercel.app' }],
        destination: 'https://www.isapaglioni.com.br/:path*',
        permanent: true,
      },
      // Endereços do painel antigo (Sanity, removido em 30/11/2026) → painel novo.
      // Se alguém abrir o app antigo instalado, cai direto no painel novo.
      { source: '/admin/aprovar', destination: '/painel/instagram', permanent: false },
      { source: '/admin/:path*', destination: '/painel', permanent: false },
      { source: '/admin', destination: '/painel', permanent: false },
    ];
  },
};

export default nextConfig;
