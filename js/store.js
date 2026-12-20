export const VERSION=2;
export const records=new Map();
export const uid=()=>crypto.randomUUID();
export const fold=v=>String(v??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
export const all=(type,cid)=>[...records.values()].filter(r=>r.type===type&&(cid===undefined||r.cid===cid));
export const get=id=>records.get(id);
export const now=()=>new Date().toISOString();
export const make=(type,values={})=>({id:uid(),type,created:now(),updated:now(),...values});
let db,channel,inflight=Promise.resolve(),version=0;
const staged=new Map(),urls=new Map();
export const status={state:'loading',error:''};
const signal=()=>globalThis.dispatchEvent?.(new Event('nexo:save'));
const request=r=>new Promise((resolve,reject)=>{r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)});
const finished=t=>new Promise((resolve,reject)=>{t.oncomplete=resolve;t.onerror=t.onabort=()=>reject(t.error||Error('Falha ao gravar os dados.'))});
export async function init(databaseName='nexo-workspace'){
 channel?.close();db?.close();const r=indexedDB.open(databaseName,1);
 r.onupgradeneeded=()=>{const d=r.result,s=d.createObjectStore('records',{keyPath:'id'});s.createIndex('byType','type');s.createIndex('byCampaign','cid');d.createObjectStore('blobs')};
 db=await request(r);db.onversionchange=()=>db.close();records.clear();
 for(const row of await request(db.transaction('records').objectStore('records').getAll()))records.set(row.id,row);
 if(typeof BroadcastChannel!=='undefined'){channel=new BroadcastChannel(databaseName+'-data-v1');channel.onmessage=async({data:ids})=>{await inflight;const s=db.transaction('records').objectStore('records'),rows=await Promise.all(ids.map(id=>request(s.get(id))));ids.forEach((id,i)=>rows[i]?records.set(id,rows[i]):records.delete(id));globalThis.dispatchEvent(new Event('nexo:external'))}}
 status.state='saved';signal()
}
export function change({put=[],del=[],blobs=[],dropBlobs=[],keepTime=false}={}){
 const batch=put.map(r=>structuredClone({...r,updated:keepTime&&r.updated?r.updated:now()})),touched=[...new Set([...del,...batch.map(r=>r.id)])];
 del.forEach(id=>records.delete(id));batch.forEach(r=>records.set(r.id,r));blobs.forEach(([id,b])=>staged.set(id,b));
 const seq=++version;status.state='saving';signal();if(!db){status.state='saved';return Promise.resolve()}
 async function commit(){try{const tx=db.transaction(['records','blobs'],'readwrite'),done=finished(tx),s=tx.objectStore('records'),b=tx.objectStore('blobs');
 del.forEach(id=>s.delete(id));batch.forEach(row=>s.put(row));dropBlobs.forEach(id=>b.delete(id));blobs.forEach(([id,blob])=>b.put(blob,id));await done;
 for(const [id,value] of blobs)if(staged.get(id)===value)staged.delete(id);
 if(seq===version){status.state='saved';status.error=''}channel?.postMessage(touched);signal()
 }catch(e){const s=db.transaction('records').objectStore('records'),old=await Promise.all(touched.map(k=>request(s.get(k)))),written=new Map(batch.map(r=>[r.id,r]));touched.forEach((id,i)=>{if(records.get(id)===written.get(id))old[i]?records.set(id,old[i]):records.delete(id)});for(const [id,value] of blobs)if(staged.get(id)===value)staged.delete(id);status.state='error';status.error=e.message;signal();throw e}}
 const out=commit();inflight=Promise.allSettled([inflight,out]).then(()=>{});return out
}
export const put=(...rows)=>change({put:rows});
export const flush=()=>inflight;
export async function blobFor(id){if(staged.has(id))return staged.get(id);const blob=db&&await request(db.transaction('blobs').objectStore('blobs').get(id));if(blob)return blob;const builtin=get(id)?.builtin;if(builtin){const res=await fetch(builtin);if(res.ok)return res.blob()}throw Error('Arquivo ausente no armazenamento local.')}
export async function urlFor(id){if(!urls.has(id))urls.set(id,get(id)?.builtin||URL.createObjectURL(await blobFor(id)));return urls.get(id)}
export function clearUrls(){for(const v of urls.values())if(v.startsWith('blob:'))URL.revokeObjectURL(v);urls.clear()}
export const attachment=(f,cid)=>make('attachment',{cid,name:f.name||'Imagem',mime:f.type,size:f.size});
export async function storeImage(f,cid){if(!f||!/^image\/(png|jpe?g|gif|webp|avif)$/i.test(f.type))throw Error('Escolha uma imagem PNG, JPG, WebP, AVIF ou GIF.');const a=attachment(f,cid);await change({put:[a],blobs:[[a.id,f]]});return a.id}
export function refIds(md=''){return [...String(md||'').matchAll(/\[\[(?:[^\]\n|]+\|)?@([\w-]+)\]\]|!\{(?:map|adversary|encounter):([\w-]+)\}|attachment:([\w-]+)/g)].map(m=>m[1]||m[2]||m[3])}
export function resolveText(md,cid){return String(md||'').replace(/\[\[([^\]\n|]+)\]\]/g,(m,title)=>{const n=all('note',cid).find(r=>fold(r.name)===fold(title.trim()));return n?'[['+title.trim()+'|@'+n.id+']]':m})}
export function saveDoc(doc,md,extra={}){const body=resolveText(md,doc.cid),targets=new Set(refIds(body).filter(k=>get(k)?.type==='note'&&get(k)?.cid===doc.cid)),old=all('link',doc.cid).filter(r=>r.from===doc.id),added=[...targets].filter(k=>!old.some(r=>r.to===k)).map(to=>make('link',{cid:doc.cid,from:doc.id,to}));return change({put:[{...doc,...extra,body},...added],del:old.filter(r=>!targets.has(r.to)).map(r=>r.id)})}
export function cloneValue(v,ids){if(typeof v==='string')return ids.get(v)||v.replace(/(\|@|attachment:|!\{(?:map|adversary|encounter):)([\w-]+)/g,(m,p,k)=>p+(ids.get(k)||k));if(Array.isArray(v))return v.map(x=>cloneValue(x,ids));if(v&&typeof v==='object')return Object.fromEntries(Object.entries(v).map(([k,x])=>[k,cloneValue(x,ids)]));return v}
export const scoped=cid=>[...records.values()].filter(r=>r.type!=='meta'&&(r.cid===cid||r.id===cid));
export function copyRecords(items,preserve=new Set()){const selected=items.filter(r=>!preserve.has(r.id)),ids=new Map(selected.map(r=>[r.id,uid()]));return {ids,items:selected.map(r=>cloneValue(r,ids))}}
export async function duplicateCampaign(cid){const selected=scoped(cid).filter(r=>r.type!=='workspace'),{items,ids}=copyRecords(selected),c=items.find(r=>r.type==='campaign');c.name+=' (cópia)';c.demo=false;for(const r of items)if(r.type==='graphpos')r.id='pos-'+r.noteId;const blobs=[];for(const a of selected.filter(r=>r.type==='attachment'&&!r.builtin))blobs.push([ids.get(a.id),await blobFor(a.id)]);await change({put:items,blobs});return c}
export function relatedIds(id){const root=get(id),ids=new Set(root?[id]:[]);if(!root)return ids;if(root.type==='campaign')scoped(id).forEach(r=>ids.add(r.id));
 for(let last=-1;last!==ids.size;){last=ids.size;for(const r of records.values()){const deps=[r.parent,r.mapId,r.encounterId,r.combatId,r.from,r.to,r.adversaryId,r.type==='graphpos'?r.noteId:null];if(deps.some(k=>k&&ids.has(k)))ids.add(r.id)}}return ids}
export function deleteRecords(id){const ids=relatedIds(id),updates=[],dropBlobs=[];for(const r of records.values()){if(ids.has(r.id)){if(r.type==='attachment')dropBlobs.push(r.id);continue}const obj={...r};let changed=false;if(r.type==='meta'&&ids.has(r.cid)){obj.cid=null;changed=true}for(const k of ['noteId','submap','layer','sourceId','cover','art','image'])if(ids.has(obj[k])){obj[k]=null;changed=true}
 if(r.type==='note'||r.type==='session'){const body=String(r.body||'').replace(/\[\[([^\]\n|]*)\|@([\w-]+)\]\]/g,(m,n,k)=>ids.has(k)?get(k)?.name||n:m).replace(/!\{(?:map|adversary|encounter):([\w-]+)\}/g,(m,k)=>ids.has(k)?'['+(get(k)?.name||'Registro')+' removido]':m);if(body!==r.body){obj.body=body;changed=true}}if(changed)updates.push(obj)}return change({put:updates,del:[...ids],dropBlobs})}
