/** @type {import('next').NextConfig} */
export default {
  reactStrictMode: true,
  async headers() {
    return [{ source: '/audio/:file*', headers: [{ key: 'Cache-Control', value: 'public, max-age=604800' }] }];
  },
};
