import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
const host = process.env.TEST_ORIGIN
if (!host) throw Error('Set TEST_ORIGIN to an isolated test server')
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium',
  args: [
    '--no-sandbox',
    '--enable-unsafe-swiftshader',
    '--use-gl=angle',
    '--use-angle=swiftshader',
    '--disable-dev-shm-usage',
  ],
})
const page = await browser.newPage({ viewport: { width: 1280, height: 790 } })
const errors = []
page.on('pageerror', (e) => errors.push(String(e)))
page.on('console', (e) => {
  if (e.type() === 'error') errors.push(e.text())
})
const btn = (name) => page.getByRole('button', { name, exact: true }).last()
const tap = async (n) => {
  console.log('Testing', n)
  await btn(n).click()
}
const snap = async (name) => {
  if (process.env.SNAP)
    await page.screenshot({ path: process.env.SNAP + '/' + name + '.jpg', quality: 92 })
}
page.setDefaultTimeout(9000)
const read = () => fetch(new URL('/api/world', host)).then((r) => r.json())
try {
  await page.goto(new URL('/?view=map', host).href)
  await page.locator('.time').waitFor()
  if (await btn('Pause').count()) await tap('Pause')
  await btn('Resume').waitFor()
  const d = (await read()).day
  await tap('Residents')
  await page.getByPlaceholder('Find a resident or job').fill('Maya')
  await page.locator('.personLine').click()
  await page.getByText('Life goal').waitFor()
  await page.waitForTimeout(350)
  await snap('profile')
  await tap('Persona')
  await page.getByText('Decision style').waitFor()
  await tap('Memories')
  await page.locator('.panel .event').first().click()
  await page.getByRole('dialog', { name: 'Activity' }).waitFor()
  await tap('Back')
  await tap('Talk')
  await page.getByPlaceholder('Ask Maya…').fill('What is your dream?')
  await tap('Send')
  await page.getByText('My goal is simple.', { exact: false }).waitFor()
  await tap('Follow')
  await page.waitForTimeout(300)
  await snap('follow')
  await tap('Stop following')
  await tap('Economy')
  await page.getByText('Market prices').waitFor()
  await page.waitForTimeout(300)
  await snap('market')
  await page.locator('.transaction').first().click()
  await page.getByText('Properties', { exact: true }).waitFor()
  await tap('Back')
  await tap('Ledger')
  assert((await page.locator('.transaction').count()) > 0)
  await tap('Aid')
  await tap('Metrics')
  await page.getByText('Wealth Gini', { exact: false }).first().waitFor()
  await tap('Close')
  await tap('Journal')
  await tap('Money')
  await page.locator('.panel .event').first().click()
  await page.getByText('Activity', { exact: true }).waitFor()
  await tap('Close')
  await tap('Influence')
  await tap('Stub')
  await page.getByText('with Stub', { exact: false }).waitFor()
  await page.getByText('Job loss', { exact: true }).click()
  await page.getByLabel('Affected resident').selectOption('teacher')
  await tap('Apply job loss')
  await page.getByText('Job loss recorded in Journal').waitFor()
  await page.waitForTimeout(300)
  await snap('influence')
  await page.getByText('Skip to tomorrow', { exact: true }).click()
  await page
    .locator('.time')
    .getByText('Day ' + (d + 1), { exact: true })
    .waitFor()
  const current = await read()
  assert.equal(current.mode, 'stub')
  assert.equal(current.people[0].job_status, 'locked_out')
  await tap('Close')
  await tap('Settings')
  assert.equal(await page.locator('input[type=password]:visible').count(), 0)
  await tap('Autopilot')
  await page.locator('.switcher .sel', { hasText: 'Autopilot' }).waitFor()
  await tap('Close')
  await tap('2× speed')
  await tap('Pause')
  await tap('Hide labels')
  await tap('Zoom in')
  await tap('Reset camera')
  await tap('Show labels')
  await tap('1× speed')
  await tap('Pause')
  await page.setViewportSize({ width: 390, height: 844 })
  await tap('Journal')
  await tap('Days')
  await page.waitForTimeout(350)
  await snap('mobile-days')
  await page.locator('summary').first().click()
  await page.locator('.report .event').first().click()
  await tap('Close')
  await tap('Settings')
  await tap('Start new run')
  await page.getByLabel('New run seed').fill('1')
  await tap('Start day 1')
  await page.locator('.time').getByText('Day 1', { exact: true }).waitFor()
  assert.equal(await page.evaluate(() => document.body.scrollWidth), 390)
  assert.deepEqual(errors, [])
  console.log('All interaction tests passed')
} catch (e) {
  await snap('problem')
  throw e
} finally {
  console.log(errors)
  await browser.close()
}
