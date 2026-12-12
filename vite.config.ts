import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import { readFileSync } from 'node:fs'
import { appConfig } from './src/config/appConfig'

const manifest = {
  ...JSON.parse(readFileSync('public/manifest.webmanifest', 'utf8')),
  name: appConfig.name,
  theme_color: appConfig.palette.sky,
  background_color: appConfig.palette.sky,
  description: appConfig.recipient + '’s virtual pet and mini arcade',
}
const manifestJson = JSON.stringify(manifest, null, 2)
const escapedTitle = appConfig.name.replaceAll('&', '&amp;').replaceAll('<', '&lt;')

export default defineConfig({
  plugins: [
    react(),
    {
      name: 'snoopy-app-metadata',
      transformIndexHtml(html) {
        return html
          .replace(/<title>.*?<\/title>/, '<title>' + escapedTitle + '</title>')
          .replace(/(<meta name="theme-color" content=")[^"]+/, '$1' + appConfig.palette.sky)
      },
      configureServer(server) {
        server.middlewares.use('/manifest.webmanifest', (_req, res) => {
          res.setHeader('Content-Type', 'application/manifest+json')
          res.end(manifestJson)
        })
      },
      generateBundle() {
        this.emitFile({ type: 'asset', fileName: 'manifest.webmanifest', source: manifestJson })
      },
    },
  ],
  test: { include: ['tests/**/*.test.ts'] },
})
