// Inquiry list: every lead stays reachable past the first 100, filters survive paging, and Edit keeps the phone number.
// Real page, tabs, layout, reader and edit form, queried through this repo's schema.graphql.
// Replaced: the GraphQL transport, Next, the page chrome, UI primitives and the operator action. No DB, network or browser.
// Run: node --test tests/inquiry-list-paging.test.cjs
const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const ts = require('typescript')
const { buildSchema, graphql } = require('graphql')

const root = path.resolve(__dirname, '..')
const COMPONENTS = 'features/platform/components/'
const jsx = (type, props) => ({ type, props })
const runtime = { jsx, jsxs: jsx, Fragment: 'fragment' }

function load(relative, ports) {
  const base = path.join(root, relative)
  const file = [base, `${base}.tsx`, `${base}.ts`].find((name) => fs.existsSync(name) && fs.statSync(name).isFile())
  assert.ok(file, `Missing ${relative}`)
  const { outputText } = ts.transpileModule(fs.readFileSync(file, 'utf8'), { fileName: file, compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true } })
  const exports = {}
  Function('exports', 'require', outputText)(exports, (id) => {
    if (id === 'react/jsx-runtime') return runtime
    const local = id.startsWith('@/') ? id.slice(2) : id.startsWith('.') ? path.relative(root, path.resolve(path.dirname(file), id)) : null
    const key = local ? local.split(path.sep).join('/') : id
    if (Object.hasOwn(ports, key)) return ports[key]
    assert.ok(local, `Unexpected import ${id}`)
    return load(local, ports)
  })
  return exports
}
/** Calls function components and returns every element in document order. */
const nodes = (node) => Array.isArray(node) ? node.flatMap(nodes)
  : !node?.props ? []
  : typeof node.type === 'function' ? nodes(node.type(node.props))
  : [node, ...nodes(node.props.header), ...nodes(node.props.children)]
const text = (node) => Array.isArray(node) ? node.map(text).join('')
  : node?.props ? text(typeof node.type === 'function' ? node.type(node.props) : node.props.children)
  : typeof node === 'string' || typeof node === 'number' ? String(node) : ''

const schema = buildSchema(fs.readFileSync(path.join(root, 'schema.graphql'), 'utf8'), { assumeValid: true })
function inquiries(rows) {
  let reads = 0
  const matching = (where) => rows.filter((row) => !where.status || row.status === where.status.equals)
  const rootValue = {
    inquiriesCount: ({ where }) => matching(where).length,
    inquiries: ({ where, orderBy, take, skip }) => {
      // A database may return tied rows in any order, so each read starts from the opposite order to the last.
      const found = matching(where)
      if (reads++ % 2) found.reverse()
      const keys = orderBy.flatMap((entry) => Object.entries(entry))
      found.sort((a, b) => {
        for (const [field, direction] of keys) if (a[field] !== b[field]) return (a[field] < b[field] ? -1 : 1) * (direction === 'desc' ? -1 : 1)
        return 0
      })
      return found.slice(skip, skip + take)
    },
  }
  const { InquiryListPage } = load('features/platform/inquiries/screens/InquiryListPage', {
    'next/link': { __esModule: true, default: 'a' },
    'features/dashboard/components/PageContainer': { PageContainer: 'main' },
    [`${COMPONENTS}ActionButton`]: { ActionButton: 'ActionButton' },
    [`${COMPONENTS}EntryDialog`]: { EntryDialog: 'EntryDialog' },
    'features/dashboard/lib/keystoneClient': { keystoneClient: async (source, variableValues) => {
      const result = await graphql({ schema, source, rootValue, variableValues })
      return result.errors ? { success: false, error: result.errors[0].message } : { success: true, data: JSON.parse(JSON.stringify(result.data)) }
    } },
  })
  return async (href = '/dashboard/platform/inquiries') => {
    const url = new URL(href, 'https://desk.invalid')
    assert.equal(url.pathname, '/dashboard/platform/inquiries')
    const tree = await InquiryListPage({ searchParams: Promise.resolve(Object.fromEntries(url.searchParams)) })
    const all = nodes(tree)
    const edits = all.filter((node) => node.type === 'EntryDialog' && node.props.trigger === 'Edit').map((node) => node.props)
    return {
      trips: all.filter((node) => node.type === 'a' && text(node).startsWith('Open trip')).map((node) => [text(node), node.props.href]),
      actions: all.filter((node) => node.type === 'ActionButton').map((node) => node.props.operator),
      edits, ids: edits.map((edit) => edit.base.inquiryId), rows: all.filter((node) => node.type === 'li').length, text: text(tree),
      link: (label) => all.find((node) => node.type === 'a' && text(node).startsWith(label))?.props.href,
      tabs: nodes(all.find((node) => node.type === 'nav' && node.props['aria-label'] === 'Filter by status')).filter((node) => node.type === 'a').map((node) => node.props.href),
    }
  }
}
const SAME_TIME = '2026-01-01T00:00:00.000Z'
const leads = (count, status = 'new', prefix = 'lead') => Array.from({ length: count }, (_, i) => {
  const number = String(i).padStart(4, '0')
  return { id: `${prefix}-${number}`, name: `Lead ${number}`, email: `lead${number}@example.test`, phone: `555-${number}`, destinations: 'Lisbon', status, tripType: 'family', partySize: 2, createdAt: SAME_TIME, trips: [] }
})

