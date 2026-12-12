import { test, expect } from '@playwright/test'

test('touch rubbing earns two separate flowers and keeps contact while the sprite changes', async ({
  browser,
}) => {
  const ctx = await browser.newContext({
    baseURL: 'http://127.0.0.1:4173',
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  })
  const page = await ctx.newPage()
  await page.clock.install()
  await page.goto('/')
  const cdp = await ctx.newCDPSession(page),
    actor = page.locator('.actor')
  await actor.tap()
  await expect(page.locator('.bubble')).toHaveText('Happy Birthday Anouk!')
  await page.clock.runFor(4100)
  for (let cycle = 1; cycle <= 2; cycle++) {
    const b = (await actor.boundingBox())!,
      x = b.x + b.width * 0.48,
      y = b.y + b.height * 0.24
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [{ x, y, id: 1 }],
    })
    for (let i = 0; i < 58; i++) {
      await page.clock.runFor(95)
      await cdp.send('Input.dispatchTouchEvent', {
        type: 'touchMove',
        touchPoints: [{ x: x + (i % 2 ? 11 : -11), y, id: 1 }],
      })
    }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    await expect(actor).toHaveClass(/loving/)
    await actor.tap()
    await actor.tap()
    await expect
      .poll(() =>
        page.evaluate(
          () => JSON.parse(localStorage.getItem('nans-meadow.progress.v1') || '{}').lilyCount,
        ),
      )
      .toBe(cycle)
    await page.clock.runFor(2900)
  }
  const house = page.locator('.treat-house'),
    h = (await house.boundingBox())!,
    b = (await actor.boundingBox())!
  await cdp.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [{ x: h.x + h.width / 2, y: h.y + h.height / 2, id: 2 }],
  })
  await cdp.send('Input.dispatchTouchEvent', {
    type: 'touchMove',
    touchPoints: [{ x: b.x + b.width * 0.19, y: b.y + b.height * 0.3, id: 2 }],
  })
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  await expect(actor).toHaveClass(/happy/)
  await ctx.close()
})

test('two tabs submitting the same puzzle preserve one result and one lily', async ({
  context,
  page,
}) => {
  await page.goto('/')
  const other = await context.newPage()
  await other.goto('/')
  for (const p of [page, other]) await p.getByRole('button', { name: 'Play Wordle' }).click()
  const answer = await page.evaluate(
    () => JSON.parse(localStorage.getItem('nans-meadow.progress.v1')!).word.puzzle.answer as string,
  )
  for (const p of [page, other]) await p.keyboard.type(answer)
  await Promise.all([page.keyboard.press('Enter'), other.keyboard.press('Enter')])
  for (const p of [page, other]) {
    await expect
      .poll(() =>
        p.evaluate(() => JSON.parse(localStorage.getItem('nans-meadow.progress.v1')!).lilyCount),
      )
      .toBe(1)
    expect(
      await p.evaluate(
        () => JSON.parse(localStorage.getItem('nans-meadow.progress.v1')!).word.wins,
      ),
    ).toBe(1)
  }
})
