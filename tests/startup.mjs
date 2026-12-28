import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium',
  args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--disable-dev-shm-usage'],
})
const base = process.env.TEST_ORIGIN || 'http://localhost:3107/'
const snap = process.env.SNAP
async function run(kind) {
  const p = await browser.newPage({ viewport: { width: 1280, height: 863 } })
  const problems = []
  p.on('pageerror', (err) => {
    problems.push(err.message)
    console.error(err)
  })
  p.on('console', (msg) => {
    if (['error', 'warning'].includes(msg.type())) console.log(msg.text().slice(0, 250))
  })
  let held
  if (kind === 'texture')
    await p.route('**/fast/grass_ground.jpg', (r) => {
      held = r
    })
  if (kind === 'model') {
    await p.route('**/fast/town.glb', (r) => {
      held = r
    })
    await p.route('**/api/world', (r) => r.abort())
  }
  if (kind === 'noGPU')
    await p.addInitScript(() => {
      const get = HTMLCanvasElement.prototype.getContext
      HTMLCanvasElement.prototype.getContext = function (t, ...args) {
        return t.startsWith('webgl') ? null : get.call(this, t, ...args)
      }
    })
  if (kind === 'slow') {
    const client = await p.context().newCDPSession(p)
    await client.send('Network.enable')
    await client.send('Network.emulateNetworkConditions', {
      offline: false,
      latency: 180,
      downloadThroughput: 160000,
      uploadThroughput: 64000,
    })
  }
  const start = Date.now()
  await p.goto(base + (['lite', 'switch'].includes(kind) ? '?view=map' : ''), {
    waitUntil: 'domcontentloaded',
  })
  await p.locator('.time').waitFor({ timeout: 4500 })
  console.log(kind, 'HUD ready', Date.now() - start, 'ms')
  if (kind === 'switch') {
    await p.getByRole('button', { name: 'Open 3D' }).click()
    await p.locator('button.mode-button[class~="3d"]').waitFor()
    await p.getByRole('button', { name: 'Live map' }).click()
    await p.locator('.map-sheet').waitFor()
    await p.locator('.canvas canvas').waitFor({ state: 'detached' })
  } else if (kind === 'model' || kind === 'lite') {
    await p.locator('.map-sheet').waitFor()
    await p.locator('nav [aria-label="Residents"]').click()
    assert.equal(await p.locator('.personLine').count(), 20)
    await p.locator('[aria-label="Close"]').click()
    if (kind === 'model') {
      await p.locator('.mode-button.pending').click()
      await p.locator('.mode-button.map').waitFor()
    }
  } else if (kind === 'noGPU') {
    await p.locator('.mode-button.failed').waitFor({ timeout: 10000 })
    assert.equal(
      (await p.locator('.map-resident').count()) > 0 || (await p.locator('.map-site').count()) > 0,
      true
    )
  } else {
    await p.locator('.mode-button[class~="3d"]').waitFor({ timeout: 20000 })
    console.log('3D ready', Date.now() - start, 'ms')
    if (kind === 'texture') assert(held)
  }
  assert.equal(await p.locator('.loading').count(), 0)
  await p.waitForTimeout(500)
  console.log(
    kind,
    'download',
    await p.evaluate(
      () =>
        performance.getEntriesByType('resource').reduce((s, e) => s + e.transferSize, 0) +
        performance.getEntriesByType('navigation')[0].transferSize
    )
  )
  if (snap) await p.screenshot({ path: snap + '/' + kind + '.jpg', quality: 90 })
  await p.close()
  assert.deepEqual(problems, [])
}
try {
  for (let k of process.argv.length > 2
    ? process.argv.slice(2)
    : ['lite', 'model', 'texture', 'noGPU', 'switch', 'normal'])
    await run(k)
} finally {
  await browser.close()
}
