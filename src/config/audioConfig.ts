import type { assets } from './assetManifest'

type Sample = Exclude<keyof typeof assets.audio, 'background' | 'snore'> | 'whimper'
export const audioConfig = {
  snoreLevel: 0.23,
  effects: {
    hit: 'hit',
    pet: 'pet',
    win: 'win',
    lose: 'lose',
    whimper: 'whimper',
  } satisfies Record<string, Sample>,
}
