import { assets } from './assetManifest'

// All six PNGs share a 200 × 215 canvas. These centers use the visible flowers
// in each composite, in the order in which rewards fill the vase.
const crop = { left: 20, top: 26, width: 160, height: 185 }
const centers: ReadonlyArray<ReadonlyArray<readonly [number, number]>> = [
  [],
  [[102, 63]],
  [
    [82, 63],
    [125, 63],
  ],
  [
    [77, 72],
    [129, 71],
    [102, 67],
  ],
  [
    [74, 68],
    [137, 73],
    [105, 57],
    [101, 89],
  ],
  [
    [75, 68],
    [136, 70],
    [106, 55],
    [86, 97],
    [122, 97],
  ],
]

export const vaseArt = assets.vases.map((src, count) => ({
  src,
  // Shift the empty drawing down to align the bases without changing its scale.
  image: {
    left: `${(100 * (-crop.left + (count === 0 ? 1 : 0))) / crop.width}%`,
    top: `${(100 * (-crop.top + (count === 0 ? 21 : 0))) / crop.height}%`,
    width: `${(100 * 200) / crop.width}%`,
    height: `${(100 * 215) / crop.height}%`,
  },
  hotspots: centers[count].map(([x, y]) => ({
    left: `${(100 * (x - crop.left)) / crop.width}%`,
    top: `${(100 * (y - crop.top)) / crop.height}%`,
  })),
}))
