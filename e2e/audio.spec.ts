import { test, expect } from '@playwright/test'

test('a sleeping meadow plays one snore loop and keeps the same music track across games', async ({
  page,
}) => {
  await page.addInitScript(() => {
    const samples = new Set<AudioBufferSourceNode>()
    const start = AudioBufferSourceNode.prototype.start,
      stop = AudioBufferSourceNode.prototype.stop
    AudioBufferSourceNode.prototype.start = function (...args) {
      if (this.loop) samples.add(this)
      start.apply(this, args)
    }
    AudioBufferSourceNode.prototype.stop = function (...args) {
      samples.delete(this)
      stop.apply(this, args)
    }
    const tracks: HTMLMediaElement[] = []
    const play = HTMLMediaElement.prototype.play
    HTMLMediaElement.prototype.play = function () {
      if (this.src.endsWith('background.mp3') && !tracks.includes(this)) tracks.push(this)
      return play.call(this)
    }
    Object.assign(window, {
      inspectMeadowAudio: () => ({
        snoring: samples.size,
        musicTracks: tracks.length,
        musicTime: tracks[0]?.currentTime || 0,
        playing: tracks[0]?.paused === false,
      }),
    })
  })
  const inspect = () =>
    page.evaluate(() =>
      (
        window as unknown as {
          inspectMeadowAudio: () => {
            snoring: number
            musicTime: number
            musicTracks: number
            playing: boolean
          }
        }
      ).inspectMeadowAudio(),
    )
  await page.goto('/')
  await page.getByRole('button', { name: 'How to play' }).click()
  await page.getByRole('button', { name: 'Close', exact: true }).click()
  await expect.poll(async () => (await inspect()).snoring).toBe(1)
  await expect.poll(async () => (await inspect()).musicTime).toBeGreaterThan(0)
  await page.getByRole('button', { name: 'Play Tic-tac-toe' }).click()
  await expect.poll(async () => (await inspect()).snoring).toBe(0)
  const previous = (await inspect()).musicTime
  await page.getByRole('button', { name: 'Back to Snoopy' }).click()
  await expect.poll(async () => (await inspect()).snoring).toBe(1)
  await page.locator('.actor').click()
  await expect.poll(async () => (await inspect()).snoring).toBe(0)
  expect((await inspect()).musicTracks).toBe(1)
  expect((await inspect()).musicTime).toBeGreaterThanOrEqual(previous)
})
