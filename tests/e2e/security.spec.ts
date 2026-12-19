import { expect, openSample, test } from './fixtures'

test('pages and app files are served with the security headers', async ({ page, request }) => {
  const response = await page.goto('/app/')
  const headers = response!.headers()
  expect(headers['content-security-policy']).toBe("frame-ancestors 'none'")
  expect(headers['x-content-type-options']).toBe('nosniff')
  expect(headers['referrer-policy']).toBe('no-referrer')

  const script = await page.locator('script[type="module"][src]').first().getAttribute('src')
  const asset = await request.get(script!)
  expect(asset.headers()['content-security-policy']).toContain("default-src 'none'")
})

test('the app runs under its Content-Security-Policy without violations', async ({ page }) => {
  const violations: string[] = []
  await page.exposeFunction('reportViolation', (text: string) => violations.push(text))
  await page.addInitScript(() => {
    document.addEventListener('securitypolicyviolation', (event) => {
      (window as unknown as { reportViolation: (text: string) => void })
        .reportViolation(`${event.violatedDirective} ${event.blockedURI}`)
    })
  })

  await page.goto('/app/')
  await expect(page.locator('meta[http-equiv="Content-Security-Policy"]')).toHaveCount(1)
  // Vue has mounted, so the hashed inline scripts and the app bundle ran.
  await expect.poll(() => page.evaluate(() => '__vue_app__' in (document.querySelector('#__nuxt') ?? {}))).toBe(true)
  expect(violations).toEqual([])
})

test('an injected inline script is blocked', async ({ page }) => {
  await page.goto('/app/')
  await page.addScriptTag({ content: 'window.injected = true' }).catch(() => {})
  expect(await page.evaluate(() => 'injected' in window)).toBe(false)
})

test('no cookies are set', async ({ page, context }) => {
  await page.goto('/app/')
  await page.waitForLoadState('networkidle')
  expect(await context.cookies()).toEqual([])
})

// vue-router keeps each page's scroll position for the current tab in
// sessionStorage, under one key: "<history position><path>" → { left, top }.
// That is the only other thing allowed: app page paths (no query string or
// fragment, so nothing from the file can get in) and numbers.
const SCROLL_KEY = 'vue-router:scroll'
const scrollEntry = /^-?\d+\/(?:[a-z0-9-]+\/)*$/

test('the theme choice is the only thing stored in the browser, apart from scroll positions', async ({ page, context }) => {
  await page.goto('/app/')
  await page.locator('footer').getByRole('group', { name: 'Theme' }).getByRole('button', { name: 'Dark' }).click()
  await openSample(page)
  await page.getByRole('button', { name: /Find personal data/ }).click()
  await expect(page).toHaveURL(/\/review\/$/)
  await page.keyboard.press('r')
  const stored = await page.evaluate(() => ({ local: { ...localStorage }, session: { ...sessionStorage } }))
  expect(stored.local).toEqual({ 'painfold-theme': 'dark' })
  expect(Object.keys(stored.session).filter(key => key !== SCROLL_KEY)).toEqual([])
  const positions = JSON.parse(stored.session[SCROLL_KEY] ?? '{}') as Record<string, unknown>
  for (const [key, value] of Object.entries(positions)) {
    expect(key).toMatch(scrollEntry)
    expect(value).toEqual({ left: expect.any(Number), top: expect.any(Number) })
    expect(Object.keys(value as object).sort()).toEqual(['left', 'top'])
  }
  expect(await context.cookies()).toEqual([])
})

test('the scroll-position check fails on anything but page paths and numbers', () => {
  for (const key of ['1/', '2/review/', '3/de/accuracy/', '-1/']) expect(key).toMatch(scrollEntry)
  for (const key of ['1/review/?q=anna', '1/review/#row-3', '1/review', '1https://example.com/', '1/[NAME_1]/', '1/Anna/']) expect(key).not.toMatch(scrollEntry)
})

for (const path of ['/', '/roadmap/', '/404.html']) {
  test(`the CSP meta tag on ${path} comes before everything but the charset`, async ({ request }) => {
    const html = await (await request.get(path)).text()
    const head = html.slice(html.indexOf('<head>') + '<head>'.length, html.indexOf('</head>'))
    const tags = [...head.matchAll(/<(meta|script|link|style|title|base|noscript)\b[^>]*>/gi)].map(([tag]) => tag)
    expect(tags[0]).toMatch(/^<meta charset=/i)
    expect(tags[1]).toMatch(/^<meta http-equiv="Content-Security-Policy"/)
  })
}

// A host may add headers that make browsers send reports elsewhere: Cloudflare's
// Network Error Logging (NEL, Report-To) sends network errors to Cloudflare, outside
// the CSP and the "What leaves your browser" panel. It is switched off for the zone;
// workers.dev previews cannot switch it off, and only the team opens them.
test('no response asks the browser to send reports anywhere', async ({ request, baseURL }) => {
  test.skip(new URL(baseURL!).hostname.endsWith('.workers.dev'), 'workers.dev previews always send NEL; painfold.com does not')
  const { MODEL_PATH } = await import('../../deploy/model')
  for (const path of ['/', '/de/accuracy/', '/no-such-page', `${MODEL_PATH}config.json`]) {
    const headers = (await request.get(path)).headers()
    expect(Object.keys(headers).filter(name => ['nel', 'report-to', 'reporting-endpoints'].includes(name)), path).toEqual([])
  }
})

test('pages are cross-origin isolated, so the name model can use threads', async ({ page }) => {
  await page.goto('/app/')
  expect(await page.evaluate(() => crossOriginIsolated)).toBe(true)
})

test('the name model is served from this site, exactly the pinned file, cached for good', async ({ request }) => {
  const { MODEL_PATH, NAME_MODEL } = await import('../../deploy/model')
  const response = await request.get(`${MODEL_PATH}onnx/model_int8.onnx`)
  expect(response.status()).toBe(200)
  expect(response.headers()['cache-control']).toBe('public, max-age=31536000, immutable')
  const { createHash } = await import('node:crypto')
  expect(createHash('sha256').update(await response.body()).digest('hex')).toBe(NAME_MODEL.files['onnx/model_int8.onnx']!.sha256)
})

test('the ONNX Runtime WebAssembly files are served from this site with a policy that allows WebAssembly', async ({ request }) => {
  const { ORT_PREFIX } = await import('../../deploy/model')
  const { ortVersion } = await import('../../deploy/ort-version')
  const response = await request.get(`${ORT_PREFIX}${ortVersion()}/ort-wasm-simd-threaded.wasm`)
  expect(response.status()).toBe(200)
  expect(response.headers()['content-type']).toBe('application/wasm')
  expect(response.headers()['content-security-policy']).toContain("'wasm-unsafe-eval'")
  const page = await request.get('/')
  expect(await page.text()).not.toContain('wasm-unsafe-eval')
})
