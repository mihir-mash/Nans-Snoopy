import { assets } from '../config/assetManifest'
import { audioConfig } from '../config/audioConfig'
import { snapshot } from './store'

type Sound = (typeof audioConfig.effects)[keyof typeof audioConfig.effects]
const audioFiles: Partial<Record<'snore' | Sound, string>> = assets.audio
let context: AudioContext | undefined
let music: HTMLAudioElement | undefined
let musicGain: GainNode | undefined,
  effectsGain: GainNode | undefined,
  snoreGain: GainNode | undefined
let snore: AudioBufferSourceNode | undefined, effect: AudioBufferSourceNode | undefined
let snorePending = false,
  sleeping = false,
  effectRequest = 0,
  unlocked = false
const buffers = new Map<string, Promise<AudioBuffer | null>>()
function buffer(name: 'snore' | Sound) {
  const url = audioFiles[name]
  if (!url) return Promise.resolve(null)
  let pending = buffers.get(name)
  if (!pending) {
    pending = fetch(url)
      .then(async (response) => {
        if (!response.ok) throw new Error('Audio unavailable')
        return context!.decodeAudioData(await response.arrayBuffer())
      })
      .catch(() => {
        buffers.delete(name)
        return null
      })
    buffers.set(name, pending)
  }
  return pending
}
function stop(source: AudioBufferSourceNode | undefined) {
  if (!source) return
  source.onended = null
  try {
    source.stop()
  } catch {
    /* The sample may have ended naturally. */
  }
  source.disconnect()
}
function wantsSnore() {
  return unlocked && sleeping && !document.hidden && snapshot().audio.effects
}
async function startSnore() {
  if (snore || snorePending || !context || !effectsGain) return
  snorePending = true
  const sample = await buffer('snore')
  snorePending = false
  if (!sample || !wantsSnore() || !snoreGain || !context) return
  const source = context.createBufferSource()
  source.buffer = sample
  source.loop = true
  source.connect(snoreGain)
  source.start()
  snore = source
}
export function syncAudio() {
  if (!unlocked || !context || !music || !effectsGain || !musicGain) return
  const prefs = snapshot().audio
  musicGain.gain.setTargetAtTime(prefs.musicVolume, context.currentTime, 0.025)
  effectsGain.gain.setTargetAtTime(prefs.effectsVolume, context.currentTime, 0.025)
  if (prefs.music && !document.hidden) {
    if (music.paused) void music.play().catch(() => undefined)
  } else music.pause()
  if (wantsSnore()) void startSnore()
  else {
    stop(snore)
    snore = undefined
  }
  if (!prefs.effects || document.hidden) {
    effectRequest++
    stop(effect)
    effect = undefined
  }
}
export function setSnoring(value: boolean) {
  sleeping = value
  syncAudio()
}
export async function sfx(name: keyof typeof audioConfig.effects) {
  if (!context || !effectsGain || !unlocked || !snapshot().audio.effects || document.hidden) return
  const ticket = ++effectRequest
  stop(effect)
  effect = undefined
  const sample = await buffer(audioConfig.effects[name])
  if (!sample || ticket !== effectRequest || document.hidden || !snapshot().audio.effects) return
  const source = context.createBufferSource()
  source.buffer = sample
  source.connect(effectsGain)
  source.onended = () => {
    source.disconnect()
    if (effect === source) effect = undefined
  }
  source.start()
  effect = source
}
export function installAudio() {
  function unlock(event: Event) {
    if (!event.isTrusted) return
    if (!context) {
      const AudioEngine =
        window.AudioContext ||
        (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
      if (!AudioEngine) return
      try {
        context = new AudioEngine()
        music = new Audio(assets.audio.background)
        music.loop = true
        music.preload = 'auto'
        musicGain = context.createGain()
        effectsGain = context.createGain()
        musicGain.gain.value = snapshot().audio.musicVolume
        effectsGain.gain.value = snapshot().audio.effectsVolume
        context.createMediaElementSource(music).connect(musicGain)
        musicGain.connect(context.destination)
        effectsGain.connect(context.destination)
        snoreGain = context.createGain()
        snoreGain.gain.value = audioConfig.snoreLevel
        snoreGain.connect(effectsGain)
        if (!snapshot().audio.music) {
          void music.play().catch(() => undefined)
          music.pause()
        }
      } catch {
        return
      }
    }
    if (unlocked && context.state === 'running') return
    unlocked = true
    void context.resume().catch(() => undefined)
    syncAudio()
  }
  function visibility() {
    syncAudio()
    if (!context) return
    if (document.hidden) void context.suspend().catch(() => undefined)
    else if (unlocked) void context.resume().catch(() => undefined)
  }
  window.addEventListener('pointerup', unlock, true)
  window.addEventListener('keydown', unlock, true)
  document.addEventListener('visibilitychange', visibility)
  return () => {
    window.removeEventListener('pointerup', unlock, true)
    window.removeEventListener('keydown', unlock, true)
    document.removeEventListener('visibilitychange', visibility)
    unlocked = false
    effectRequest++
    music?.pause()
    stop(snore)
    stop(effect)
    if (context) void context.close().catch(() => undefined)
    context = undefined
    music = undefined
    snore = undefined
    effect = undefined
    buffers.clear()
  }
}
