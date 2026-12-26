import type { NextConfig } from 'next'

// Static export: the whole shop is plain files and can sit on any host.
// Set NEXT_PUBLIC_BASE_PATH=/some-folder when it is served from a sub-folder.
const basePath = process.env.NEXT_PUBLIC_BASE_PATH || ''

const config: NextConfig = {
  output: 'export',
  basePath,
  trailingSlash: true,
  images: { unoptimized: true },
  transpilePackages: ['three'],
  turbopack: { root: import.meta.dirname },
}
export default config
