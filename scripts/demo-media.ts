// Demo assets (#223): records the sample flow once per language and takes the
// README screenshots, against a local static build served by serve-static.ts,
// with the sample file and the stored demo run only. The flow starts at /app/;
// / is the website's home. No key, and no request
// may leave the page: every request to another origin fails the run.
//
//   npm run generate && node scripts/demo-media.ts [--no-video]
//
// Recordings: 1,280 by 800 px, light theme, motion on (so the redaction wipe
// shows once), under a minute each. ffmpeg (brew install ffmpeg) turns them
// into docs/media/demo.gif (English, for the README, under 5 MB) and
// demo-en.mp4 and demo-de.mp4 (H.264, release assets, not committed):
//   ffmpeg -y -i <webm> -c:v libx264 -pix_fmt yuv420p -movflags +faststart -crf 24 <mp4>
//   ffmpeg -y -i <mp4> -vf "fps=8,scale=960:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=96[p];[b][p]paletteuse=dither=bayer:bayer_scale=5" <gif>
// The GIF is made from the MP4, not the WebM: the same settings give 3.5 MB
// from the MP4 and 7.4 MB from the WebM (run of 2026-12-01).
// Screenshots: start, columns, review, report and accuracy, light and dark,
// English, 1,280 by 800 px, reduced motion, into docs/media/<name>-<theme>.png.
// Sizes are printed at the end. Run of 2026-12-01 (release 0.4.3): demo.gif
// 3,609 KB, demo-en.mp4 1,618 KB, demo-de.mp4 1,644 KB, 35 s of flow per
// language; the screenshots 90 to 179 KB each.
import { execFileSync, spawn } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'
import { chromium, type Page } from 'playwright'

const PORT = 4197
const BASE = `http://localhost:${PORT}`
const MEDIA = 'docs/media'
const VIEWPORT = { width: 1280, height: 800 }
const VIDEO = !process.argv.includes('--no-video')

const T = {
  en: { path: '', tryIt: 'Try an example', open: 'Open the sample', find: /^Find personal data in/, remove: 'Remove R', download: 'Download the cleaned file', cont: 'Continue to analyze', demo: 'Show the demo analysis', segments: 'Segments', trends: 'Over time', markdown: 'Download the report as Markdown' },
  de: { path: '/de', tryIt: 'Beispiel ausprobieren', open: 'Beispieldatei öffnen', find: /^Personenbezogene Daten in/, remove: 'Entfernen R', download: 'Bereinigte Datei herunterladen', cont: 'Weiter zur Analyse', demo: 'Demo-Analyse anzeigen', segments: 'Segmente', trends: 'Im Zeitverlauf', markdown: 'Bericht als Markdown herunterladen' },
} as const
type Lang = keyof typeof T

/** Fails the run on any request to another origin: the assets prove the promise as the tests do. */
function guard(page: Page, foreign: string[]) {
  page.on('request', (request) => {
    if (new URL(request.url()).origin !== BASE) foreign.push(request.url())
  })
}
const hydrated = (page: Page) => page.waitForFunction(() => (document.getElementById('__nuxt') as unknown as { __vue_app__?: { $nuxt?: { isHydrating?: boolean } } })?.__vue_app__?.$nuxt?.isHydrating === false, null, { timeout: 30000 })
const pause = (page: Page, ms: number) => page.waitForTimeout(ms)
const scrollTo = (page: Page, name: string) => page.getByRole('heading', { level: 2, name }).evaluate(element => element.scrollIntoView({ behavior: 'smooth', block: 'start' }))

/** The sample flow, as a visitor would click it, with pauses to read. */
async function flow(page: Page, lang: Lang) {
  const t = T[lang]
  await page.goto(`${BASE}${t.path}/app/`)
  await hydrated(page)
  await pause(page, 2500)
  await page.getByRole('button', { name: t.tryIt }).click()
  await pause(page, 1500)
  await page.getByRole('button', { name: t.open }).click()
  await page.getByRole('button', { name: t.find }).waitFor()
  await pause(page, 3000)
  await page.getByRole('button', { name: t.find }).click()
  await page.waitForURL(/review/)
  await pause(page, 3500)
  // One removal with the pointer: the wipe from left to right, once.
  await page.getByRole('button', { name: t.remove }).first().click()
  await pause(page, 3000)
  await page.getByRole('link', { name: t.download }).click()
  await page.waitForURL(/download/)
  await pause(page, 3500)
  await page.getByRole('link', { name: t.cont }).last().click()
  await page.waitForURL(/analyze/)
  await pause(page, 3000)
  await page.getByRole('button', { name: t.demo }).click()
  await page.waitForURL(/report/)
  await page.getByRole('heading', { level: 1 }).waitFor()
  await pause(page, 4000)
  await scrollTo(page, t.segments)
  await pause(page, 4000)
  await scrollTo(page, t.trends)
  await pause(page, 4000)
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: t.markdown }).click()
  await (await download).path()
  await pause(page, 2500)
}