test('250 leads created at the same moment are each listed exactly once, and paging back shows the same page', async () => {
  const open = inquiries(leads(250))
  const pages = []
  for (let href = '/dashboard/platform/inquiries'; href && pages.length < 9;) {
    const page = await open(href)
    pages.push(page)
    href = page.link('Older inquiries')
  }
  assert.deepEqual(pages.map((page) => page.ids.length), [100, 100, 50])
  assert.equal(new Set(pages.flatMap((page) => page.ids)).size, 250)
  assert.deepEqual((await open(pages[2].link('Newer inquiries'))).ids, pages[1].ids)
})

test('a status filter survives paging, counts only its own leads, and tabs restart at page one', async () => {
  const open = inquiries([...leads(130, 'lost', 'lost'), ...leads(130, 'new', 'new')])
  const first = await open('/dashboard/platform/inquiries?status=lost')
  const second = await open(first.link('Older inquiries'))
  assert.equal(second.ids.length, 30)
  assert.ok([...first.ids, ...second.ids].every((id) => id.startsWith('lost-')))
  assert.equal(second.link('Older inquiries'), undefined)
  assert.match(second.text, /Page 2 of 2 · 130 inquiries/)
  assert.equal(second.tabs.length, 6)
  assert.ok(second.tabs.every((href) => !new URL(href, 'https://desk.invalid').searchParams.has('page')))
})

test('a page past the end says so and leads straight back to the last page with leads', async () => {
  const open = inquiries(leads(120))
  const past = await open('/dashboard/platform/inquiries?page=40')
  assert.equal(past.rows, 0)
  assert.match(past.text, /No inquiries on this page/)
  assert.equal((await open(past.link('Newer inquiries'))).ids.length, 20)
})

test('Edit on a later page opens that lead with its own phone number', async () => {
  const open = inquiries(leads(101))
  const page = await open((await open()).link('Older inquiries'))
  assert.deepEqual(page.ids, ['lead-0000'])
  assert.equal(page.edits[0].fields.find((field) => field.name === 'phone').initial, '555-0000')
})

test('100 leads fit on one page without a pager, and unusable page values show page one', async () => {
  const open = inquiries(leads(100))
  for (const page of ['', '0', '-1', '1.5', '01', 'x', '1000000']) {
    const view = await open(`/dashboard/platform/inquiries?page=${page}`)
    assert.equal(view.ids.length, 100, `page=${page}`)
    assert.equal(view.link('Older inquiries') ?? view.link('Newer inquiries'), undefined)
  }
  const none = await inquiries([])()
  assert.match(none.text, /No inquiries/)
  assert.doesNotMatch(none.text, /on this page/)
})

