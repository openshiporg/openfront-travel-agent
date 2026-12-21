const test = require('node:test')
const assert = require('node:assert/strict')
const ts = require('typescript')
const jsx = (type,props) => ({type,props})
const nodes = n => Array.isArray(n) ? n.flatMap(nodes) : n?.props ? [n,...nodes(n.props.children)] : []
async function visit(slug, slugs) {
  const publicDestinations = slugs.map(slug=>({slug,name:'Same name'}))
  const ports = {
    'react/jsx-runtime':{jsx,jsxs:jsx,Fragment:'fragment'},react:{cache:fn=>fn},'next/link':{default:'link'},
    'next/navigation':{},'lucide-react':{},'../components/InquiryForm':{},'../components/DestinationCard':{},
    '../lib/format':{placeLine:()=>''},'../lib/graphql':{publicRequest:async()=>({publicDestination:{slug,name:'Same name'},publicDestinations,publicJourneys:[]})},
  }
  function load(name) {
    const fileName = 'features/storefront/screens/'+name+'.tsx'
    const result = ts.transpileModule(require('node:fs').readFileSync(fileName,'utf8'), {fileName,reportDiagnostics:true,compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}})
    assert.deepEqual(result.diagnostics,[])
    const out = {}
    Function('exports','require',result.outputText)(out,name=>{assert.ok(Object.hasOwn(ports,name),name);return ports[name]})
    return out[name]
  }
  const list = nodes(await load('DestinationList')())
  const page = nodes(await load('DestinationDetail')({params:Promise.resolve({slug})}))
  const back = page.find(n=>n.type==='link' && n.props.children.includes('All destinations'))
  return {href:back.props.href,list}
}
for (const slug of ['a','b','city-3','port-1','001','north','south']) {
  test('All destinations returns to '+slug+' after list reorder',async()=>{
    const {href,list} = await visit(slug,['other',slug,'third'])
    assert.equal(href,'/destinations#destination-'+slug)
    const matches = list.filter(n=>n.props.id===href.split('#')[1])
    assert.equal(matches.length,1)
    assert.equal(matches[0].props.children.props.d.slug,slug)
  })
}
for (const slugs of [[],['different']]) test('absent destination returns to directory of length '+slugs.length,async()=>{
  assert.equal((await visit('gone',slugs)).href,'/destinations')
})