const server = spawn('node', ['scripts/serve-static.ts', '--port', String(PORT)], { stdio: ['ignore', 'pipe', 'inherit'] })
try {
  for (let tries = 0; ; tries++) {
    try {
      if ((await fetch(`${BASE}/`)).ok) break
    }
    catch {
      if (tries > 50) throw new Error('the static server did not start; run npm run generate first')
    }
    await sleep(200)
  }
  mkdirSync(MEDIA, { recursive: true })
  const foreign: string[] = []
  const browser = await chromium.launch()
  const sizes: Record<string, number> = {}

  if (VIDEO) {
    const dir = mkdtempSync(join(tmpdir(), 'painfold-demo-'))
    for (const lang of ['en', 'de'] as const) {
      const context = await browser.newContext({ viewport: VIEWPORT, colorScheme: 'light', reducedMotion: 'no-preference', acceptDownloads: true, recordVideo: { dir, size: VIEWPORT } })
      const page = await context.newPage()
      guard(page, foreign)
      const started = Date.now()
      await flow(page, lang)
      const seconds = (Date.now() - started) / 1000
      const video = page.video()
      await context.close()
      const webm = await video!.path()
      const mp4 = join(MEDIA, `demo-${lang}.mp4`)
      execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', webm, '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-crf', '24', mp4])
      sizes[mp4] = statSync(mp4).size
      if (lang === 'en') {
        const gif = join(MEDIA, 'demo.gif')
        execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', mp4, '-vf', 'fps=8,scale=960:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=96[p];[b][p]paletteuse=dither=bayer:bayer_scale=5', gif])
        sizes[gif] = statSync(gif).size
      }
      console.log(`${lang}: ${seconds.toFixed(1)} s of flow`)
      if (seconds > 60) throw new Error(`${lang}: the recording is over a minute`)
    }
    rmSync(dir, { recursive: true, force: true })
  }

  // Screenshots, English, both themes: the public pages and the sample flow's steps.
  for (const theme of ['light', 'dark'] as const) {
    const context = await browser.newContext({ viewport: VIEWPORT, colorScheme: theme, reducedMotion: 'reduce' })
    const page = await context.newPage()
    guard(page, foreign)
    const shot = async (name: string) => {
      await page.evaluate(() => document.fonts.ready)
      await pause(page, 300)
      const file = join(MEDIA, `${name}-${theme}.png`)
      await page.screenshot({ path: file })
      sizes[file] = statSync(file).size
    }
    const t = T.en
    await page.goto(`${BASE}/app/`)
    await hydrated(page)
    await shot('start')
    await page.goto(`${BASE}/accuracy/`)
    await hydrated(page)
    await shot('accuracy')
    await page.goto(`${BASE}/app/`)
    await hydrated(page)
    await page.getByRole('button', { name: t.tryIt }).click()
    await page.getByRole('button', { name: t.open }).click()
    await page.getByRole('button', { name: t.find }).waitFor()
    await shot('columns')
    await page.getByRole('button', { name: t.find }).click()
    await page.waitForURL(/review/)
    await pause(page, 1500)
    await shot('review')
    await page.getByRole('link', { name: t.download }).click()
    await page.waitForURL(/download/)
    await page.getByRole('link', { name: t.cont }).last().click()
    await page.waitForURL(/analyze/)
    await page.getByRole('button', { name: t.demo }).click()
    await page.waitForURL(/report/)
    await page.getByRole('heading', { level: 1 }).waitFor()
    await shot('report')
    await context.close()
  }
  await browser.close()

  if (foreign.length) throw new Error(`requests left the page:\n${foreign.join('\n')}`)
  for (const [file, size] of Object.entries(sizes)) console.log(`${file}: ${(size / 1024).toFixed(0)} KB`)
  const gif = sizes[join(MEDIA, 'demo.gif')]
  if (gif !== undefined && gif > 5 * 1024 * 1024) throw new Error('demo.gif is over 5 MB')
  console.log('No request left the page.')
}
finally {
  server.kill()
}
