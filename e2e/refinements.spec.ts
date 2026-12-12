import { expect, test } from '@playwright/test'

for (const touch of [false, true]) {
  test(`body dragging with ${touch ? 'touch' : 'a mouse'} keeps Snoopy on the grass`, async ({
    browser,
  }) => {
    const context = await browser.newContext({
      baseURL: 'http://127.0.0.1:4173',
      viewport: touch ? { width: 390, height: 844 } : { width: 1280, height: 720 },
      hasTouch: touch,
      isMobile: touch,
    })
    try {
      const page = await context.newPage()
      await page.clock.install()
      await page.goto('/')
      const actor = page.locator('.actor')
      const anchor = page.locator('.pet-anchor')
      if (touch) await actor.tap()
      else await actor.click()
      await expect(page.locator('.bubble-text')).toHaveText('Happy Birthday Anouk!')
      await page.clock.runFor(4200)
      const box = (await actor.boundingBox())!
      const before = (await anchor.boundingBox())!
      const x = box.x + box.width * 0.52,
        y = box.y + box.height * 0.83
      const cdp = touch ? await context.newCDPSession(page) : null
      if (cdp)
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] })
      else {
        await page.mouse.move(x, y)
        await page.mouse.down()
      }
      await page.clock.runFor(340)
      if (cdp)
        await cdp.send('Input.dispatchTouchEvent', {
          type: 'touchMove',
          touchPoints: [{ x: x - 75, y: y - 22 }],
        })
      else await page.mouse.move(x - 160, y - 22)
      await expect(anchor).toHaveClass(/lifted/)
      await expect(actor).toHaveClass(/standing/)
      if (cdp) await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
      else await page.mouse.up()
      await expect(anchor).not.toHaveClass(/lifted/)
      await expect.poll(async () => (await anchor.boundingBox())!.x).toBeLessThan(before.x - 12)
      const settled = (await anchor.boundingBox())!.x
      const normalized = await page
        .locator('.meadow-scene')
        .evaluate((el) => (el as HTMLElement).style.getPropertyValue('--pet-x'))
      await page.getByRole('button', { name: 'Play Wordle' }).click()
      await page.getByRole('button', { name: 'Back to Snoopy' }).click()
      expect(Math.abs((await anchor.boundingBox())!.x - settled)).toBeLessThan(1)
      if (!touch) {
        const moved = (await actor.boundingBox())!
        const dispenser = (await page.locator('.treat-house').boundingBox())!
        await page.mouse.move(dispenser.x + dispenser.width / 2, dispenser.y + dispenser.height / 2)
        await page.mouse.down()
        await page.mouse.move(moved.x + moved.width * 0.19, moved.y + moved.height * 0.3)
        await page.mouse.up()
        await expect(actor).toHaveClass(/happy/)
      }
      await page.clock.runFor(61000)
      await expect(actor).toHaveClass(/sleeping/)
      expect(Math.abs((await anchor.boundingBox())!.x - settled)).toBeLessThan(1)
      expect(
        await page
          .locator('.meadow-scene')
          .evaluate((el) => (el as HTMLElement).style.getPropertyValue('--pet-x')),
      ).toBe(normalized)
      await page.setViewportSize({ width: 844, height: 390 })
      await expect
        .poll(async () => {
          const sprite = (await actor.boundingBox())!,
            meadow = (await page.locator('.meadow-scene').boundingBox())!
          return (
            sprite.x >= meadow.x &&
            sprite.y >= meadow.y &&
            sprite.x + sprite.width <= meadow.x + meadow.width &&
            sprite.y + sprite.height <= meadow.y + meadow.height
          )
        })
        .toBe(true)
    } finally {
      await context.close()
    }
  })
}

test('multiline dialogue pages through every character on a narrow rotated phone', async ({
  browser,
}) => {
  const context = await browser.newContext({
    baseURL: 'http://127.0.0.1:4173',
    viewport: { width: 568, height: 320 },
    serviceWorkers: 'block',
  })
  try {
    const page = await context.newPage()
    const message =
      'Happy Birthday Anouk!\n' + 'A little note from the meadow, with love. '.repeat(22) + '♥'
    await page.route('**/assets/index-*.js', async (route) => {
      const response = await route.fetch()
      const source = (await response.text()).replace(
        JSON.stringify('Happy Birthday Anouk!'),
        JSON.stringify(message),
      )
      await route.fulfill({ response, body: source })
    })
    await page.clock.install()
    await page.goto('/')
    await page.evaluate(() => document.fonts.ready)
    await page.locator('.actor').click()
    await expect(page.getByRole('button', { name: 'Next ›' })).toBeVisible()
    await page.clock.runFor(7000)
    let result = ''
    const bubble = page.locator('.bubble')
    for (let i = 0; i < 50 && (await bubble.isVisible()); i++) {
      const b = (await bubble.boundingBox())!,
        actor = (await page.locator('.actor').boundingBox())!
      const meadow = (await page.locator('.meadow-scene').boundingBox())!
      expect(b.y).toBeGreaterThanOrEqual(meadow.y)
      expect(b.y + b.height).toBeLessThan(actor.y)
      const text = page.locator('.bubble-text')
      expect(await text.evaluate((el) => getComputedStyle(el).fontFamily)).toContain('Nunito')
      expect(
        await text.evaluate(
          (el) =>
            el.scrollHeight <= el.clientHeight &&
            el.scrollWidth <= el.clientWidth &&
            getComputedStyle(el.parentElement!).overflowY === 'visible',
        ),
      ).toBe(true)
      result += await text.textContent()
      await bubble.getByRole('button').click()
    }
    expect(result).toBe(message)
    await expect(bubble).toBeHidden()
  } finally {
    await context.close()
  }
})

test('ordinary biscuit movement stays silent, teasing whimpers, and a game loss keeps the losing sample', async ({
  page,
}) => {
  const samples: string[] = []
  page.on('request', (req) => {
    const sample = req.url().split('/').at(-1)!
    if (req.resourceType() === 'fetch' && ['whimper.mp3', 'lose.mp3'].includes(sample))
      samples.push(sample)
  })
  await page.clock.install()
  await page.goto('/')
  const actor = page.locator('.actor')
  await actor.click()
  await page.clock.runFor(4200)
  const b = (await actor.boundingBox())!,
    h = (await page.locator('.treat-house').boundingBox())!
  const take = async () => {
    await page.mouse.move(h.x + h.width / 2, h.y + h.height / 2)
    await page.mouse.down()
  }
  await take()
  await page.mouse.move(h.x - 20, h.y)
  await page.mouse.up()
  expect(samples).toEqual([])
  await take()
  await page.mouse.move(b.x + b.width * 0.19, b.y + b.height * 0.3)
  await page.clock.runFor(200)
  await page.mouse.move(b.x + b.width + 80, b.y)
  await page.mouse.up()
  await expect(actor).toHaveClass(/sad/)
  await expect.poll(() => samples.includes('whimper.mp3')).toBe(true)
  expect(samples).not.toContain('lose.mp3')
  await page.getByRole('button', { name: 'Play Flappy Snoopy' }).click()
  await page.getByRole('button', { name: 'Start flight' }).click()
  await page.clock.runFor(3500)
  await expect(page.getByText('Back on the ground')).toBeVisible()
  await expect.poll(() => samples.includes('lose.mp3')).toBe(true)
})
