import {validCountdown} from './countdown-model.js';
import {checkAttacks} from './damage.js';
import {isBoard,validBoardItem} from './map-model.js';
import {VERSION,records,get,all,scoped,blobFor,refIds} from './store.js';
export function campaignItems(id){const local=scoped(id).filter(r=>r.type!=='workspace'),ids=new Set();for(const r of local){for(const k of [r.adversaryId,r.sourceId,r.sheet?.image,...refIds(r.body)])if(k&&['adversary','attachment'].includes(get(k)?.type))ids.add(k)}for(const k of [...ids]){const r=get(k);if(r?.image)ids.add(r.image);for(const ch of [...all('experience'),...all('feature')])if(ch.adversaryId===k)ids.add(ch.id)}return [...new Map([...local,...[...ids].map(get).filter(Boolean)].map(r=>[r.id,r])).values()]}
const types=new Set('meta workspace campaign folder note link map marker road layer session countdown adversary experience feature player encounter member combat instance attachment graphpos'.split(' '));
export function validatePack(pack){
 if(pack?.format!=='nexo-rpg'||![1,VERSION].includes(pack.version)||!['full','campaign'].includes(pack.kind)||!Array.isArray(pack.records))throw Error('Formato ou versão de backup incompatível.');
 const map=new Map(),err=m=>{throw Error('Backup inválido. '+m)};
 for(const r of pack.records){if(!r||!types.has(r.type)||typeof r.id!=='string'||!/^[-\w]{1,180}$/.test(r.id)||map.has(r.id))err('Identificador inválido ou duplicado.');map.set(r.id,r)}
 const ref=(r,k,tt)=>{if(r[k]==null||r[k]==='')return;const dest=map.get(r[k]);if(!dest||!tt.includes(dest.type)||r.cid&&dest.cid&&r.cid!==dest.cid)err('Referência ausente ou fora da campanha em '+(r.name||r.type)+'.')};
 const fields={cid:['campaign'],parent:['folder'],noteId:['note'],submap:['map'],mapId:['map'],layer:['layer'],cover:['attachment'],image:['attachment'],art:['attachment'],adversaryId:['adversary'],encounterId:['encounter'],combatId:['combat'],sourceId:['adversary'],from:['note','session'],to:['note']};
 for(const r of pack.records){for(const [k,valid] of Object.entries(fields))ref(r,k,valid);
 if(r.type==='note'||r.type==='session')for(const id of refIds(r.body)){const linked=map.get(id);if(!linked||linked.cid&&linked.cid!==r.cid)err('Vínculo ausente em '+r.name+'.')}
 if(r.type==='countdown'&&!validCountdown(r))err('Contagem regressiva inválida.');
 if(r.type==='folder'){const visited=new Set([r.id]);let p=map.get(r.parent);while(p){if(visited.has(p.id))err('Ciclo entre pastas.');visited.add(p.id);p=map.get(p.parent)}}
 if(isBoard(r)&&r.camera&&(!Number.isFinite(r.camera.x)||!Number.isFinite(r.camera.y)||!Number.isFinite(r.camera.zoom)||r.camera.zoom<=0))err('Câmera do mapa inválida.');
 if((r.type==='marker'||r.type==='road')&&isBoard(map.get(r.mapId))){
  if(!validBoardItem(r)||r.layer&&map.get(r.layer)?.mapId!==r.mapId)err('Elemento inválido no mapa criado.');
 }else if(r.type==='road')err('Caminho sem mapa editável.');
 else if(r.type==='marker'&&(!Number.isFinite(r.x)||!Number.isFinite(r.y)||r.x<0||r.x>1||r.y<0||r.y>1||r.layer&&map.get(r.layer)?.mapId!==r.mapId))err('Marcador com posição ou camada inválida.');
 if(r.type==='instance'&&(!r.sheet||!Array.isArray(r.hpMarks)||!Array.isArray(r.stressMarks)))err('Instância de combate incompleta.');
 const sheet=r.type==='instance'?r.sheet:r;
 if((r.type==='adversary'||r.type==='instance')&&sheet.attacks!==undefined)checkAttacks(sheet.attacks);
 if(r.type==='attachment'&&r.builtin&&!['./assets/vale.webp','./assets/ruinas.webp','./assets/atlas.webp'].includes(r.builtin))err('Origem de imagem inválida.')
 }
 if(pack.kind==='campaign'&&pack.records.filter(r=>r.type==='campaign').length!==1)err('O pacote deve conter uma campanha.');return map
}
export async function buildArchive(Zip,kind,original,readBlob=blobFor){const zip=new Zip(),pack={format:'nexo-rpg',version:VERSION,kind,created:new Date().toISOString(),records:structuredClone(original)};validatePack(pack);
 for(const r of pack.records.filter(x=>x.type==='attachment')){const b=await readBlob(r.id);zip.file('assets/'+r.id,new Uint8Array(await b.arrayBuffer()));r.size=b.size;r.mime=b.type||r.mime;delete r.builtin}
 zip.file('nexo.json',JSON.stringify(pack));return zip.generateAsync({type:'uint8array',compression:'DEFLATE',compressionOptions:{level:3}})}
export async function readArchive(Zip,file,kind){const zip=await Zip.loadAsync(await file.arrayBuffer(),{checkCRC32:true});const doc=zip.file('nexo.json');if(!doc)throw Error('O ZIP não contém um manifesto Nexo.');const pack=JSON.parse(await doc.async('string'));validatePack(pack);if(pack.kind!==kind)throw Error(kind==='full'?'Selecione um backup completo.':'Selecione um arquivo de campanha exportado pelo Nexo.');const blobs=[];for(const a of pack.records.filter(r=>r.type==='attachment')){const entry=zip.file('assets/'+a.id);if(!entry)throw Error('O arquivo '+a.name+' está ausente.');const bytes=await entry.async('uint8array');if(a.size!=null&&bytes.byteLength!==a.size)throw Error('Tamanho de arquivo inválido.');blobs.push([a.id,new Blob([bytes],{type:a.mime})]);delete a.builtin}return {rows:pack.records,blobs}}

