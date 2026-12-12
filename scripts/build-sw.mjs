import { readdir, readFile, writeFile, mkdir, copyFile, unlink } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import path from 'node:path'
const dist = path.resolve('dist')
await mkdir(path.join(dist, 'notices'), { recursive: true })
for (const [name, source] of Object.entries({
  'SCOWL.txt': 'liscences/wordlist-Copyright.txt',
  'Northleaf.txt': 'liscences/northleaft.txt',
  'Craftpix.txt': 'liscences/craftpix.txt',
  'Nunito.txt': 'node_modules/@fontsource-variable/nunito/LICENSE',
}))
  await copyFile(source, path.join(dist, 'notices', name))
const inventory = JSON.parse(await readFile('src/config/assetInventory.json', 'utf8'))
async function walk(dir) {
  const entries = await readdir(dir, { withFileTypes: true })
  return (
    await Promise.all(
      entries.map((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : path.join(dir, e.name))),
    )
  ).flat()
}
const built = (await walk(dist)).map((f) => '/' + path.relative(dist, f).replaceAll('\\', '/'))
const files = new Set(built)
const sourceOnly = [
  ...Object.values(inventory.sprites).map((sprite) => sprite.original),
  inventory.home.preview,
  ...inventory.backgrounds.flatMap((background) => background.reference),
]
const included = new Set([
  ...inventory.home.layers,
  ...inventory.vases,
  ...inventory.backgrounds.flatMap((b) => b.layers),
  ...Object.values(inventory.audio),
])
const manifest = JSON.parse(await readFile(path.join(dist, 'manifest.webmanifest'), 'utf8'))
for (const file of [
  ...sourceOnly,
  ...included,
  ...inventory.photos,
  ...Object.values(inventory.sprites).map((sprite) => sprite.src),
  ...manifest.icons.map((icon) => icon.src),
  '/display/icon-180.png',
]) {
  if (!files.has(file)) throw new Error(`Missing or miscapitalized production asset: ${file}`)
}
for (const file of sourceOnly) await unlink(path.join(dist, file))
const core = built.filter(
  (f) =>
    included.has(f) ||
    /^\/(display|ui)\//.test(f) ||
    /^\/assets\/[^/]+\.(css|js|woff2?)$/.test(f) ||
    ['/index.html', '/manifest.webmanifest'].includes(f),
)
const hash = createHash('sha256')
for (const f of [...core, ...inventory.photos].sort())
  hash.update(f).update(await readFile(path.join(dist, f)))
const template = await readFile('scripts/sw-template.js', 'utf8')
hash.update(template)
const version = hash.digest('hex').slice(0, 16)
const indexPath = path.join(dist, 'index.html')
const index = await readFile(indexPath, 'utf8')
await writeFile(
  indexPath,
  index.replace('</head>', `<meta name="meadow-build" content="${version}" />\n</head>`),
)
await writeFile(
  path.join(dist, 'sw.js'),
  template
    .replace('__VERSION__', version)
    .replace('__CORE__', JSON.stringify(core))
    .replace('__PHOTOS__', JSON.stringify(inventory.photos)),
)
console.log('Offline shell ' + version + ' (' + core.length + ' local files).')
