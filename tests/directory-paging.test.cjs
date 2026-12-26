// node --test tests/directory-paging.test.cjs
// Execute the two directory pages against the repository schema and synthetic rows.
const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const ts = require('typescript')
const { buildSchema, graphql } = require('graphql')
const schema = buildSchema(fs.readFileSync('schema.graphql', 'utf8'))
const platform = 'features/platform/'

function load(fileName, imports = {}) {
  const out = ts.transpileModule(fs.readFileSync(platform + fileName, 'utf8'), {
    fileName, reportDiagnostics: true,
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
  })
  assert.deepEqual(out.diagnostics, [])
  const mod = {}
  Function('exports', 'require', out.outputText)(mod, name => {
    if (name === 'react/jsx-runtime') return require(name)
    assert.ok(Object.hasOwn(imports, name), name)
    return imports[name]
  })
  return mod
}

function nodes(node, type) {
  if (Array.isArray(node)) return node.flatMap(child => nodes(child, type))
  if (!node?.props) return []
  if (typeof node.type === 'function') return nodes(node.type(node.props), type)
  return node.type === type ? [node] : nodes(node.props.children, type)
}

for (const noun of ['Client', 'Supplier']) {
  const list = noun.toLowerCase() + 's'
  const href = n => '/dashboard/platform/' + list + '?page=' + n
  async function render(count, page, editable = false) {
    let args
    const rows = Array.from({ length: count }, (_, i) => ({
      id: String(i).padStart(4, '0'), name: 'Same name', kind: 'hotel',
      contacts: [], components: [], travelers: [], trips: [], defaultCommissionBps: 0,
    }))
    const imports = {
      '../../components/PlatformPage': { PlatformPage: 'main', Panel: 'section', RowList: 'ul', Row: 'li', Empty: 'p' },
      '../../components/EntryDialog': { EntryDialog: 'entry-dialog' },
      get '../../components/DirectoryPager'() { return load('components/DirectoryPager.tsx') },
      '../../lib/data': { money: String, label: String, query: async (source, variableValues) => {
        const result = await graphql({ schema, source, variableValues, rootValue: {
          [list]: input => { args = input; return rows.slice(input.skip, input.skip + input.take) },
          [list + 'Count']: () => count,
          authenticatedItem: { __typename: 'User', role: { ['canManage' + noun + 's']: editable } },
        } })
        assert.equal(result.errors, undefined, JSON.stringify(result.errors))
        return result.data
      } },
    }
    const screen = noun + 'ListPage'
    const tree = await load(list + '/screens/' + screen + '.tsx', imports)[screen]({ searchParams: Promise.resolve({ page }) })
    return {
      args, subtitle: tree.props.subtitle, ids: nodes(tree, 'li').map(row => row.key),
      links: nodes(tree, 'a').map(a => a.props.href), edits: nodes(tree, 'entry-dialog').map(e => e.props.base),
    }
  }

  test(list + ': all rows reachable across equal-name boundaries', async () => {
    const first = await render(401)
    assert.ok(first.subtitle.startsWith('401 '))
    assert.deepEqual(first.links, [href(2)])
    assert.equal(first.edits.length, 0)
    const middle = await render(401, '2')
    assert.deepEqual(middle.links, [href(1), href(3)])
    assert.deepEqual(middle.args.orderBy.map(x => ({ ...x })), [{ name: 'asc' }, { id: 'asc' }])
    const last = await render(401, '3', true)
    assert.deepEqual(last.links, [href(2)])
    assert.deepEqual(last.edits, [{ [noun.toLowerCase() + 'Id']: '0400' }])
    assert.deepEqual([...first.ids, ...middle.ids, ...last.ids], Array.from({ length: 401 }, (_, i) => String(i).padStart(4, '0')))
  })

  test(list + ': stale bookmark links directly back to the last available page', async () => {
    const stale = await render(201, '10')
    assert.deepEqual(stale.ids, [])
    assert.deepEqual(stale.links, [href(2)])
    assert.deepEqual((await render(201, '2')).ids, ['0200'])
  })

  test(list + ': no spurious next page at the limit; invalid pages start at one', async () => {
    const first = await render(200, '-1')
    assert.equal(first.ids.length, 200)
    assert.deepEqual(first.links, [])
    assert.equal((await render(1, ['2', '3'])).args.skip, 0)
    assert.deepEqual((await render(0)).ids, [])
  })
}
