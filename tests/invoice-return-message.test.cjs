// Offline, from repo root: node --test tests/invoice-return-message.test.cjs
const assert = require('node:assert/strict')
const fs = require('node:fs')
const vm = require('node:vm')
const ts = require('typescript')
const jsx = require('react/jsx-runtime')
const { renderToStaticMarkup } = require('react-dom/server')
const warning = 'We couldn’t confirm your payment. Contact your advisor before paying again.'
const cache = new Map()
function load(file, imports = {}, globals = {}) {
  if (!cache.has(file)) {
    const result = ts.transpileModule(fs.readFileSync('features/' + file, 'utf8'), {
      fileName: file, reportDiagnostics: true,
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
    })
    assert.equal(result.diagnostics.length, 0)
    cache.set(file, result.outputText)
  }
  const exports = {}
  vm.runInNewContext(cache.get(file), { exports, ...globals, require(name) {
    assert.ok(Object.hasOwn(imports, name), name)
    return imports[name]
  } })
  return exports
}
const security = load('dashboard/lib/security.ts')
async function screen(scenario) {
  let state = null, effect, calls = 0, refreshes = 0, timers = 0
  const api = load('storefront/lib/graphql.ts', {
    '@/features/dashboard/lib/getBaseUrl': { getServerGraphQLTarget: async () => ({ endpoint: 'inert' }) },
    '@/features/dashboard/lib/security': security,
    'graphql-request': { GraphQLClient: class {
      async request() {
        if (scenario === 'transport') throw Error('offline')
        if (scenario === 'refusal' || scenario === 'filtered') {
          const message = scenario === 'refusal' ? 'Payment not found' : 'internal detail'
          throw { response: { errors: [{ message, extensions: { code: 'INTERNAL_SERVER_ERROR' } }] } }
        }
        return { confirmInvoicePayment: { status: scenario, message: 'Refund issued.' } }
      }
    } },
  })
  const actions = load('storefront/actions.ts', { 'node:crypto': {}, './lib/graphql': api })
  const { ConfirmPayment } = load('storefront/components/ConfirmPayment.tsx', {
    'react/jsx-runtime': jsx,
    react: { useState: () => [state, value => { state = value }], useEffect: fn => { effect = fn } },
    'next/navigation': { useRouter: () => ({ refresh() { refreshes++ } }) },
    '@/features/dashboard/lib/security': security,
    '../actions': { async confirmInvoicePaymentAction(...args) {
      calls++
      if (scenario === 'rejected') throw Error('action interrupted')
      if (scenario === 'generic') return { ok: false, error: security.PUBLIC_REQUEST_ERROR }
      if (scenario === 'fallback') return { ok: false, error: 'Request failed' }
      return actions.confirmInvoicePaymentAction(...args)
    } },
  }, { setTimeout() { timers++ } })
  const render = () => renderToStaticMarkup(ConfirmPayment({ token: 'fixture', paymentIntentId: 'inert' }))
  assert.match(render(), /Confirming your payment/)
  effect()
  await new Promise(resolve => setImmediate(resolve))
  assert.equal(calls, 1)
  assert.equal(timers, 0)
  assert.equal(refreshes, Number(scenario === 'succeeded'))
  const markup = render()
  assert.ok(markup.includes(scenario === 'succeeded' ? 'role="status"' : 'role="alert"'))
  return markup.replace(/<[^>]*>/g, '')
}
const test = require('node:test')
for (const [scenario, expected] of Object.entries({
  transport: warning, filtered: warning, generic: warning, fallback: warning, rejected: warning,
  refusal: 'Payment not found', succeeded: 'Payment received.', refunded: 'Refund issued.',
})) test('invoice return: ' + scenario, async () => assert.equal(await screen(scenario), expected))

