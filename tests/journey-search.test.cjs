// node --test tests/journey-search.test.cjs
const test = require('node:test')
const assert = require('node:assert/strict')
const ts = require('typescript')
const fs = require('node:fs')
const jsx = (type, props) => ({type,props})
function load(file, imports) {
  const result = ts.transpileModule(fs.readFileSync('features/storefront/'+file,'utf8'), {
    fileName:file, reportDiagnostics:true,
    compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX},
  })
  assert.deepEqual(result.diagnostics,[])
  const out = {}
  Function('exports','require',result.outputText)(out,name=>{
    if (name==='react/jsx-runtime') return {jsx,jsxs:jsx,Fragment:'fragment'}
    if (name==='next/link') return {default:'link'}
    assert.ok(Object.hasOwn(imports,name),name);return imports[name]
  })
  return out
}
const format=load('lib/format.ts',{})
const cards=load('components/JourneyCard.tsx',{'../lib/format':format})
const {TripSearch}=load('components/TripSearch.tsx',{'lucide-react':{}})
const nodes=n=>Array.isArray(n)?n.flatMap(nodes):n?.props?[n,...nodes(n.type===cards.JourneyCard?cards.JourneyCard(n.props):n.props.children)]:[]
const text=n=>Array.isArray(n)?n.map(text).join(''):n?.props?text(n.props.children):typeof n==='string'?n:''
const place={slug:'north',name:'North'}
const trips=[
  {slug:'ridge',destination:place,departureDates:['2032-01-12','2032-02-29'],nextDeparture:'2032-01-12'},
  {slug:'coast',destination:{slug:'south',name:'South'},departureDates:['2032-02-18'],nextDeparture:'2032-02-18'},
  {slug:'loop',destination:null,departureDates:[],nextDeparture:null},
].map(j=>({...j,title:j.slug,days:2,pricePerTravelerCents:1200,currencyCode:'USD'}))
async function search(q,available=trips) {
  const {JourneyList}=load('screens/JourneyList.tsx',{
    '../components/JourneyCard':cards,
    '../lib/graphql':{publicRequest:async()=>({publicJourneys:available})},
  })
  const tree=await JourneyList({searchParams:Promise.resolve(q)})
  const items=nodes(tree)
  return {links:items.filter(n=>n.props.className==='card-j').map(n=>n.props.href),
    departures:items.filter(n=>n.props.className==='sum').map(text),
    reset:items.some(n=>n.props.href==='/journeys'),status:text(items.find(n=>n.props.role==='status')),copy:text(tree)}
}
test('destination disappears between the home form and results',async()=>{
  const form=TripSearch({places:[place],months:['2032-02']})
  const selected=nodes(form).find(n=>n.props.value==='north')
  assert.equal(form.props.action,'/journeys');assert.equal(form.props.method,'get')
  const r=await search({destination:selected.props.value,month:'2032-02'},trips.slice(1))
  assert.deepEqual(r.links,[]);assert.match(r.status,/destination/);assert.ok(r.reset)
})
for (const [label,query] of Object.entries({
  unknown:{destination:'removed'}, repeated:{destination:['north','south']},
  'repeated empty destination':{destination:['','']},
  'repeated month':{month:['2032-01','2032-02']},
  'invalid month text':{destination:'north',month:'later'},
  'zero month':{month:'2032-00'}, 'month 13':{month:'2032-13'},
})) test(label+' does not broaden results or display an invalid date',async()=>{
  const r=await search(query);assert.deepEqual(r.links,[]);assert.ok(r.status);assert.ok(r.reset);assert.doesNotMatch(r.copy,/Invalid Date/)
})
test('blank native selects and absent filters keep all trips',async()=>{
  for(const q of [{},{month:'',destination:''}]){const r=await search(q);assert.equal(r.links.length,3);assert.equal(r.status,'')}
})
test('matching month keeps the selected departure and traveler count',async()=>{
  const r=await search({destination:'north',month:'2032-02',travelers:'4'})
  assert.deepEqual(r.links,['/journeys/ridge?travelers=4']);assert.deepEqual(r.departures,['Departs Feb 29, 2032'])
  assert.match(r.copy,/1 trip to North departing in February 2032/)
})
test('valid empty intersection is not an invalid selection',async()=>{
  const r=await search({destination:'south',month:'2032-01'})
  assert.deepEqual(r.links,[]);assert.equal(r.status,'');assert.match(r.copy,/No set trip matches/);assert.ok(r.reset)
})
test('no published trips remains a distinct state',async()=>{
  const r=await search({},[]);assert.deepEqual(r.links,[]);assert.match(r.copy,/No set trips are on sale/)
})
