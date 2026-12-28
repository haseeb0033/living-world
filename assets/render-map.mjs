// Bake two small backgrounds directly from the same 3D scene for the lightweight view.
import { chromium } from 'playwright-core'
import { createServer } from 'vite'
import { profiles } from '../src/town.js'
import fs from 'node:fs'
const server = await createServer({ server: { port: 3189, host: '127.0.0.1' }, logLevel: 'error' })
await server.listen()
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium',
  args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--disable-dev-shm-usage'],
})
try {
  for (const [name, hour] of [
    ['day', 10],
    ['night', 21],
  ]) {
    const page = await browser.newPage({ viewport: { width: 1536, height: 1344 } })
    page.on('pageerror', console.error)
    const world = {
      time: hour * 60,
      speed: 0,
      frac: 0,
      minutesPerSecond: 0,
      people: profiles.map((_, id) => ({ id, at: 'h1', action: 'Sleeping', alive: true })),
    }
    await page.route('**/bake', (route) =>
      route.fulfill({
        body: '<body style="margin:0;overflow:hidden"><div id="view" style="position:absolute;inset:0"></div></body>',
        contentType: 'text/html',
      })
    )
    await page.goto(server.resolvedUrls.local[0] + 'bake')
    await page.evaluate(async (world) => {
      const { initScene } = await import('/src/scene.js')
      await new Promise((resolve, reject) => {
        initScene(document.querySelector('#view'), {
          world,
          stamp: performance.now(),
          bake: true,
          ready: resolve,
        }).catch(reject)
      })
    }, world)
    await page.screenshot({ path: 'public/map-' + name + '.jpg', quality: 68 })
    console.log(name, fs.statSync('public/map-' + name + '.jpg').size)
    await page.close()
  }
} finally {
  await browser.close()
  await server.close()
}
