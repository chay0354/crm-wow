import test from 'node:test';
import assert from 'node:assert/strict';
import { runChief } from '../lib/chief.js';
import { workspaceRoles, ROLES } from '../lib/roles.js';
import { validatePatch, verifyStoreAction, verifyStoreFresh } from '../lib/chief-store.js';

process.env.OPENAI_API_KEY = 'test-not-real';
process.env.META_MOCK = '1';
process.env.META_AD_ACCOUNT_ID = 'act_mock';
process.env.DASHBOARD_PASSWORD = 'test-only';
process.env.STORE_ADMIN_PASSWORD = 'test-only';
const originalFetch = globalThis.fetch;
const json = value => new Response(JSON.stringify(value), {headers:{'content-type':'application/json'}});
const call = (name,args={}) => ({id:Math.random().toString(),type:'function',function:{name,arguments:JSON.stringify(args)}});
const completion = (...calls) => ({role:'assistant',content:null,tool_calls:calls});
const final = {role:'assistant',content:'הושלם'};
let scripted, inputs, writes, stock;
function mock(script) {
  scripted = [...script]; inputs=[]; writes=[]; stock=12;
  globalThis.fetch = async (url, opts={}) => {
    const path = String(url);
    const body = opts.body ? JSON.parse(opts.body) : {};
    if (path.endsWith('/chat/completions')) {
      if (body.tools) {
        inputs.push(body);
        assert.ok(scripted.length,'unexpected chief round');
        const item=scripted.shift();
        return json({choices:[{message:typeof item==='function'?item(body):item}]});
      }
      inputs.push(body);
      if (body.response_format?.json_schema?.name === 'ad_concepts') {
        return json({choices:[{message:{content:JSON.stringify({concepts:[{angle:'חדש',message:'טקסט',headline:'כותרת',description:'תיאור',cta:'SHOP_NOW',image_prompt:'Product photo'},{angle:'extra',message:'extra'}]})}}]});
      }
      const n=body.messages[0].content.match(/agent #(\d+)/)?.[1];
      return json({choices:[{message:{content:JSON.stringify({summary:'artifact-from-'+n,sections:[],table:{title:'',columns:[],rows:[]},actions:[],handoff:[],questions:[]})}}]});
    }
    if (path.endsWith('/images/generations')) return json({data:[{b64_json:'YWJj'}]});
    if (path.endsWith('/admin/login')) return json({token:'test-token'});
    if (opts.method && opts.method!=='GET') {writes.push({path,body}); throw Error('Unexpected store write');}
    if (path.endsWith('/admin/summary')) return json({revenue:0,orders:0,newOrders:0,commissionDue:0,activeCoupons:0});
    if (path.endsWith('/admin/orders')) return json({orders:[]});
    if (path.endsWith('/admin/coupons')) return json({coupons:[]});
    if (path.endsWith('/admin/products')) return json({products:[{id:1,name:'מוצר',price:20,stock,low_stock_threshold:5,unit_cost:8,active:true}]});
    throw Error('Unexpected URL '+path);
  };
}
const ask = workspace => runChief([{role:'user',content:'בדיקת מערכת'}],{workspace});

test('all 11 agents are available across both workspace rosters',()=>{
  assert.equal(new Set([...workspaceRoles('shop'),...workspaceRoles('services')].map(r=>r.id)).size,11);
  assert.equal(ROLES.length,11);
  assert.ok(!workspaceRoles('services').some(r=>r.id==='store'));
});

test('runs agents 10 and 11; workflow passes the real first output to the second',async()=>{
  mock([completion(call('run_workflow',{steps:[{role:10,task:'profit'},{role:11,task:'acquisition'}]})), final]);
  const out=await ask('services');
  assert.equal(out.artifacts.length,2);
  assert.ok(out.steps.every(s=>s.ok));
  const roleInputs=inputs.filter(b=>b.response_format?.json_schema?.name==='role_output');
  assert.match(roleInputs[1].messages[1].content,/artifact-from-10/);
  assert.equal(out.artifacts[1].role,'acquisition-analyst');
});

test('every non-creative role can be dispatched through the chief',async()=>{
  const services=workspaceRoles('services').filter(r=>r.id!=='creative');
  mock([completion(...services.slice(0,5).map(r=>call('team_role',{role:r.n,task:'run '+r.id}))),
    completion(...services.slice(5).map(r=>call('team_role',{role:r.n,task:'run '+r.id}))),final]);
  const out=await ask('services');
  assert.equal(out.artifacts.length,services.length);
  assert.ok(out.steps.every(s=>s.ok));
  assert.equal(inputs[0].tool_choice,'required');
  mock([completion(call('team_role',{role:1,task:'check stock'})),final]);
  const shop=await ask('shop');
  assert.equal(shop.artifacts[0].role,'store');
  assert.match(inputs.find(b=>b.response_format).messages[1].content,/מלאי: 12/);
});

test('independent roles run and explicit dependencies use real output',async()=>{
  mock([completion(call('team_role',{role:4,task:'lead'}),call('team_role',{role:10,task:'profit'})),
    body=>{const results=body.messages.filter(m=>m.role==='tool').map(m=>JSON.parse(m.content));const lead=results.find(r=>r.role==='lead-intake');
      return completion(call('team_role',{role:5,task:'qualify',previous_runs:[lead.run_id]}));},final]);
  const out=await ask('services');
  assert.equal(out.artifacts.length,3);
  assert.match(inputs.find(b=>b.response_format && b.messages[0].content.includes('agent #5')).messages[1].content,/artifact-from-4/);
});

test('service workspace rejects shop agents and tools even if model calls them',async()=>{
  mock([completion(call('team_role',{role:1,task:'shop'}),call('propose_store_change',{kind:'store_product',id:'1',patch:{stock:20}})),final]);
  const out=await ask('services');
  assert.equal(out.artifacts.length,0);
  assert.equal(out.pending.length,0);
  assert.ok(out.steps.every(s=>!s.ok));
  assert.ok(!inputs[0].tools.some(t=>t.function.name==='propose_store_change'));
});

test('shop stock proposal is signed, read only, and detects stale or tampered values',async()=>{
  mock([completion(call('store_overview')), completion(call('propose_store_change',{kind:'store_product',id:'1',patch:{stock:20},reason:'restock'})),final]);
  const out=await ask('shop');
  assert.equal(out.pending.length,1);assert.equal(writes.length,0);
  const {approval}=out.pending[0];
  const action=verifyStoreAction(approval);
  assert.deepEqual(action.before,{stock:12});assert.deepEqual(action.patch,{stock:20});
  await verifyStoreFresh(action);
  stock=13;await assert.rejects(()=>verifyStoreFresh(action));
  assert.throws(()=>verifyStoreAction(approval.slice(0,-1)+(approval.endsWith('0')?'1':'0')));
  assert.throws(()=>validatePatch('store_product',{stock:-1}));
  assert.throws(()=>validatePatch('store_coupon',{pin:'secret'}));
});

test('creative makes exactly one ad, makes real image API call, and proposes a paused campaign',async()=>{
  mock([completion(call('team_role',{role:2,task:'create one ad'})),
    completion(call('creative_image',{run_id:'run-1'})),
    completion(call('propose_campaign',{run_id:'run-1',name:'test draft',objective:'OUTCOME_TRAFFIC',budget:50,reason:'requested'})),final]);
  const out=await ask('shop');
  assert.equal(out.artifacts.length,1);
  assert.equal(out.artifacts[0].image,'data:image/jpeg;base64,YWJj');
  assert.equal(out.pending.length,1); assert.equal(writes.length,0);
  const action=verifyStoreAction(out.pending[0].approval);
  assert.equal(action.kind,'create_campaign');assert.equal(action.form.link,'https://wow-store-front.vercel.app');
});

test.after(()=>{globalThis.fetch=originalFetch;});
