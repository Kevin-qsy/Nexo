import {checkAttacks,setAttacks} from './damage.js';
import {emptyAdv,fold,TYPES} from './store.js';
const roles=[['bruiser','brutamontes','bruto'],['horde','horda'],['leader','lider'],['minion','lacaio','capanga'],['ranged','atirador','distante'],['skulk','oportunista','furtivo','emboscador'],['social','manipulador'],['solo'],['standard','comum','padrao'],['support','assistente','suporte']];
const tierRE=/(?:\b(?:tier|patamar|nível|nivel)\s*[:#-]?\s*([1-4])\b|\b([1-4])\s*[º°ªo]?\s*(?:st|nd|rd|th)?\s*(?:tier|patamar))/i;
const mval=(str,re)=>str.match(re)?.[1]?.trim()||'';
const typeOf=s=>{const v=fold(s);const i=roles.findIndex(a=>a.some(r=>new RegExp('\\b'+r+'\\b').test(v)));return TYPES[i]||''};
const nameLabel=/^\s*(?:Nome|Name)\s*:\s*(.*)$/i;
const metadataLine=/^\s*(?:Nome|Name|Tipo|Type|Patamar|Tier|Descri[çc][ãa]o|Description|Motiva[çc][õo]es|Motives|Dificuldade|Difficulty|Limiares|Thresholds?|PV|PS|HP|Stress|Estresse|ATQ|ATK|Ataque|Attack|Habilidades|Features|Experi[eê]ncias?|Experiences?)\s*:/i;
const roleOnly=v=>roles.some(variants=>variants.includes(fold(v).trim()));
function headingParts(value){
 const line=value.replace(/^[#*\s]+|[*\s]+$/g,'');
 const tier=line.match(tierRE);
 if(!tier||line.length>175)return null;
 const clean=v=>v.replace(/^[()[\]|:\s–—-]+|[()[\]|:\s–—-]+$/g,'').trim();
 const lead=clean(line.slice(0,tier.index)),tail=clean(line.slice(tier.index+tier[0].length));
 if(tail&&!typeOf(tail))return null;
 if(lead&&metadataLine.test(lead)&&!nameLabel.test(lead))return null;
 const inlineName=lead&&!roleOnly(lead)?lead.replace(nameLabel,'$1').trim():'';
 return {name:inlineName,tier:tier[1]||tier[2],role:typeOf(tail)||(roleOnly(lead)?typeOf(lead):'')};
}
const roleHeader=s=>!!headingParts(s);
function sheets(raw){
 const lines=raw.split('\n'),starts=new Set();
 for(let i=0;i<lines.length;i++){
  if(nameLabel.test(lines[i]))starts.add(i);
  const heading=headingParts(lines[i]);
  if(!heading)continue;
  let start=i;
  if(!heading.name){
   let j=i-1;
   while(j>=0&&(!lines[j].trim()||/^\s*(?:Tipo|Type)\s*:/i.test(lines[j])))j--;
   if(j>=0&&(!metadataLine.test(lines[j])||nameLabel.test(lines[j])))start=j;
  }
  starts.add(start);
 }
 const indices=[...starts].sort((a,b)=>a-b);
 if(indices.length<2)return raw.trim()?[raw]:[];
 indices[0]=0;
 return indices.map((start,i)=>lines.slice(start,indices[i+1]).join('\n').trim()).filter(Boolean);
}
const statValue='([+−–—-]?\\s*\\d+(?:[.,]\\d+)?|[—–-]|N\\/A)';
function stat(src,names){const label='(?:'+names+')';return mval(src,new RegExp('(?:^|[\\s|;•,])'+label+'\\s*[:=]\\s*'+statValue,'im'))||mval(src,new RegExp('(?:^|[\\s|;•])'+label+'\\s+'+statValue+'(?=\\s*(?:[|,;•\\n]|$))','im'))||mval(src,new RegExp('(?:^|[\\s|;•])'+statValue+'\\s*'+label+'\\b','im'))}
const featureHead=/^(?:[ \t]*[•●▪*]\s*)?[ \t]*(.{1,150}?)[ \t]*(?:[ \t]*[-–—:][ \t]*|\()[ \t]*(Passive|Passiv[ao]|Action|A[çc][aã]o|Reaction|Rea[çc][aã]o)[ \t]*\)?[ \t]*(?::|[–—-])?[ \t]*/gim;
function parseFeatures(src){const out=[],matches=[...src.matchAll(featureHead)];for(let i=0;i<matches.length;i++){const a=matches[i],label=fold(a[2]);out.push({name:a[1].trim().replace(/^[#*]+\s*|[\s*]+$/g,''),kind:/passiv/.test(label)?'Passiva':/^rea/.test(label)?'Reação':'Ação',text:src.slice(a.index+a[0].length,matches[i+1]?.index??src.length).replace(/\n+$/,'')})}return out}
function parseOne(block){const r={...emptyAdv(),original:block};const lines=block.split('\n'),hi=lines.findIndex(roleHeader),heading=headingParts(lines[hi]||'');
 r.tier=heading?.tier||'';
 const roleLabel=mval(block,/^\s*(?:Type|Tipo)\s*:\s*(.+)$/im);
 r.role=typeOf(roleLabel)||heading?.role||'';
 const declared=lines.map(line=>line.match(nameLabel)).find(Boolean);
 const preceding=(hi<0?lines.slice(0,1):lines.slice(0,hi)).filter(line=>line.trim()&&!metadataLine.test(line)).at(-1)?.trim();
 r.name=declared?declared[1].trim():heading?.name||preceding||'';
 const featSection=/^(?:\s*#{1,4}\s*)?(?:FEATURES|ABILITIES|HABILIDADES|CARACTER[ÍI]STICAS|RECURSOS)\s*[:\-]?\s*$/im.exec(block);
 const firstFeature=Array.from(block.matchAll(featureHead))[0];const fi=featSection?.index??firstFeature?.index??block.length;const core=block.slice(0,fi);r.features=parseFeatures(featSection?block.slice(featSection.index+featSection[0].length):block.slice(fi));
 const labels=/(?:Motives?\s*(?:&|and|e)\s*Tactics|Motiva[çc][õo]es?\s*(?:e|&)\s*T[aá]ticas|Motiva[çc][ãa]o\s*e\s*t[aá]tica|Tactics|T[aá]ticas)\s*:/i,statStart=/\b(?:Difficulty|Dificuldade|Thresholds?|Limiares|Hit Points|PV|HP|ATQ|ATK|Experi[eê]ncias?)\s*:|(?:^|\|)\s*\d+\s+(?:PV|HP)\b/im;const descLines=(hi>=0?core.split('\n').slice(hi+1):core.split('\n').slice(1)).join('\n');r.description=descLines.split(labels)[0].split(statStart)[0].trim().replace(/^(?:Descri[çc][ãa]o|Description)\s*:\s*/i,'');
 const tac=core.match(labels);if(tac)r.tactics=core.slice(tac.index+tac[0].length).split(statStart)[0].trim().replace(/[|\s]+$/,'');
 r.difficulty=stat(core,'Difficulty|Dificuldade|DIF');r.hp=stat(core,'HP|PV|Hit Points?|Pontos de Vida');r.stress=stat(core,'Stress|Estresse|Fadiga|PS|PF|Pontos de Estresse');r.attackMod=stat(core,'ATK|ATQ|Attack|Ataque Mod\\.?|Modificador de ataque|Attack Modifier|Attack Mod\\.?');
 const th=core.match(/(?:damage\s+thresholds?|thresholds?|limiares(?: de dano)?)\s*:\s*([−–—-]|\d+)\s*(?:\/|\||,)\s*([−–—-]|\d+)/i);r.major=th?.[1]||stat(core,'Major(?: Damage)?|Maior|Limiar maior|Grave');r.severe=th?.[2]||stat(core,'Severe(?: Damage)?|Severo|Limiar severo');
 const ap=core.match(/(?:ATK|ATQ|Attack|(?:standard attack|ataque padr[ãa]o))\s*:\s*(?:[+−–—-]?\s*\d+\s*[|•;]\s*)?([^\n]+)/i);
 if(ap){const part=ap[1].trim(),lp=part.split(/\s*[|•;]\s*/);const first=lp[0].match(/^(.+?):\s*(.+)$/);if(first){r.attackName=first[1].trim();r.range=first[2].trim()}else if(lp.length>=2){r.attackName=lp[0].trim();r.range=lp[1].trim()}
 const dmg=part.match(/(?:^|[|\s:])((?:(?:\d*\s*d\s*\d+\s*\+\s*)*\d*\s*d\s*\d+(?:\s*[+−–—-]\s*\d+)?|\d+)(?:\s*\/\s*\d+)?)\s*(phy(?:s(?:ical)?)?|f[ií]s(?:ic[oa])?\.?|mag(?:ic(?:al)?)?|m[aá]g(?:ic[oa])?\.?)\b/i);if(dmg){r.damage=dmg[1];r.damageType=/^m/i.test(dmg[2])?'Mágico':'Físico'}}
 r.attackName||=mval(core,/^(?:Nome do ataque|Attack name|Standard Attack|Ataque padrão)\s*:\s*([^\n|]+)/im);r.range||=mval(core,/^(?:Alcance|Range)\s*:\s*([^\n|]+)/im);r.damage||=mval(core,/^(?:Dano|Damage)\s*:\s*([\ddD+\s-]+)(?=[ a-záí\n]|$)/im);
 const ex=core.match(/(?:^|\n)\s*(?:Experi[eê]ncias?|Experiences?)\s*:\s*([\s\S]*)/im);if(ex){for(const entry of ex[1].split(/,|;|\||\n/g)){const v=entry.trim().match(/^(?:[-•]\s*)?(.+?)\s*[:(]?\s*([+−–-]\s*\d+)\)?\s*$/);if(v)r.experiences.push({name:v[1].trim(),modifier:v[2]})}}
 const explicitDescription=core.match(/^\s*(?:Descri[çc][ãa]o|Description)\s*:\s*([^\n]*(?:\n(?!\s*(?:[\wÀ-ÿ][\wÀ-ÿ &()-]*\s*:|\d+\s+(?:PV|HP)\b))[^\n]+)*)/im);
 if(explicitDescription)r.description=explicitDescription[1].trim();
 else r.description=r.description.split('\n').filter(l=>!/^\s*(Tipo|Type|Patamar|Tier)\s*:/i.test(l)).join('\n').trim();
 const namedAttack=mval(core,/^\s*(?:Nome do ataque|Attack name|Standard attack|Ataque padr[ãa]o)\s*:\s*([^\n|•;]+)/im);
 if(namedAttack){
  const [name,range]=namedAttack.split(/:\s*/,2);
  r.attackName=name;
  if(range)r.range=range;
 }
 const separateRange=mval(core,/^\s*(?:Alcance|Range)\s*:\s*([^\n|]+)/im);
 if(separateRange)r.range=separateRange;
 const separateDamage=mval(core,/^\s*(?:Dano|Damage)\s*:\s*([^\n|]+)/im);
 if(separateDamage){
  const suffix=separateDamage.match(/\s*(phy(?:s(?:ical)?)?|f[ií]s(?:ic[oa])?|m[aá]g(?:ic(?:al|[oa])?)?)\.?$/i);
  r.damage=suffix?separateDamage.slice(0,suffix.index).trim():separateDamage;
  if(suffix)r.damageType=/^m/i.test(suffix[1])?'Mágico':'Físico';
 }
 const explicitType=mval(core,/^\s*(?:Tipo de dano|Damage type)\s*:\s*([^\n|]+)/im);
 if(explicitType)r.damageType=/^(?:mag|m[áa]g)/i.test(explicitType)?'Mágico':/^(?:phy|f[íi]s)/i.test(explicitType)?'Físico':explicitType;
 return r
}
export function parseText(text){const raw=String(text||'').replace(/\r\n?/g,'\n');return sheets(raw).map(parseOne)}
export const recognizedFields=['name','tier','role','description','tactics','difficulty','major','severe','hp','stress','attackMod','attackName','range','damage','damageType'];
export function concerns(d){const a=recognizedFields.filter(k=>String(d[k]??'').trim()==='');if(d.tier&&!['1','2','3','4'].includes(String(d.tier)))a.push('tier');if(/^\d+$/.test(d.major)&&/^\d+$/.test(d.severe)&&+d.severe<+d.major)a.push('severe');return [...new Set(a)]}
export function importJSON(value){const rows=Array.isArray(value)?value:value.adversaries||value.adversarios||(value.name?[value]:null);if(!Array.isArray(rows)||!rows.length)throw Error('O JSON precisa conter uma ficha ou uma lista de adversários.');return rows.map(r=>{if(!r||typeof r!=='object')throw Error('Ficha JSON inválida.');const d=emptyAdv();for(const k of Object.keys(d))if(!['experiences','features','image'].includes(k)&&r[k]!=null)d[k]=String(r[k]);if(r.attacks!==undefined){
   checkAttacks(r.attacks);
   setAttacks(d,structuredClone(r.attacks));
  }
  d.role=typeOf(d.role)||d.role;d.original=r.original||JSON.stringify(r,null,2);d.experiences=(Array.isArray(r.experiences)?r.experiences:[]).map(x=>({name:String(x.name||''),modifier:String(x.modifier??'')}));d.features=(Array.isArray(r.features)?r.features:[]).map(x=>({name:String(x.name||''),kind:x.kind||x.type||'',text:String(x.text??x.description??'')}));if(/^data:image\/(?:png|jpeg|webp|gif|avif);base64,/i.test(r.imageData||''))d.imageData=r.imageData;return d})}
async function ocrWorker(progress){const {default:T}=await import('../vendor/ocr/tesseract.esm.js');const path=new URL('../vendor/ocr/',import.meta.url).href;return T.createWorker('eng',1,{workerPath:path+'worker.min.js',corePath:path+'tesseract-core-lstm.wasm.js',langPath:path,workerBlobURL:false,logger:m=>{if(m.status==='recognizing text')progress('Reconhecendo texto · '+Math.round(m.progress*100)+'%')}})}
export function pdfLines(items,width){const textItems=items.filter(i=>typeof i.str==='string'&&i.str.trim());function combine(part){const sorted=[...part].sort((a,b)=>b.transform[5]-a.transform[5]||a.transform[4]-b.transform[4]);const rows=[];for(const i of sorted){const y=i.transform[5],last=rows.at(-1);if(last&&Math.abs(last.y-y)<Math.max(2,(i.height||8)*.36))last.items.push(i);else rows.push({y,items:[i]})}return rows.map(r=>r.items.sort((a,b)=>a.transform[4]-b.transform[4]).map(i=>i.str).join(' ')).join('\n')}
 const left=textItems.filter(i=>i.transform[4]<width*.49),right=textItems.filter(i=>i.transform[4]>=width*.49);const l=combine(left),r=combine(right);return roleHeader(l.split('\n').find(x=>tierRE.test(x))||'')&&roleHeader(r.split('\n').find(x=>tierRE.test(x))||'')?l+'\n\n'+r:combine(textItems)}
export async function readSheets(file,progress=()=>{}){if(/\.json$/i.test(file.name))return importJSON(JSON.parse(await file.text()));if(/\.txt$|\.md$/i.test(file.name))return parseText(await file.text());let worker,pdf;try{if(file.type.startsWith('image/')){progress('Preparando reconhecimento local…');worker=await ocrWorker(progress);const out=await worker.recognize(file);return parseText(out.data.text)}
 if(file.type==='application/pdf'||/\.pdf$/i.test(file.name)){const lib=await import('../vendor/pdf/pdf.min.mjs');const url=new URL('../vendor/pdf/',import.meta.url).href;lib.GlobalWorkerOptions.workerSrc=url+'pdf.worker.min.mjs';pdf=await lib.getDocument({data:new Uint8Array(await file.arrayBuffer()),wasmUrl:url+'wasm/',useSystemFonts:true,isEvalSupported:false}).promise;const pages=[];
 for(let i=1;i<=pdf.numPages;i++){progress('Lendo página '+i+' de '+pdf.numPages+'…');const page=await pdf.getPage(i),tc=await page.getTextContent();let text=pdfLines(tc.items,page.getViewport({scale:1}).width);if(text.trim().length<22){worker||=await ocrWorker(progress);const v=page.getViewport({scale:2}),canvas=document.createElement('canvas');canvas.width=v.width;canvas.height=v.height;await page.render({canvasContext:canvas.getContext('2d'),viewport:v}).promise;text=(await worker.recognize(canvas)).data.text;canvas.width=canvas.height=1}pages.push(text);page.cleanup()}return parseText(pages.join('\n\n'))}
 throw Error('Selecione um PDF, uma imagem, TXT ou JSON.')}finally{await worker?.terminate();await pdf?.destroy()}}

