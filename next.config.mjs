/** @type {import('next').NextConfig} */
const nextConfig = {
  poweredByHeader: false,
  // Ad images are uploaded through a server action. Vercel caps request bodies at 4.5 MB.
  experimental: { serverActions: { bodySizeLimit: '4mb' } },
};
export default nextConfig;