/** The real edit form with in-memory React state. */
function editForm(props) {
  const state = [], sent = []
  let index = 0, work
  const { EntryDialog } = load(`${COMPONENTS}EntryDialog`, {
    react: {
      useState: (initial) => {
        const i = index++
        if (!(i in state)) state[i] = typeof initial === 'function' ? initial() : initial
        return [state[i], (next) => { state[i] = next }]
      },
      useTransition: () => [false, (run) => { work = run() }],
    },
    'next/navigation': { useRouter: () => ({ refresh() {}, push() {} }) },
    'components/ui/button': { Button: 'button' }, 'components/ui/input': { Input: 'input' }, 'components/ui/label': { Label: 'label' },
    'components/ui/dialog': Object.fromEntries(['Dialog', 'DialogContent', 'DialogHeader', 'DialogTitle', 'DialogDescription'].map((name) => [name, 'div'])),
    'features/platform/actions/operators': { runOperator: async (operator, input) => { sent.push({ operator, input }); return { success: true, data: {} } } },
  })
  const view = () => { index = 0; return nodes(EntryDialog(props)) }
  return {
    sent,
    type: (name, value) => view().find((node) => node.props.id === `entry-editInquiry-${name}`).props.onChange({ target: { value } }),
    save: async () => { view().find((node) => node.type === 'button' && text(node) === 'Save').props.onClick(); await work },
  }
}

test('saving Edit keeps an untouched phone number, sends a new one, and clears a removed one', async () => {
  const { edits } = await inquiries(leads(1))()
  const saved = { inquiryId: 'lead-0000', name: 'Lead 0000', email: 'lead0000@example.test', phone: '555-0000', destinations: 'Lisbon' }
  for (const [typed, phone] of [[undefined, '555-0000'], [' 555-9999 ', '555-9999'], ['', null]]) {
    const form = editForm(edits[0])
    if (typed !== undefined) form.type('phone', typed)
    await form.save()
    assert.deepEqual(form.sent, [{ operator: 'editInquiry', input: { ...saved, phone } }])
  }
})

/** A lead whose trips come back in the order the page asks for, or newest first when it asks for none. */
const leadWithTrips = (...trips) => [{ ...leads(1)[0], trips: ({ orderBy }) => orderBy?.length ? trips : [...trips].reverse() }]
const trip = (id, status, title = 'Lisbon') => ({ id, status, title, tripNumber: `TR-${id}` })

test('an inquiry with several trips offers each one by name, number and status instead of picking one', async () => {
  const view = await inquiries(leadWithTrips(trip('A', 'planning'), trip('B', 'cancelled', ''), trip('C', 'booked', 'Porto')))()
  assert.deepEqual(view.trips, [
    ['Open trip Lisbon · TR-A', '/dashboard/platform/trips/A'],
    ['Open trip TR-B', '/dashboard/platform/trips/B'],
    ['Open trip Porto · TR-C', '/dashboard/platform/trips/C'],
  ])
  assert.match(view.text, /TR-Aplanning.*TR-Bcancelled.*TR-Cbooked/)
  assert.ok(!view.actions.includes('createTripFromInquiry'))
})

test('one trip keeps the plain Open trip link, and none still offers Create trip', async () => {
  const one = await inquiries(leadWithTrips(trip('A', 'planning')))()
  assert.deepEqual(one.trips, [['Open trip', '/dashboard/platform/trips/A']])
  assert.ok(!one.actions.includes('createTripFromInquiry'))
  const none = await inquiries(leads(1))()
  assert.deepEqual(none.trips, [])
  assert.ok(none.actions.includes('createTripFromInquiry'))
})
