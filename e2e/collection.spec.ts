import { expect, test, type Page } from '@playwright/test'
import type { Lily } from '../src/state/progress'

const key = 'nans-meadow.progress.v1'
const sources: Lily['source'][] = ['Snoopy', 'Tic-tac-toe', 'Flappy Snoopy', 'Wordle']
function gifts(count: number): Lily[] {
  return Array.from({ length: count }, (_, i) => ({
    id: 'gift-' + i,
    source: sources[i % sources.length],
    at: Date.UTC(2025, 0, 1 + i),
  }))
}
async function open(page: Page, lilies: Lily[]) {
  await page.addInitScript(
    ({ key, lilies }) => {
      if (!localStorage.getItem(key))
        localStorage.setItem(key, JSON.stringify({ version: 1, lilies, lilyCount: lilies.length }))
    },
    { key, lilies },
  )
  await page.goto('/')
  await page.locator('[data-collection]').click()
}

test('an empty collection has one aligned empty vase and no flower buttons', async ({ page }) => {
  await open(page, [])
  await expect(page.locator('.vase-current')).toHaveAttribute('src', /vase_empty\.png$/)
  await expect(page.locator('.collection-total')).toHaveText('0 lilies collected')
  await expect(page.locator('.flower-hotspot')).toHaveCount(0)
})

for (const viewport of [
  { width: 390, height: 844 },
  { width: 844, height: 390 },
  { width: 1366, height: 768 },
]) {
  test(`each visible flower opens its own date and source at ${viewport.width} × ${viewport.height}`, async ({
    browser,
  }) => {
    const context = await browser.newContext({
      baseURL: 'http://127.0.0.1:4173',
      viewport,
      hasTouch: true,
    })
    try {
      const page = await context.newPage()
      const lilies = gifts(11)
      await open(page, lilies)
      await expect(page.locator('.collection-total')).toHaveText('11 lilies collected')
      for (let i = 0; i < lilies.length; i++) {
        const flower = page.getByRole('button', {
          name: `Lily ${i + 1}, ${lilies[i].source}`,
          exact: true,
        })
        if (!(await flower.count()))
          await page.getByRole('button', { name: 'Next shelf page' }).tap()
        const mapped = await flower.evaluate(async (button) => {
          const img = button.parentElement!.querySelector<HTMLImageElement>('.vase-current')!
          await img.decode()
          const art = img.getBoundingClientRect(),
            target = button.getBoundingClientRect()
          const canvas = document.createElement('canvas')
          canvas.width = img.naturalWidth
          canvas.height = img.naturalHeight
          const ctx = canvas.getContext('2d')!
          ctx.drawImage(img, 0, 0)
          const x = ((target.x + target.width / 2 - art.x) * canvas.width) / art.width
          const y = ((target.y + target.height / 2 - art.y) * canvas.height) / art.height
          return {
            x,
            y,
            art: art.toJSON(),
            target: target.toJSON(),
            alpha: ctx.getImageData(x, y, 1, 1).data[3],
          }
        })
        expect(mapped.alpha, `Lily ${i + 1}: ${JSON.stringify(mapped)}`).toBeGreaterThan(0)
        const bounds = (await flower.boundingBox())!
        await page.touchscreen.tap(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2)
        const memory = page.getByRole('region', { name: 'Lily memory' })
        await expect(memory.locator('time')).toHaveAttribute(
          'datetime',
          new Date(lilies[i].at).toISOString(),
        )
        await expect(memory).toContainText(['Snoopy', 'Tic-Tac-Toe', 'flight', 'Wordle'][i % 4])
        const box = (await memory.boundingBox())!
        expect(box.y + box.height).toBeLessThanOrEqual(viewport.height)
        await memory.getByRole('button', { name: 'Close lily memory' }).tap()
      }
      expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBeLessThanOrEqual(
        viewport.height,
      )
      await page.reload()
      await page.locator('[data-collection]').click()
      await expect(page.locator('.collection-total')).toHaveText('11 lilies collected')
      expect(
        await page.evaluate((key) => JSON.parse(localStorage.getItem(key)!).lilies, key),
      ).toEqual(lilies)
    } finally {
      await context.close()
    }
  })
}

test('a long collection paginates and a second tab updates the active shelf', async ({
  page,
  context,
}) => {
  const lilies = gifts(100)
  await open(page, lilies)
  const next = page.getByRole('button', { name: 'Next shelf page' })
  for (let i = 0; i < 20 && (await next.isEnabled()); i++) await next.click()
  await expect(page.getByRole('group', { name: 'Vase 20, 5 of 5 lilies' })).toBeVisible()
  const other = await context.newPage()
  await other.goto('/')
  const latest: Lily = {
    id: 'new-wordle',
    source: 'Wordle',
    at: Date.UTC(2025, 5),
    details: { answer: 'apple', guesses: 2 },
  }
  await other.evaluate(
    ({ key, latest }) => {
      const state = JSON.parse(localStorage.getItem(key)!)
      state.lilies.push(latest)
      state.lilyCount++
      localStorage.setItem(key, JSON.stringify(state))
    },
    { key, latest },
  )
  await expect(page.getByRole('group', { name: 'Vase 21, 1 of 5 lilies' })).toBeVisible()
  await page.getByRole('button', { name: 'Lily 101, Wordle' }).click()
  await expect(page.getByRole('region', { name: 'Lily memory' })).toContainText('APPLE')
  await expect(page.getByRole('region', { name: 'Lily memory' })).toContainText('2 guesses')
  await page.getByRole('button', { name: 'Previous shelf page' }).click()
  await expect(page.getByRole('group', { name: 'Vase 20, 5 of 5 lilies' })).toBeVisible()
  await expect(page.locator('.collection-total')).toHaveText('101 lilies collected')
})

test('filling a vase, starting another, and reopening the display offline preserve the same rewards', async ({
  page,
  context,
}) => {
  await open(page, gifts(4))
  await page.evaluate(() => navigator.serviceWorker.ready)
  const other = await context.newPage()
  await other.goto('/')
  for (const count of [5, 6]) {
    const reward = gifts(count).at(-1)!
    await other.evaluate(
      ({ key, reward }) => {
        const state = JSON.parse(localStorage.getItem(key)!)
        state.lilies.push(reward)
        state.lilyCount = state.lilies.length
        localStorage.setItem(key, JSON.stringify(state))
      },
      { key, reward },
    )
    await expect(page.locator('.collection-total')).toHaveText(`${count} lilies collected`)
    await expect(page.locator('.vase-current').first()).toHaveAttribute('src', /vase_5\.png$/)
  }
  await expect(page.locator('.vase-current').last()).toHaveAttribute('src', /vase_1\.png$/)
  await other.close()
  await context.setOffline(true)
  await page.reload()
  await page.locator('[data-collection]').click()
  await expect(page.locator('.flower-hotspot')).toHaveCount(6)
  await expect
    .poll(() =>
      page
        .locator('.vase-current')
        .evaluateAll((images) =>
          images.every((img) => (img as HTMLImageElement).naturalWidth === 200),
        ),
    )
    .toBe(true)
  await page.getByRole('button', { name: 'Lily 6, Tic-tac-toe' }).click()
  await expect(page.getByRole('region', { name: 'Lily memory' })).toContainText('Tic-Tac-Toe')
})
