import { createServer } from 'node:http'
import { readFile, rm } from 'node:fs/promises'
import { chromium, expect, test } from '@playwright/test'

const progressKey = 'nans-meadow.progress.v1'
const dialogueKey = 'nans-meadow.dialogue.v1'

test('a fresh installation starts empty and an earned lily survives a browser restart', async ({}, info) => {
  const profile = info.outputPath('isolated-browser-profile')
  let context = await chromium.launchPersistentContext(profile, {
    baseURL: 'http://127.0.0.1:4173',
  })
  try {
    let page = context.pages()[0]
    await page.goto('/')
    await expect(page.locator('.actor')).toHaveClass(/sleeping/)
    await expect(page.getByRole('button', { name: 'Music on', exact: true })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Sound effects on', exact: true })).toBeVisible()
    expect(
      await page.evaluate(
        (keys) => keys.map((key) => localStorage.getItem(key)),
        [progressKey, dialogueKey],
      ),
    ).toEqual([null, null])
    await page.locator('[data-collection]').click()
    await expect(page.locator('.vase-current')).toHaveAttribute(
      'src',
      '/assets/items/vase_empty.png',
    )
    await expect(page.locator('.flower-hotspot')).toHaveCount(0)
    await page.getByRole('button', { name: 'Back to Snoopy' }).click()
    await page.locator('.actor').click()
    await expect(page.locator('.bubble-text')).toHaveText('Happy Birthday Anouk!')
    await page.getByRole('button', { name: 'Play Wordle' }).click()
    const read = () =>
      page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? 'null'), progressKey)
    await expect.poll(async () => (await read())?.word.puzzle.answer).toBeTruthy()
    const start = await read()
    const zeros = { total: 0, wins: 0, losses: 0, draws: 0 }
    expect(start.tic).toEqual({
      ...zeros,
      matches: [],
      byDifficulty: { Easy: zeros, Medium: zeros, Hard: zeros },
    })
    expect(start.flappy).toEqual({ high: 0, totalRuns: 0, passed: 0, lilies: 0, runs: {} })
    expect(start.word).toMatchObject({
      played: 0,
      wins: 0,
      losses: 0,
      streak: 0,
      maxStreak: 0,
      distribution: [0, 0, 0, 0, 0, 0],
      history: [start.word.puzzle.answer],
      puzzle: { guesses: [] },
    })
    expect(start.audio).toMatchObject({
      music: true,
      effects: true,
      musicVolume: 0.17,
      effectsVolume: 0.48,
    })
    await page.keyboard.type(start.word.puzzle.answer)
    await page.keyboard.press('Enter')
    await expect.poll(async () => (await read()).lilyCount).toBe(1)
    const earned = await read()
    await page.reload()
    expect(await read()).toEqual(earned)
    await context.close()
    context = await chromium.launchPersistentContext(profile, { baseURL: 'http://127.0.0.1:4173' })
    page = context.pages()[0]
    await page.goto('/')
    expect(await read()).toEqual(earned)
    await expect(page.locator('.actor')).toHaveClass(/sleeping/)
    await page.locator('[data-collection]').click()
    await expect(page.locator('.vase-current')).toHaveAttribute('src', '/assets/items/vase_1.png')
  } finally {
    await context.close()
    await rm(profile, { recursive: true, force: true, maxRetries: 5 })
  }
})

test('production visits have no console errors and every supplied audio file decodes', async ({
  page,
}) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text())
  })
  page.on('response', (response) => {
    if (response.status() >= 400) errors.push(`${response.status()} ${response.url()}`)
  })
  await page.goto('/')
  await page.evaluate(() => navigator.serviceWorker.ready)
  await page.locator('.actor').click()
  for (const label of [
    'Play Tic-tac-toe',
    'Play Flappy Snoopy',
    'Play Wordle',
    'Lily collection, 0 lilies',
  ]) {
    await page.getByRole('button', { name: label, exact: true }).click()
    await page.getByRole('button', { name: 'Back to Snoopy' }).click()
  }
  const audio = await page.evaluate(async () => {
    const context = new OfflineAudioContext(1, 1, 44100)
    const files = ['background', 'snore', 'pet', 'hit', 'horror_hit', 'whimper', 'win', 'lose']
    return Promise.all(
      files.map(async (file) => {
        const response = await fetch('/assets/games/audio/' + file + '.mp3')
        const sound = await context.decodeAudioData(await response.arrayBuffer())
        return { file, duration: sound.duration }
      }),
    )
  })
  expect(audio.every((file) => file.duration > 0)).toBe(true)
  expect(errors).toEqual([])
})

