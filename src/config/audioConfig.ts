import type { assets } from './assetManifest'

type Sample = Exclude<keyof typeof assets.audio, 'background' | 'snore'>
export const audioConfig = {
  snoreLevel: 0.23,
  effects: { hit: 'hit', pet: 'pet', win: 'win', lose: 'lose' } satisfies Record<string, Sample>,
}
