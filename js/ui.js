import {get,all,make,put,now,fold,urlFor,status,flush} from './store.js';
export const $=(s,p=document)=>p.querySelector(s);
export const $$=(s,p=document)=>[...p.querySelectorAll(s)];
export const h=v=>String(v??'').replace(/[&<>"']/g,s=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[s]));
export const ic=(name,size=18)=>`<i data-lucide="${h(name||'file-text')}" width="${size}" height="${size}" aria-hidden="true"></i>`;
export const action=(act,label,icon='',cls='button',id='',attrs='')=>`<button type="button" class="${cls}" data-act="${act}" data-id="${h(id)}" ${attrs}>${icon?ic(icon,16):''}${h(label)}</button>`;
export const iconBtn=(act,title,icon,id='',cls='icon-btn')=>`<button type="button" class="${cls}" data-act="${act}" data-id="${h(id)}" aria-label="${h(title)}" title="${h(title)}">${ic(icon,17)}</button>`;
export const chip=(text,cl='')=>`<span class="chip ${cl}">${h(text)}</span>`;
export const namedIcon=(name,tone='mint',size=19)=>`<span class="named-icon ${h(tone)}">${ic(name,size)}</span>`;
export const field=(label,key,value='',opts={})=>`<label class="field ${opts.full?'wide':''}"><span>${h(label)}${opts.required?' <b>*</b>':''}</span>${opts.area?`<textarea rows="${opts.rows||3}" name="${key}" ${opts.required?'required':''} placeholder="${h(opts.placeholder||'')}">${h(value)}</textarea>`:`<input name="${key}" type="${opts.type||'text'}" ${opts.required?'required':''} ${opts.min!==undefined?`min="${opts.min}"`:''} ${opts.max!==undefined?`max="${opts.max}"`:''} value="${h(value)}" placeholder="${h(opts.placeholder||'')}">`}</label>`;
export const select=(label,key,value,options,required=false)=>`<label class="field"><span>${h(label)}</span><select name="${key}" ${required?'required':''}>${options.map(o=>{const [v,n]=Array.isArray(o)?o:[o,o];return `<option value="${h(v)}" ${String(v)===String(value??'')?'selected':''}>${h(n)}</option>`}).join('')}</select></label>`;
export const imageField=(label='Imagem opcional',key='image')=>`<label class="field"><span>${h(label)}</span><input type="file" name="${key}" accept="image/png,image/jpeg,image/webp,image/gif,image/avif"></label>`;
export const options=(arr,none='Sem vínculo')=>[['',none],...arr.map(r=>[r.id,r.name])];
export const docName=(type,id)=>get(id)?.name||modules[type]?.label||'Documento';
export const modules={overview:{label:'Visão geral',icon:'layout-dashboard'},campaigns:{label:'Campanhas',icon:'layers-3'},notes:{label:'Notas',icon:'notebook-pen'},maps:{label:'Mapas',icon:'map'},graph:{label:'Grafo de conexões',icon:'waypoints'},journal:{label:'Diário de sessões',icon:'book-open'},adversaries:{label:'Adversários',icon:'skull'},encounters:{label:'Combates',icon:'swords'},players:{label:'Jogadores',icon:'users-round'},settings:{label:'Configurações e backup',icon:'settings-2'}};
export const owner={note:'notes',map:'maps',session:'journal',adversary:'adversaries',encounter:'encounters',combat:'encounters'};
export const tabIcon=t=>({note:'file-text',map:'map',session:'book-open',adversary:'skull',encounter:'swords',combat:'swords'}[t]||modules[t]?.icon||'file-text');
export const ctx={cid:null,tabs:[],active:'overview',explorer:false,navSmall:false,explorerWidth:230,theme:'dark',filter:{},expanded:new Set(),scroll:{},moduleState:{},render:()=>{},content:()=>{},persist:()=>{}};
export const camp=()=>get(ctx.cid);
export const tab=()=>ctx.tabs.find(t=>t.key===ctx.active)||{type:'empty',key:''};
export const nav=()=>owner[tab().type]||tab().type;
export const inCampaign=t=>all(t,ctx.cid);
export const views={},explorers={},hooks={},acts={};
export const on=(name,fn)=>acts[name]=fn;
export const run=(act,id='',el=null,event=null)=>{try{const o=acts[act]?.(id,el,event);if(o?.catch)o.catch(fail);return o}catch(e){fail(e)}};
export function open(type,id=''){
 if(id&&!get(id)){toast('Este registro já foi removido.');return}
 const current=tab(),pane=$('#main');if(pane)ctx.scroll[current.key]=pane.scrollTop;
 const key=id?type+'-'+id:type;if(!ctx.tabs.some(t=>t.key===key))ctx.tabs.push({key,type,id});
 ctx.active=key;ctx.persist();ctx.render();return key
}
export async function closeTab(key){
 if(!ctx.tabs.some(t=>t.key===key))return;
 if(ctx.active===key)document.activeElement?.blur?.();
 await flush();
 if(status.state==='error'){toast('Não foi possível salvar as alterações. A aba continua aberta.',true);return}
 const i=ctx.tabs.findIndex(t=>t.key===key);if(i<0)return;
 ctx.tabs.splice(i,1);delete ctx.scroll[key];
 if(ctx.active===key)ctx.active=ctx.tabs[Math.min(i,ctx.tabs.length-1)]?.key||'';
 ctx.persist();ctx.render();
}
export function hydrate(root=document){window.lucide?.createIcons({root,attrs:{'stroke-width':1.65}});for(const img of $$('img[data-asset]',root)){const id=img.dataset.asset;if(id)urlFor(id).then(url=>{if(img.isConnected)img.src=url}).catch(()=>{img.alt='Imagem indisponível'})}}
export function img(id,cls='',alt=''){return id?`<img class="${h(cls)}" data-asset="${h(id)}" alt="${h(alt)}">`:''}
export function toast(message,error=false){const zone=$('#toastzone');if(!zone)return;const el=document.createElement('div');el.className='toast'+(error?' error':'');el.innerHTML=ic(error?'circle-alert':'check-check',17)+`<span>${h(message)}</span>`;zone.append(el);hydrate(el);setTimeout(()=>el.remove(),error?8000:3200)}
export const fail=e=>{console.error(e);toast(e?.message||'Não foi possível concluir a operação.',true)};
export function dismissMenu(){$$('.pop-menu').forEach(n=>n.remove())}
export function pop(anchor,html,position){dismissMenu();const p=document.createElement('div');p.className='pop-menu';p.innerHTML=html;document.body.append(p);const r=anchor?.getBoundingClientRect();const x=position?.x??r?.left??30,y=position?.y??((r?.bottom??55)+5);p.style.left=Math.max(8,Math.min(x,innerWidth-p.offsetWidth-8))+'px';p.style.top=Math.max(8,Math.min(y,innerHeight-p.offsetHeight-8))+'px';hydrate(p);return p}
export const item=(act,label,icon,id='',danger=false)=>action(act,label,icon,'menu-item'+(danger?' danger-text':''),id);
export function modal({title,body,submit='Salvar',onSubmit,after,wide=false,closeText='Cancelar',cls='',sub=''}){
 dismissMenu();const prev=document.activeElement;const el=document.createElement('div');el.className='modal-layer';el.innerHTML=`<section class="modal ${wide?'wide-modal':''} ${cls}" role="dialog" aria-modal="true" aria-label="${h(title)}"><header><div><h2>${h(title)}</h2>${sub?`<p>${h(sub)}</p>`:''}</div><button type="button" class="icon-btn" data-dismiss aria-label="Fechar">${ic('x')}</button></header><form><div class="modal-body">${body}</div>${onSubmit?`<footer><button type="button" class="button" data-dismiss>${h(closeText)}</button><button type="submit" class="button primary">${h(submit)}</button></footer>`:''}</form></section>`;
 $('#overlays').append(el);hydrate(el);
 const close=()=>{el.remove();if(prev?.isConnected)prev.focus({preventScroll:true})};el._close=close;
 el.addEventListener('click',e=>{if(e.target===el||e.target.closest('[data-dismiss]'))close()});
 const form=$('form',el);form.onsubmit=async e=>{e.preventDefault();if(!onSubmit)return;const btn=$('button[type=submit]',form);btn.disabled=true;try{const data=Object.fromEntries(new FormData(form));if(await onSubmit(data,form)!==false)close()}catch(err){fail(err)}finally{btn.disabled=false}};
 after?.(el,close);requestAnimationFrame(()=>{if(!el.contains(document.activeElement))($('[autofocus], input:not([type=file]), textarea,select',el)||$('[data-dismiss]',el))?.focus({preventScroll:true})});return {el,close,form}
}
export function confirm(title,body,yes,label='Excluir'){return modal({title,body:`<p class="confirm-copy">${h(body)}</p>`,submit:label,cls:label==='Excluir'?'danger-modal':'',onSubmit:yes})}
export const head=(title,actions='',sub='')=>`<div class="page-heading"><div><h1>${h(title)}</h1>${sub?`<p>${h(sub)}</p>`:''}</div><div class="actions">${actions}</div></div>`;
export const empty=(icon,title,body,act='')=>`<div class="empty">${namedIcon(icon)}<h3>${h(title)}</h3><p>${h(body)}</p>${act}</div>`;
export const dateText=(value,long=false)=>{if(!value)return 'Sem data';const d=new Date(value.length===10?value+'T12:00:00':value);return Number.isNaN(+d)?'Sem data':d.toLocaleDateString('pt-BR',long?{day:'numeric',month:'long',year:'numeric'}:{day:'2-digit',month:'short'})};
export function trail(id){const out=[],seen=new Set();let r=get(id);while(r&&!seen.has(r.id)){seen.add(r.id);out.unshift(r.name);r=get(r.parent)}return out.join(' / ')}
export function download(name,data,type='application/json'){const url=URL.createObjectURL(data instanceof Blob?data:new Blob([data],{type}));const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),30000)}
export function filePick(accept,fn){const input=document.createElement('input');input.type='file';input.accept=accept;input.onchange=()=>{if(input.files[0])Promise.resolve(fn(input.files[0])).catch(fail)};input.click()}
export const searchBox=(id,placeholder,value='')=>`<label class="search-field">${ic('search',16)}<input type="search" id="${id}" placeholder="${h(placeholder)}" value="${h(value)}" aria-label="${h(placeholder)}"></label>`;
export function filterLive(input,fn){const el=$(input);if(!el)return;el.oninput=()=>{const value=el.value;fn(value);const next=$(input);if(next&&next!==el){next.focus();next.setSelectionRange(value.length,value.length)}}}
export function bindUI(){
 document.addEventListener('pointerdown',e=>{if(!e.target.closest('.pop-menu,[data-menu-anchor]'))dismissMenu()},true);
 document.addEventListener('click',e=>{const b=e.target.closest('[data-act]');if(!b||b.disabled)return;if(b.closest('.pop-menu'))setTimeout(()=>{if(b.isConnected)dismissMenu()},0);e.preventDefault();run(b.dataset.act,b.dataset.id,b,e)});
 document.addEventListener('keydown',e=>{
 if(e.key!=='Escape'||e.isComposing)return;
 if(e.target.tagName==='SELECT'&&globalThis.CSS?.supports?.('selector(select:open)')&&e.target.matches(':open'))return;
 e.preventDefault();e.stopImmediatePropagation();if(e.repeat)return;
 if($('.pop-menu')){dismissMenu();return}
 const picker=$$('[data-escape-picker]').at(-1);if(picker){picker._close?.();return}
 const dialog=$$('.modal-layer').at(-1);if(dialog){dialog._close?.();return}
 if(ctx.closeTemporary?.())return;
 if(ctx.explorer&&$('.explorer')&&getComputedStyle($('.explorer')).position==='absolute'){run('explorer');return}
 if(ctx.active)closeTab(ctx.active).catch(fail);
 },true);
 document.addEventListener('keydown',e=>{
 if(e.key==='Tab'){const layer=$$('.modal-layer').at(-1);if(!layer)return;const a=$$('button:not([disabled]),input,textarea,select,[tabindex="0"]',layer).filter(x=>x.offsetParent);if(e.shiftKey&&document.activeElement===a[0]){e.preventDefault();a.at(-1)?.focus()}else if(!e.shiftKey&&document.activeElement===a.at(-1)){e.preventDefault();a[0]?.focus()}}
 if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();run('search')}if((e.ctrlKey||e.metaKey)&&e.altKey&&e.key.toLowerCase()==='n'){e.preventDefault();run('new-note')}if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='s'){e.preventDefault();toast(status.state==='saved'?'Alterações salvas neste dispositivo.':'Salvamento em andamento.')}})
}