test('a service worker update keeps an open release coherent, then activates fresh assets and keeps progress', async ({
  context,
}) => {
  const html = await readFile('dist/index.html', 'utf8')
  const worker = await readFile('dist/sw.js', 'utf8')
  const first = /name="meadow-build" content="([a-f0-9]+)"/.exec(html)![1]
  const second = first === '2222222222222222' ? '3333333333333333' : '2222222222222222'
  let build = first
  let authorized = true
  const types: Record<string, string> = {
    html: 'text/html',
    js: 'text/javascript',
    css: 'text/css',
    png: 'image/png',
    jpeg: 'image/jpeg',
    mp3: 'audio/mpeg',
    woff2: 'font/woff2',
    webmanifest: 'application/manifest+json',
  }
  const server = createServer(async (req, res) => {
    const path = new URL(req.url!, 'http://localhost').pathname
    const file = path === '/' ? '/index.html' : path
    res.setHeader('Cache-Control', 'no-cache')
    res.setHeader('Content-Type', types[file.split('.').at(-1)!] || 'application/octet-stream')
    try {
      if (file === '/index.html') {
        if (!authorized) {
          res.writeHead(403).end('Access denied')
          return
        }
        res.end(html.replace(first, build))
      } else if (file === '/sw.js') res.end(worker.replace(first, build))
      else res.end(await readFile('dist' + file))
    } catch {
      res.writeHead(404).end()
    }
  })
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  const port = (server.address() as { port: number }).port
  const url = `http://127.0.0.1:${port}/`
  try {
    let page = await context.newPage()
    await page.goto(url)
    await page.evaluate(() => navigator.serviceWorker.ready)
    await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true)
    const save = await page.evaluate((key) => {
      const state = {
        version: 1,
        lilies: [{ id: 'old-lily', source: 'Snoopy', at: 1700000000000 }],
        tic: { total: 3, wins: 1 },
      }
      localStorage.setItem(key, JSON.stringify(state))
      return state
    }, progressKey)
    await page.getByRole('button', { name: 'Play Flappy Snoopy' }).click()
    const photosCached = (key: string) =>
      page.evaluate(async (key) => {
        const cache = await caches.open('nans-meadow-cache-' + key)
        return (await cache.keys()).filter((req) => req.url.includes('/obstacles/')).length
      }, key)
    await expect.poll(() => photosCached(first)).toBe(32)
    build = second
    await page.evaluate(async () => (await navigator.serviceWorker.ready).update())
    await expect
      .poll(() => page.evaluate(async () => !!(await navigator.serviceWorker.ready).waiting))
      .toBe(true)
    await page.reload()
    await expect(page.locator('meta[name="meadow-build"]')).toHaveAttribute('content', first)
    authorized = false
    expect((await page.reload())?.status()).toBe(403)
    authorized = true
    await page.close()
    page = await context.newPage()
    await page.goto(url)
    await expect(page.locator('meta[name="meadow-build"]')).toHaveAttribute('content', second)
    await expect
      .poll(() => page.evaluate(() => caches.keys()))
      .toEqual(['nans-meadow-cache-' + second])
    expect(
      await page.evaluate((key) => JSON.parse(localStorage.getItem(key)!), progressKey),
    ).toEqual(save)
    await expect.poll(() => photosCached(second)).toBe(32)
    await context.setOffline(true)
    await page.reload()
    await expect(page.locator('[data-collection]')).toHaveAttribute(
      'aria-label',
      'Lily collection, 1 lily',
    )
  } finally {
    await context.setOffline(false)
    server.closeAllConnections()
    await new Promise<void>((resolve, reject) =>
      server.close((error) => (error ? reject(error) : resolve())),
    )
  }
})
