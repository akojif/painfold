import type { Page, Route } from '@playwright/test'
import { expect, openSample, test } from './fixtures'

// More AI providers (#181): OpenAI, xAI, Mistral and the person's own Azure
// OpenAI resource, through one request shape. Playwright stands in for every
// provider; the keys are invented and nothing reaches anyone.
const AZURE = 'https://my-resource.openai.azure.com'
test.use({ allowedOrigins: ['https://api.openai.com', 'https://api.x.ai', 'https://api.mistral.ai', AZURE] })

const KEY = 'not-a-real-key'
const json = (route: Route, status: number, body: unknown) => route.fulfill({ status, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(body) })
const chat = (content: string) => ({ choices: [{ finish_reason: 'stop', message: { content } }], usage: { prompt_tokens: 10, completion_tokens: 5 } })

async function openAnalyze(page: Page) {
  await page.goto('/')
  await openSample(page)
  await page.getByRole('button', { name: /^Find personal data in/ }).click()
  await page.getByRole('link', { name: 'Continue to analyze' }).last().click()
  await expect(page).toHaveURL(/\/analyze\/$/)
}

/** Stands in for an OpenAI-compatible host: the models list, and chat completions that answer "Hello" or tag and merge like report.spec. */
async function standIn(page: Page, origin: string, options: { modelsStatus?: number, helloStatus?: number, helloBody?: unknown } = {}) {
  const requests: Array<{ url: string, headers: Record<string, string>, body: unknown }> = []
  await page.route(`${origin}/**`, (route) => {
    const request = route.request()
    const entry = { url: request.url(), headers: request.headers(), body: request.postData() ? JSON.parse(request.postData()!) : undefined }
    requests.push(entry)
    if (request.method() === 'GET' && request.url().endsWith('/models')) return json(route, options.modelsStatus ?? 200, { data: [{ id: 'model-b' }, { id: 'model-a' }, { object: 'list' }] })
    const body = entry.body as { messages: Array<{ role: string, content: string }> }
    const user = body.messages.find(message => message.role === 'user')!.content
    if (user === 'Hello') return options.helloStatus ? json(route, options.helloStatus, options.helloBody ?? {}) : json(route, 200, chat('Hello'))
    const content = JSON.parse(user) as { texts?: Array<{ id: string, text: string }>, labels?: Array<{ id: string, label: string }> }
    if (content.labels) return json(route, 200, chat(JSON.stringify({ themes: content.labels.map(label => ({ name: label.label, labels: [label.id] })) })))
    return json(route, 200, chat(JSON.stringify({ texts: content.texts!.map(({ id, text }) => ({ id, jobs: [{ label: 'Export reports', intensity: 2, quote: '' }], pains: [{ label: 'Slow exports', intensity: 3, quote: text.slice(0, 12) }], gains: [], sentiment: 'negative', type: 'complaint' })) })))
  })
  return requests
}

