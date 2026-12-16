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
  assert.ok(markup.includes(['succeeded', 'rejected'].includes(scenario) ? 'role="status"' : 'role="alert"'))
  return markup.replace(/<[^>]*>/g, '')
}
// Characterize the existing uncaught action rejection in a separate process;
// never install an unhandledRejection listener in the test runner itself.
if (process.argv[2] === '--observe-rejection') {
  const errors = []
  process.on('unhandledRejection', error => errors.push(error.message))
  screen('rejected').then(text => console.log(JSON.stringify({ text, errors })), () => { process.exitCode = 1 })
} else {
  const test = require('node:test')
  for (const [scenario, expected] of Object.entries({
    transport: warning, filtered: warning, generic: warning, fallback: warning,
    refusal: 'Payment not found', succeeded: 'Payment received.', refunded: 'Refund issued.',
  })) test('invoice return: ' + scenario, async () => assert.equal(await screen(scenario), expected))
  test('copy only: rejected action still leaves confirmation pending (known limitation)', () => {
    const result = require('node:child_process').spawnSync(process.execPath, ['--max-old-space-size=128', __filename, '--observe-rejection'], {
      encoding: 'utf8', timeout: 8000, env: { NODE_PATH: process.env.NODE_PATH },
    })
    assert.equal(result.status, 0, result.stderr)
    assert.deepEqual(JSON.parse(result.stdout), { text: 'Confirming your payment…', errors: ['action interrupted'] })
  })
}
