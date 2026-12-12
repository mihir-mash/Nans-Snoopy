import { test, expect, devices, type Page } from '@playwright/test'
const saveKey = 'nans-meadow.progress.v1'
const readSave = (page: Page) =>
  page.evaluate((k) => JSON.parse(localStorage.getItem(k) || '{}'), saveKey)
const play = (page: Page, name: string) =>
  page.getByRole('button', { name: 'Play ' + name, exact: true }).click()
const back = (page: Page) => page.getByRole('button', { name: 'Back to Snoopy' }).click()
async function ready(page: Page) {
  await page.goto('/')
  await expect(page.locator('.actor')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}
test('wake, continuous rubbing, loving click, reward persistence and collection', async ({
  page,
}) => {
  await page.clock.install()
  await ready(page)
  const actor = page.locator('.actor')
  await page.clock.runFor(65000)
  await expect(actor).toHaveClass(/sleeping/)
  await actor.click()
  await expect(page.getByRole('status')).toHaveText('Happy Birthday Anouk!')
  await actor.click()
  await expect(actor).toHaveClass(/standing/)
  await page.clock.runFor(4100)
  const b = (await actor.boundingBox())!,
    x = b.x + b.width * 0.47,
    y = b.y + b.height * 0.24
  await page.mouse.move(x, y)
  await page.mouse.down()
  for (let i = 0; i < 58; i++) {
    await page.clock.runFor(95)
    await page.mouse.move(x + (i % 2 ? 12 : -12), y)
  }
  await expect(actor.locator('img')).toHaveAttribute('src', '/display/love.png')
  expect((await readSave(page)).lilyCount || 0).toBe(0)
  await page.mouse.up()
  await expect(actor).toHaveClass(/loving/)
  await page.clock.runFor(61000)
  await expect(actor.locator('img')).toHaveAttribute('src', '/display/love.png')
  expect((await readSave(page)).lilyCount || 0).toBe(0)
  await actor.click()
  await actor.click()
  await expect(actor).toHaveClass(/giving/)
  await expect(page.getByRole('button', { name: 'Lily collection, 1 lily' })).toBeVisible()
  await page.reload()
  await expect(actor).toHaveClass(/sleeping/)
  await page.locator('[data-collection]').click()
  await page.getByRole('button', { name: 'Lily 1, Snoopy' }).click()
  await expect(page.getByText('A little gift from Snoopy, because you gave him lots of love!')).toBeVisible()
  expect((await readSave(page)).lilyCount).toBe(1)
})
test('inactivity pauses while games are open and sleep uses total idle time', async ({ page }) => {
  await page.clock.install()
  await ready(page)
  await page.locator('.actor').click()
  await page.clock.runFor(4100)
  await play(page, 'Tic-tac-toe')
  await page.clock.runFor(61000)
  await back(page)
  await expect(page.locator('.actor')).toHaveClass(/standing/)
  await page.clock.runFor(6100)
  await expect(page.locator('.actor')).toHaveClass(/idle/)
  await page.clock.runFor(50000)
  await expect(page.locator('.actor')).toHaveClass(/sleeping/)
  await page.locator('.actor').click()
  await expect(page.getByRole('status')).toHaveText('Good morning, nans!')
})
test('a stationary hold and body drag do not hurt or pet, and feeding and teasing require mouth proximity', async ({
  page,
}) => {
  await page.clock.install()
  await ready(page)
  const actor = page.locator('.actor')
  await actor.click()
  await page.clock.runFor(4100)
  const b = (await actor.boundingBox())!,
    x = b.x + b.width * 0.2,
    y = b.y + b.height * 0.3
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.clock.runFor(1100)
  await page.mouse.up()
  await expect(actor).toHaveClass(/standing/)
  await page.mouse.move(x, b.y + b.height * 0.82)
  await page.mouse.down()
  await page.mouse.move(x + 30, b.y + b.height * 0.82, { steps: 8 })
  await page.mouse.up()
  await expect(actor).toHaveClass(/standing/)
  const h = (await page.locator('.treat-house').boundingBox())!
  const take = async () => {
    await page.mouse.move(h.x + h.width / 2, h.y + h.height * 0.5)
    await page.mouse.down()
  }
  await take()
  await page.mouse.move(x, y, { steps: 9 })
  await page.mouse.up()
  await expect(actor).toHaveClass(/happy/)
  await page.clock.runFor(2400)
  await take()
  await page.mouse.move(x, y, { steps: 9 })
  await page.clock.runFor(230)
  await page.mouse.move(x + 130, y, { steps: 8 })
  await page.mouse.up()
  await expect(actor).toHaveClass(/sad/)
  await page.clock.runFor(2400)
  await take()
  await page.mouse.move(h.x - 12, h.y, { steps: 4 })
  await page.mouse.up()
  await expect(actor).toHaveClass(/standing/)
  await actor.click()
  await expect(actor).toHaveClass(/hurt/)
  await page.clock.runFor(1600)
  await expect(actor).toHaveClass(/standing/)
})
test('tic-tac-toe wins, highlights the line and credits one match', async ({ page }) => {
  await page.addInitScript(() => {
    Math.random = () => 0.999
  })
  await ready(page)
  await play(page, 'Tic-tac-toe')
  for (const i of [1, 2, 3])
    await page.getByRole('button', { name: 'Square ' + i + ', empty', exact: true }).click()
  await expect(page.locator('.winner')).toHaveCount(3)
  await expect(page.getByText('You won a lily!')).toBeVisible()
  await page.getByRole('button', { name: 'Play again' }).click()
  await back(page)
  const s = await readSave(page)
  expect(s.tic.total).toBe(1)
  expect(s.lilyCount).toBe(1)
})
test('Wordle validates, resumes, accepts physical and touch keys and awards only once', async ({
  page,
}) => {
  await ready(page)
  await play(page, 'Wordle')
  await expect.poll(async () => (await readSave(page)).word?.puzzle?.answer).toBeTruthy()
  const answer = (await readSave(page)).word.puzzle.answer as string
  await page.keyboard.type('zzzzz')
  await page.keyboard.press('Enter')
  await expect(page.locator('.word-feedback')).toContainText('list')
  for (let i = 0; i < 5; i++) await page.keyboard.press('Backspace')
  const guess = answer === 'crane' ? 'apple' : 'crane'
  for (const k of guess)
    await page.getByRole('button', { name: k.toUpperCase(), exact: true }).click()
  await page.getByRole('button', { name: 'ENTER', exact: true }).click()
  await expect.poll(async () => (await readSave(page)).word.puzzle.guesses.length).toBe(1)
  await page.reload()
  await play(page, 'Wordle')
  await expect(page.locator('.tile.correct,.tile.absent,.tile.present')).toHaveCount(5)
  await page.keyboard.type(answer)
  await page.keyboard.press('Enter')
  await page.keyboard.press('Enter')
  await expect(page.locator('.word-feedback')).toContainText('Solved')
  const s = await readSave(page)
  expect(s.lilyCount).toBe(1)
  expect(s.word.wins).toBe(1)
  await page.getByRole('button', { name: 'New puzzle' }).click()
  await expect.poll(async () => (await readSave(page)).word.puzzle.answer).not.toBe(answer)
})
test('Flappy starts, pauses, crashes and retries with saved run totals', async ({ page }) => {
  await ready(page)
  await play(page, 'Flappy Snoopy')
  await page.getByRole('button', { name: 'Start flight' }).click()
  await page.keyboard.press('Space')
  await page.getByRole('button', { name: 'Pause flight' }).click()
  await expect(page.getByText('Flight paused', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Resume flight' }).click()
  await expect(page.getByText('Back on the ground')).toBeVisible()
  expect((await readSave(page)).flappy.totalRuns).toBe(1)
  await page.getByRole('button', { name: 'Fly again' }).click()
  await expect.poll(async () => (await readSave(page)).flappy.totalRuns).toBe(2)
})
test('production PWA caches the meadow and all flight photographs for offline play', async ({
  page,
  context,
}) => {
  await ready(page)
  await page.evaluate(() => navigator.serviceWorker.ready)
  await play(page, 'Flappy Snoopy')
  await expect
    .poll(async () =>
      page.evaluate(async () => {
        const name = (await caches.keys()).find((k) => k.startsWith('nans-meadow-cache'))
        return name
          ? (await (await caches.open(name)).keys()).filter((r) => r.url.includes('/obstacles/'))
              .length
          : 0
      }),
    )
    .toBe(32)
  await context.setOffline(true)
  await page.reload()
  await expect(page.locator('.actor')).toBeVisible()
  await play(page, 'Wordle')
  await expect(page.locator('.word-key')).toHaveCount(28)
  await back(page)
  await play(page, 'Flappy Snoopy')
  await page.getByRole('button', { name: 'Start flight' }).click()
  await expect(page.getByRole('button', { name: 'Pause flight' })).toBeVisible()
})
test('audio preferences and real volume sliders persist', async ({ page }) => {
  await ready(page)
  await page.getByRole('button', { name: 'Music on', exact: true }).click()
  await page.getByRole('button', { name: 'Adjust volume' }).click()
  await page.getByRole('slider').first().fill('33')
  await page.getByRole('button', { name: 'Close', exact: true }).click()
  await page.reload()
  await expect(page.getByRole('button', { name: 'Music off', exact: true })).toBeVisible()
  expect((await readSave(page)).audio.musicVolume).toBe(0.33)
})
for (const [name, width, height] of [
  ['small portrait', 320, 568],
  ['portrait', 390, 844],
  ['landscape', 844, 390],
  ['laptop', 1280, 720],
] as const) {
  test('all screens fit ' + name, async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width, height }, hasTouch: width < 900 })
    const page = await context.newPage()
    const errors: string[] = []
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('response', (r) => {
      if (r.status() >= 400) errors.push(r.status() + ' ' + r.url())
    })
    await ready(page)
    async function check(selector: string) {
      const bounds = await page.locator(selector).evaluateAll((es) =>
        es
          .filter((e) => e.getClientRects().length > 0)
          .map((e) => {
            const r = e.getBoundingClientRect()
            return [r.left, r.top, r.right, r.bottom]
          }),
      )
      for (const [l, t, r, b] of bounds) {
        expect(l).toBeGreaterThanOrEqual(-1)
        expect(t).toBeGreaterThanOrEqual(-1)
        expect(r).toBeLessThanOrEqual(width + 1)
        expect(b).toBeLessThanOrEqual(height + 1)
      }
      expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBeLessThanOrEqual(
        height,
      )
    }
    await check('.game-link,.sound-panel button,.treat-house,.actor,.collection-link')
    for (const game of ['Wordle', 'Tic-tac-toe', 'Flappy Snoopy']) {
      await play(page, game)
      await check('.game-window button,.tile')
      await back(page)
    }
    await page.locator('[data-collection]').click()
    await expect(page.getByText('Your first lily is waiting.')).toBeVisible()
    expect(errors).toEqual([])
    await context.close()
  })
}
test('WebKit iPhone emulation supports touch wake and standalone-sized game screens', async ({
  playwright,
}) => {
  const b = await playwright.webkit.launch()
  try {
    const ctx = await b.newContext({ ...devices['iPhone 13'], baseURL: 'http://127.0.0.1:4173' })
    const page = await ctx.newPage()
    await ready(page)
    await page.locator('.actor').tap()
    await expect(page.locator('.bubble')).toHaveText('Happy Birthday Anouk!')
    await page.getByRole('button', { name: 'Play Wordle' }).tap()
    await page.getByRole('button', { name: 'A', exact: true }).tap()
    await expect(page.locator('.tile').first()).toHaveText('A')
    await page.setViewportSize({ width: 844, height: 390 })
    await expect
      .poll(async () => {
        const enter = await page.getByRole('button', { name: 'ENTER', exact: true }).boundingBox()
        return enter!.y + enter!.height
      })
      .toBeLessThanOrEqual(390)
  } finally {
    await b.close()
  }
})
