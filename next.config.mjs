/** @type {import('next').NextConfig} */
const nextConfig = {
  // Foto do comprovante vai por ação do servidor (já reduzida no celular, cerca de 0,5 MB)
  experimental: {
    serverActions: { bodySizeLimit: '3mb' },
    // Voltar para uma tela visitada há pouco é instantâneo (o que ela muda no painel limpa isso na hora)
    staleTimes: { dynamic: 30 },
  },
  // As fontes do PDF do orçamento são lidas do disco: precisam ir junto para a Vercel
  outputFileTracingIncludes: { '/api/orcamentos/[id]/pdf': ['./src/assets/fontes-pdf/**'] },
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