test('OpenAI: the key lists the models, the test sends only "Hello" with a bearer key, and the page says browser access is undocumented', async ({ page }) => {
  const requests = await standIn(page, 'https://api.openai.com')
  await openAnalyze(page)
  await page.getByText('OpenAI', { exact: true }).first().click()
  await expect(page.getByText(/but OpenAI does not document it/)).toBeVisible()
  await expect(page.getByText(/straight from this browser to api\.openai\.com/)).toBeVisible()
  await expect(page.getByRole('link', { name: /OpenAI, data controls in the API/ })).toHaveAttribute('href', 'https://developers.openai.com/api/docs/guides/your-data')
  await page.getByLabel('API key', { exact: true }).fill(KEY)
  await page.getByRole('button', { name: 'Load the models' }).click()
  const select = page.getByLabel('Model', { exact: true })
  await expect(select.locator('option')).toHaveText(['Choose a model', 'model-a', 'model-b'])
  await expect(page.getByText('Not evaluated: Painfold\'s published accuracy belongs to Claude Haiku 5.5 with prompt version 1.').first()).toBeVisible()
  expect(requests[0]).toMatchObject({ url: 'https://api.openai.com/v1/models', headers: { authorization: `Bearer ${KEY}` } })
  // No model chosen yet: the test asks for one before sending anything.
  await page.getByRole('button', { name: 'Test connection' }).click()
  await expect(page.getByText('Choose a model first.')).toBeVisible()
  expect(requests).toHaveLength(1)
  await select.selectOption('model-a')
  await page.getByRole('button', { name: 'Test connection' }).click()
  const connected = page.getByRole('region', { name: 'Connected' })
  await expect(connected).toContainText('OpenAI, model-a')
  await expect(connected).toContainText('Straight from this browser to api.openai.com')
  expect(requests[1]).toMatchObject({ url: 'https://api.openai.com/v1/chat/completions', headers: { authorization: `Bearer ${KEY}` }, body: { model: 'model-a', messages: [{ role: 'user', content: 'Hello' }] } })
  // The consent step names where the text goes and the provider's terms.
  const to = page.getByRole('region', { name: 'Check and send' })
  await expect(to).toContainText('OpenAI, model-a, straight from this browser to api.openai.com')
  await expect(to).toContainText('OpenAI says data sent to its API is not used to train its models')
  // No stored price for a listed model: the cost line says so, and never calls it free.
  await expect(to).toContainText(/About [\d,]+ tokens\. Painfold has no stored price for this model, so check OpenAI's pricing/)
  await expect(to).not.toContainText('at no cost')
})

test('OpenAI: the whole run goes through chat completions with strict JSON schema answers, and the report appears', async ({ page }) => {
  const requests = await standIn(page, 'https://api.openai.com')
  await openAnalyze(page)
  await page.getByText('OpenAI', { exact: true }).first().click()
  await page.getByLabel('API key', { exact: true }).fill(KEY)
  await page.getByRole('button', { name: 'Load the models' }).click()
  await page.getByLabel('Model', { exact: true }).selectOption('model-a')
  await page.getByRole('button', { name: 'Test connection' }).click()
  await expect(page.getByRole('region', { name: 'Connected' })).toBeVisible()
  await page.getByLabel('I have checked these texts for names, or they contain none.').check()
  await page.getByRole('button', { name: /^Send \d+ cleaned texts to OpenAI$/ }).click()
  await page.getByRole('link', { name: 'Show the report' }).click()
  await expect(page).toHaveURL(/\/report\/$/)
  await expect(page.getByRole('region', { name: 'Pains' }).getByRole('row').filter({ hasText: 'Slow exports' })).toHaveCount(1)
  const tagging = requests.filter(request => (request.body as { response_format?: { json_schema?: { name: string } } })?.response_format?.json_schema?.name === 'tagging')
  expect(tagging.length).toBeGreaterThan(0)
  expect(tagging[0]!.body).toMatchObject({ model: 'model-a', response_format: { type: 'json_schema', json_schema: { strict: true } } })
  expect((tagging[0]!.body as { messages: Array<{ role: string }> }).messages[0]!.role).toBe('system')
  expect(requests.some(request => (request.body as { response_format?: { json_schema?: { name: string } } })?.response_format?.json_schema?.name === 'merge')).toBe(true)
})

test('xAI: a wrong key (a 400 there) reads as a wrong key; a blocked request says it may be blocked for browsers', async ({ page }) => {
  await standIn(page, 'https://api.x.ai', { helloStatus: 400, helloBody: { code: 'invalid-argument', error: 'Incorrect API key provided.' } })
  await openAnalyze(page)
  await page.getByText('xAI', { exact: true }).first().click()
  await page.getByLabel('API key', { exact: true }).fill(KEY)
  await page.getByRole('button', { name: 'Load the models' }).click()
  await page.getByLabel('Model', { exact: true }).selectOption('model-b')
  await page.getByRole('button', { name: 'Test connection' }).click()
  await expect(page.getByText('xAI did not accept this key. Check it and try again.')).toBeVisible()
  await page.unroute('https://api.x.ai/**')
  await page.route('https://api.x.ai/**', route => route.abort('blockedbyclient'))
  await page.getByRole('button', { name: 'Test connection' }).click()
  await expect(page.getByText(/xAI could not be reached\. Either the request was blocked for browsers, which xAI does not document/)).toBeVisible()
})

test('Mistral: sending waits for the confirmation that the training setting is off', async ({ page }) => {
  await standIn(page, 'https://api.mistral.ai')
  await openAnalyze(page)
  await page.getByText('Mistral', { exact: true }).first().click()
  await page.getByLabel('API key', { exact: true }).fill(KEY)
  await page.getByRole('button', { name: 'Load the models' }).click()
  await page.getByLabel('Model', { exact: true }).selectOption('model-a')
  await page.getByRole('button', { name: 'Test connection' }).click()
  await expect(page.getByRole('region', { name: 'Connected' })).toContainText('Mistral, model-a')
  await expect(page.getByText(/Mistral may use API data for training unless/)).toBeVisible()
  await page.getByLabel('I have checked these texts for names, or they contain none.').check()
  await expect(page.getByText('Confirm the Mistral training setting first.')).toBeVisible()
  await page.getByLabel(/I have switched off "Anonymous improvement data"/).check()
  await expect(page.getByRole('button', { name: /^Send \d+ cleaned texts to Mistral$/ })).toBeEnabled()
})

test('Azure OpenAI: the person\'s own resource, a deployment name as the model, the key as api-key, and no other host', async ({ page }) => {
  const requests = await standIn(page, AZURE)
  await openAnalyze(page)
  await page.getByText('Azure OpenAI', { exact: true }).first().click()
  await page.getByLabel('Resource name').fill('evil.com/')
  await expect(page.getByText('A resource name has only letters, digits and dashes.')).toBeVisible()
  await page.getByLabel('Resource name').fill('My-Resource')
  await expect(page.getByText(/straight from this browser to my-resource\.openai\.azure\.com/)).toBeVisible()
  await page.getByLabel('Deployment name').fill('dep-1')
  await page.getByLabel('Model it runs').fill('some-model')
  await page.getByLabel('API key', { exact: true }).fill(KEY)
  await page.getByRole('button', { name: 'Test connection' }).click()
  await expect(page.getByRole('region', { name: 'Connected' })).toContainText('Azure OpenAI, dep-1 (some-model)')
  expect(requests[0]).toMatchObject({ url: `${AZURE}/openai/v1/chat/completions`, headers: { 'api-key': KEY }, body: { model: 'dep-1' } })
  expect(requests[0]!.headers.authorization).toBeUndefined()
})

test('the keys are kept per provider, in memory unless remembered', async ({ page }) => {
  await openAnalyze(page)
  await page.getByText('OpenAI', { exact: true }).first().click()
  await page.getByLabel('API key', { exact: true }).fill('openai-key-not-real')
  await page.getByText('Anthropic', { exact: true }).first().click()
  await expect(page.getByLabel('API key', { exact: true })).toHaveValue('')
  await page.getByText('OpenAI', { exact: true }).first().click()
  await expect(page.getByLabel('API key', { exact: true })).toHaveValue('openai-key-not-real')
  expect(await page.evaluate(() => Object.keys(localStorage).filter(name => name.includes('-key')))).toEqual([])
  await page.getByLabel('Remember on this device').check()
  expect(await page.evaluate(() => localStorage.getItem('painfold.openai-key'))).toBe('openai-key-not-real')
  await page.getByLabel('Remember on this device').uncheck()
  expect(await page.evaluate(() => localStorage.getItem('painfold.openai-key'))).toBeNull()
})