// Drive actual effect generations with deferred promises and inert timer handles.
function lifecycle() {
  const calls = [], writes = [], timers = []
  let effect, refreshes = 0
  const router = { refresh() { refreshes++ } }
  const { ConfirmPayment } = load('storefront/components/ConfirmPayment.tsx', {
    'react/jsx-runtime': jsx,
    react: { useState: () => [writes.at(-1), value => writes.push(value)], useEffect: fn => { effect = fn } },
    'next/navigation': { useRouter: () => router },
    '@/features/dashboard/lib/security': security,
    '../actions': { confirmInvoicePaymentAction: (_, id) => new Promise((resolve, reject) => calls.push({ id, resolve, reject })) },
  }, {
    setTimeout(fn, ms) { timers.push({ fn, ms, cancelled: false }); return timers.length - 1 },
    clearTimeout(i) { timers[i].cancelled = true },
  })
  return {
    calls, writes, timers, get refreshes() { return refreshes },
    begin(id) {
      ConfirmPayment({ token: 'fixture', paymentIntentId: id })
      return effect() || (() => {})
    },
  }
}
const tick = () => new Promise(resolve => setImmediate(resolve))
const success = { ok: true, data: { status: 'succeeded' } }
const pending = { ok: true, data: { status: 'processing' } }
for (const outcome of ['reject', 'success', 'pending']) test('ignore after unmount: ' + outcome, async () => {
  const h = lifecycle()
  const cleanup = h.begin('old')
  cleanup()
  const count = h.writes.length
  if (outcome === 'reject') h.calls[0].reject(Error('interrupted'))
  else h.calls[0].resolve(outcome === 'success' ? success : pending)
  await tick()
  assert.deepEqual([h.calls.length, h.writes.length, h.refreshes, h.timers.length], [1, count, 0, 0])
})
for (const late of ['reject', 'success']) test('stale ' + late + ' cannot replace current outcome', async () => {
  const h = lifecycle()
  h.begin('old')()
  h.begin('new')
  h.calls[1].resolve({ ok: false, error: 'Invoice not payable' })
  await tick()
  const count = h.writes.length
  if (late === 'reject') h.calls[0].reject(Error('interrupted'))
  else h.calls[0].resolve(success)
  await tick()
  assert.equal(h.writes.at(-1).error, 'Invoice not payable')
  assert.deepEqual(h.calls.map(c => c.id), ['old', 'new'])
  assert.deepEqual([h.writes.length, h.refreshes, h.timers.length], [count, 0, 0])
})
test('clear prior outcome on generation change; cancel queued poll on cleanup', async () => {
  const h = lifecycle()
  const first = h.begin('first')
  h.calls[0].resolve(success)
  await tick()
  assert.equal(h.refreshes, 1)
  first()
  const cleanup = h.begin('second')
  assert.equal(h.writes.at(-1), null)
  h.calls[1].resolve(pending)
  await tick()
  cleanup()
  assert.equal(h.timers[0].ms, 1500)
  assert.equal(h.timers[0].cancelled, true)
  h.timers[0].fn()
  assert.equal(h.calls.length, 2)
})
test('existing pending limit and interval are unchanged', async () => {
  const h = lifecycle()
  h.begin('current')
  for (let i = 0; i < 8; i++) {
    if (i) h.timers[i - 1].fn()
    h.calls[i].resolve(pending)
    await tick()
  }
  assert.equal(h.writes.at(-1).status, 'processing')
  assert.equal(h.calls.length, 8)
  assert.deepEqual(h.timers.map(t => t.ms), Array(7).fill(1500))
})
test('rejection in existing poll stops without scheduling another', async () => {
  const h = lifecycle()
  h.begin('current')
  h.calls[0].resolve(pending)
  await tick()
  h.timers[0].fn()
  h.calls[1].reject(Error('interrupted'))
  await tick()
  assert.equal(h.writes.at(-1).error, security.PUBLIC_REQUEST_ERROR)
  assert.deepEqual([h.calls.length, h.timers.length, h.refreshes], [2, 1, 0])
})
