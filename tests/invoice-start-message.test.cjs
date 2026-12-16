// From repo root: node --test tests/invoice-start-message.test.cjs
const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const vm = require('node:vm')
const ts = require('typescript')
const jsx = require('react/jsx-runtime')
const { renderToStaticMarkup } = require('react-dom/server')
function compile(file) {
  const r = ts.transpileModule(fs.readFileSync(file, 'utf8'), {
    fileName: file, reportDiagnostics: true,
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
  })
  assert.equal(r.diagnostics.length, 0)
  return r.outputText
}
const security = {}
vm.runInNewContext(compile('features/dashboard/lib/security.ts'), { exports: security })
const js = compile('features/storefront/components/PayInvoice.tsx')
const guidance = 'We couldn’t confirm the payment request. Contact your advisor before paying again.'

// No real action module, provider, script loader, event click or timers.
async function screen(start, configured = true) {
  let effect, cursor, calls = 0, mounts = 0
  const states = [], exports = {}, target = {}
  const modules = {
    'react/jsx-runtime': jsx,
    react: {
      useState(initial) {
        const i = cursor++
        if (!(i in states)) states[i] = initial
        return [states[i], value => { states[i] = value }]
      },
      useRef: () => ({ current: target }), useEffect: fn => { effect = fn },
    },
    '../actions': { startInvoicePayment: async () => { calls++; return start() } },
    '@/components/ui/button': { Button: ({ children }) => jsx.jsx('button', { children }) },
    '@/features/dashboard/lib/security': security,
  }
  const window = {
    matchMedia: () => ({ matches: false }),
    Stripe: () => ({ elements: () => ({ create: () => ({ mount: () => { mounts++ } }) }) }),
  }
  vm.runInNewContext(js, { window, exports, require(name) { assert.ok(Object.hasOwn(modules, name)); return modules[name] } })
  function render() {
    cursor = 0
    return exports.PayInvoice({ token: 'fixture', publishableKey: configured ? 'inert' : '', amount: 'fixture' })
  }
  render()
  const cleanup = effect()
  await new Promise(resolve => setImmediate(resolve))
  const html = renderToStaticMarkup(render())
  cleanup()
  assert.equal(calls, configured ? 1 : 0)
  return { html, mounts }
}

const generic = security.publicGraphQLErrorMessage(new Error('offline'))
for (const [name, start] of [
  ['generic request failure', () => ({ ok: false, error: generic })],
  ['action rejected', () => { throw new Error('interrupted') }],
  ['empty failure message', () => ({ ok: false, error: '' })],
  ['action fallback', () => ({ ok: false, error: 'Request failed' })],
]) test(name + ' advises checking before another payment', async () => {
  const { html, mounts } = await screen(start)
  assert.match(html, /role="alert"/)
  assert.ok(html.includes(guidance), html)
  assert.doesNotMatch(html, /try again|interrupted|<button/i)
  assert.equal(mounts, 0)
})
for (const error of ['Invoice not payable', 'Payment review required. Do not pay again. Contact your advisor.']) {
  test('preserves explicit refusal: ' + error, async () => {
    const { html, mounts } = await screen(() => ({ ok: false, error }))
    assert.ok(html.includes(error))
    assert.equal(mounts, 0)
  })
}
test('configured form success mounts once; does not submit', async () => {
  const { html, mounts } = await screen(() => ({ ok: true, data: { clientSecret: 'inert' } }))
  assert.equal(mounts, 1)
  assert.match(html, /<button>Pay fixture/)
  assert.doesNotMatch(html, /role="alert"/)
})
test('unconfigured form retains its diagnostic without starting', async () => {
  const { html } = await screen(() => assert.fail(), false)
  assert.match(html, /Payments are not configured/)
})