export const TYPES=['Brutamontes','Horda','Líder','Lacaio','Atirador','Oportunista','Manipulador','Solo','Comum','Assistente'];
export const emptyAdv=()=>({name:'',tier:'',role:'',description:'',tactics:'',category:'',tags:'',difficulty:'',major:'',severe:'',hp:'',stress:'',attackMod:'',attackName:'',range:'',damage:'',damageType:'',image:null,experiences:[],features:[],original:''});
export function advData(r){const children=type=>all(type).filter(c=>c.adversaryId===r.id).sort((a,b)=>a.order-b.order);return {...r,experiences:children('experience'),features:children('feature')}}
export function advBatch(data,id){const {experiences=[],features=[],...d}=structuredClone(data);const adv={...make('adversary'),...d,type:'adversary',id:id||d.id||uid()};delete adv.cid;
 const exp=experiences.map((x,i)=>make('experience',{id:x.id||uid(),name:x.name,modifier:x.modifier,adversaryId:adv.id,order:i}));
 const feat=features.map((x,i)=>make('feature',{id:x.id||uid(),name:x.name,kind:x.kind,text:x.text,adversaryId:adv.id,order:i}));const children=[...exp,...feat],ids=new Set(children.map(r=>r.id));return {adv,put:[adv,...children],del:[...all('feature'),...all('experience')].filter(r=>r.adversaryId===adv.id&&!ids.has(r.id)).map(r=>r.id)}}
