import inventory from './assetInventory.json'

export const assets = inventory
export type SpriteName = keyof typeof assets.sprites
export const sprite = (name: SpriteName) => assets.sprites[name].src

export function preloadSprites() {
  return Promise.all(
    [...Object.values(assets.sprites).map(({ src }) => src), ...assets.vases].map((src) => {
      const image = new Image()
      image.src = src
      return image.decode().catch(() => undefined)
    }),
  )
}
