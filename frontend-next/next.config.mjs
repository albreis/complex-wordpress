/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'standalone',
  experimental: {
    // mongodb é dependência nativa do Node; não empacotar no bundle do servidor
    serverComponentsExternalPackages: ['mongodb'],
  },
};

export default nextConfig;