export function makeInstances(encounter,combat,adversary,count,existing=[]){const sheet=advData(adversary);let seq=Math.max(0,...existing.filter(r=>r.sourceId===adversary.id).map(r=>r.sequence||0));return Array.from({length:count},()=>make('instance',{cid:encounter.cid,combatId:combat.id,sourceId:adversary.id,sheet:structuredClone(sheet),sequence:++seq,hpMarks:[],stressMarks:[],collapsed:false}))}
export const combatFor=id=>all('combat').find(r=>r.encounterId===id);
export async function startEncounter(id){const e=get(id);let c=combatFor(id);if(!c){c=make('combat',{cid:e.cid,encounterId:id,status:'active'});const list=all('member',e.cid).filter(r=>r.encounterId===id&&get(r.adversaryId)).flatMap(r=>makeInstances(e,c,get(r.adversaryId),r.count));await put(c,...list)}else if(c.status==='finished')await put({...c,status:'active'});return c.id}
export const stateName=id=>({active:'Em andamento',finished:'Encerrado'}[combatFor(id)?.status]||'Preparado');
export function toggleMark(r,key,i){const marks=new Set(r[key]||[]);marks.has(i)?marks.delete(i):marks.add(i);return {...r,[key]:[...marks].sort((a,b)=>a-b)}}
export const newCampaign=(name,description='')=>make('campaign',{name,description,cover:null,demo:false});

