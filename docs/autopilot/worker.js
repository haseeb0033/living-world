/* Runs the pinned public engines in a local WebAssembly worker. Nothing sent to a model or server. */
const cdn='https://cdn.jsdelivr.net/pyodide/v0.28.3/full/';
const upstream='https://raw.githubusercontent.com/MuhammadAbdulrehman-bit/Mohalla/9ca52f7d7e0ac2ec260b9a33d449d6a14fa53757/';
const adapter='https://raw.githubusercontent.com/haseeb0033/living-world/ea83749f27d13b2b9b99639f62ea937a859883cd/mohalla/';
const files=[
'world/__init__.py','world/actions.py','world/autopilot.py','world/board.py','world/checkpoint.py','world/config/__init__.py','world/config/economy.py','world/config/illnesses.json','world/daily.py','world/eventlog.py','world/events.py','world/extended.py','world/ledger.py','world/market.py','world/metrics.py','world/observation.py','world/properties.py','world/rent.py','world/scenario.py','world/snapshot.py','world/state.py','world/stubs.py','world/tick.py','world/town.py','world/world.py',
'contracts/__init__.py','contracts/schemas.py','agents/__init__.py','agents/adapter.py','agents/logging.py','agents/memory.py','agents/personas.py','agents/stub_llm.py'];
let py,ready;
async function prepare(){
  importScripts(cdn+'pyodide.js'); py=await loadPyodide({indexURL:cdn});
  await py.loadPackage(['sqlite3','pydantic','ssl']);
  async function get(base,path){
    const r=await fetch(base+path);if(!r.ok)throw Error('Source load failed '+path+': '+r.status);
    const parts=path.split('/');parts.pop();if(parts.length)py.FS.mkdirTree('/simulation/'+parts.join('/'));
    py.FS.writeFile('/simulation/'+path,new Uint8Array(await r.arrayBuffer()));
  }
  py.FS.mkdirTree('/simulation');
  await Promise.all([...files.map(x=>get(upstream,x)),...['lab.py','bridge.py','brain.py','policy.py'].map(x=>get(adapter,x))]);
  py.runPython("import sys; sys.path.insert(0,'/simulation'); from lab import simulate; import json");
}
self.onmessage=async ({data})=>{
 try{
  ready ||= prepare(); await ready;
  if(data.type==='init'){postMessage({type:'ready'});return}
  const seed=Number(data.seed),days=Number(data.days),profile=data.profile;
  if(!Number.isInteger(seed)||seed<1||seed>9999||!Number.isInteger(days)||days<1||days>21||!['control','full','calm','market','cooperate','mayor','vote','advanced'].includes(profile))throw Error('Invalid experiment selection');
  py.globals.set('selection',JSON.stringify({seed,days,profile}));
  const result=JSON.parse(py.runPython(`cfg=json.loads(selection)
json.dumps(simulate(cfg['seed'],cfg['profile'],{'provider':'autopilot'},cfg['days'],'/simulation'))`));
  postMessage({type:'result',seed,days,profile,result});
 }catch(e){postMessage({type:'error',message:String(e).slice(0,1000)})}
};