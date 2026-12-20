import {all,get,put,change,make,emptyAdv,advData,advBatch,TYPES,fold,storeImage} from './store.js';
import {$,$$,ctx,views,hooks,on,run,open,inCampaign,h,ic,namedIcon,action,iconBtn,head,field,imageField,select,options,modal,toast,empty,img,pop,item,hydrate,fail,searchBox,filterLive,chip} from './ui.js';
import {collectionExplorer} from './maps.js';
import {parseText,readSheets,concerns} from './importer.js';
import {attackEditor, bindAttackEditor, readAttacks, attackSection} from './attack-ui.js';
const names={name:'Nome',tier:'Patamar',role:'Tipo',description:'Descrição',tactics:'Motivações e táticas',category:'Categorias',tags:'Etiquetas',difficulty:'Dificuldade',major:'Limiar maior',severe:'Limiar severo',hp:'PV',stress:'PS',attackMod:'Modificador de ataque'};
const fields=Object.keys(names);
const allAdv=()=>all('adversary').sort((a,b)=>a.name.localeCompare(b.name,'pt-BR'));
collectionExplorer('adversaries','Biblioteca','skull','new-adv',allAdv);
const tagList=v=>String(v||'').split(/[,;]/).map(x=>x.trim()).filter(Boolean);
export function sheetView(d,compact=false,instanceId){const v=k=>h(String(d[k]??'').trim()||'—');return `<div class="sheet ${compact?'compact':''}"><div class="sheet-title">${d.image?img(d.image,'adv-avatar',d.name):namedIcon('skull','amber',23)}<div><small>Patamar ${v('tier')} · ${v('role')}</small><h2>${h(d.name||'Adversário sem nome')}</h2></div></div>${d.description?`<p class="prewrap">${v('description')}</p>`:''}${d.tactics?`<p class="prewrap"><b>Motivações e táticas</b><br>${v('tactics')}</p>`:''}<div class="sheet-stats">${[['difficulty','Dificuldade'],['major','Maior'],['severe','Severo'],['hp','PV'],['stress','PS'],['attackMod','Ataque']].map(([k,n])=>`<div><small>${n}</small><strong>${v(k)}</strong></div>`).join('')}</div>${attackSection(d,instanceId)}${d.experiences?.length?`<section><h3>Experiências</h3>${d.experiences.map(x=>chip(x.name+' '+x.modifier)).join(' ')}</section>`:''}
 <section><h3>Habilidades</h3>${d.features?.length?d.features.map(f=>`<div class="feature-text"><strong>${h(f.name)}</strong> ${chip(f.kind||'Tipo ausente')}<p class="prewrap">${h(f.text)}</p></div>`).join(''):'<p class="hint">Nenhuma habilidade cadastrada.</p>'}</section>${[...tagList(d.category),...tagList(d.tags)].map(t=>chip(t,'teal')).join(' ')}</div>`}
views.adversaries=()=>{const q=ctx.filter.adv||'',filters=ctx.filter;const list=allAdv().filter(a=>fold(a.name).includes(fold(q))&&(!filters.tier||String(a.tier)===filters.tier)&&(!filters.role||a.role===filters.role)&&(!filters.tag||[...tagList(a.tags),...tagList(a.category)].includes(filters.tag)));const tags=[...new Set(allAdv().flatMap(a=>[...tagList(a.tags),...tagList(a.category)]))];return head('Biblioteca de adversários',action('import-adv','Importar fichas','upload')+action('new-adv','Novo adversário','plus','button primary'))+
 `<div class="filter-bar">${searchBox('adv-query','Pesquisar adversários…',q)}${select('Patamar','filter-tier',filters.tier,[['','Todos'],...['1','2','3','4']])}${select('Tipo','filter-role',filters.role,[['','Todos'],...TYPES])}${select('Categoria ou etiqueta','filter-tag',filters.tag,[['','Todas'],...tags])}</div><div class="panel">${list.length?list.map(a=>`<div class="data-row"><button data-act="open-record" data-id="${a.id}">${a.image?img(a.image,'small-avatar',a.name):namedIcon('skull','amber')}<span><strong>${h(a.name)}</strong><small>${h(a.role||'Tipo não informado')} · Patamar ${h(a.tier||'—')}</small></span></button>${chip(a.category||a.tags?.split(',')[0]||'Ficha','subtle')}${iconBtn('adv-menu','Opções da ficha','ellipsis',a.id)}</div>`).join(''):empty('skull','Nenhum adversário encontrado','Crie uma ficha ou importe fichas para a biblioteca global.')}</div>`};
hooks.adversaries=()=>{filterLive('#adv-query',q=>{ctx.filter.adv=q;ctx.content()});for(const k of ['tier','role','tag']){const e=$('[name=filter-'+k+']');e.onchange=()=>{ctx.filter[k]=e.value;ctx.content()}}};
views.adversary=id=>{const r=advData(get(id));return head(r.name,action('add-adv-to-encounter','Adicionar a encontro','swords','button',id)+action('edit-adv','Editar ficha','pencil','button primary',id)+iconBtn('adv-menu','Mais opções','ellipsis',id))+`<article class="panel sheet-page">${sheetView(r)}</article>`+(r.original?`<details class="original"><summary>Texto original importado</summary><pre>${h(r.original)}</pre></details>`:'')};
on('adv-menu',(id,el)=>pop(el,item('edit-adv','Editar ficha','pencil',id)+item('duplicate-adv','Duplicar ficha','copy',id)+item('add-adv-to-encounter','Adicionar a encontro','swords',id)+'<hr>'+item('delete','Excluir adversário','trash-2',id,true)));
on('duplicate-adv',async id=>{const d=advData(get(id));delete d.id;d.name+=' (cópia)';d.features=d.features.map(({id,...rest})=>rest);d.experiences=d.experiences.map(({id,...rest})=>rest);const b=advBatch(d);await change(b);open('adversary',b.adv.id);toast('Ficha duplicada.')});
function section(title,body){return `<fieldset><legend>${title}</legend>${body}</fieldset>`}
const rowButton=(op,idx,title,icon)=>`<button type="button" class="icon-btn" data-row-op="${op}" data-idx="${idx}" aria-label="${title}" title="${title}">${ic(icon,15)}</button>`;
function expRows(xs){return xs.map((e,i)=>`<div class="dynamic-row" data-exp><input aria-label="Nome da experiência" data-k="name" value="${h(e.name)}" placeholder="Experiência"><input aria-label="Modificador da experiência" data-k="modifier" value="${h(e.modifier)}" placeholder="+2">${rowButton('del-exp',i,'Remover experiência','x')}</div>`).join('')}
function featRows(xs){return xs.map((f,i)=>`<div class="feat-edit" data-feat><div class="split"><strong>Habilidade ${i+1}</strong><div>${rowButton('up',i,'Mover para cima','chevron-up')}${rowButton('down',i,'Mover para baixo','chevron-down')}${rowButton('del-feat',i,'Remover habilidade','x')}</div></div><div class="form-grid"><input aria-label="Nome da habilidade" data-k="name" value="${h(f.name)}" placeholder="Nome da habilidade"><select aria-label="Tipo da habilidade" data-k="kind">${['','Passiva','Ação','Reação'].map(k=>`<option value="${k}" ${k===f.kind?'selected':''}>${k||'Selecionar tipo'}</option>`).join('')}</select></div><textarea aria-label="Descrição completa da habilidade" data-k="text" rows="3" placeholder="Descrição completa">${h(f.text)}</textarea></div>`).join('')}
function formAdv(data,opts={}){
 const d=structuredClone(data);const review=!!opts.review;
 const s=(k,extra={})=>field(names[k],k,d[k],extra);const sg=(keys)=>`<div class="form-grid">${keys.map(k=>s(k)).join('')}</div>`;
 const group1=s('name',{required:true})+`<div class="form-grid">${select('Patamar','tier',d.tier,[['','Não identificado'],'1','2','3','4'])}${select('Tipo','role',d.role,[['','Não identificado'],...TYPES,...(d.role&&!TYPES.includes(d.role)?[d.role]:[])])}</div>`+s('description',{area:true})+s('tactics',{area:true})+sg(['category','tags'])+imageField();
 const reviewBox=review?`<div class="review-note">${ic('scan-text',18)}<div><strong>Revisão obrigatória · Ficha ${opts.index+1} de ${opts.total}</strong><p>Revise os campos destacados e confira o texto original.</p></div></div>`:'';
 const body=reviewBox+`<div class="adv-grid"><div class="adv-form">${section('Identificação',group1)}${section('Atributos',sg(['difficulty','major','severe','hp','stress','attackMod']))}${section('Ataques',attackEditor(d))}${section('Experiências','<div id="exp-rows">'+expRows(d.experiences)+'</div>'+rowButton('new-exp',0,'Adicionar experiência','plus')+' <small>Adicionar experiência</small>')}${section('Habilidades','<div id="feat-rows">'+featRows(d.features)+'</div>'+rowButton('new-feat',0,'Adicionar habilidade','plus')+' <small>Adicionar habilidade</small>')}</div><aside class="live-preview"><div class="nav-label">PRÉVIA DA FICHA</div><div id="sheet-live">${sheetView(d,true)}</div>${d.original?`<details class="original"><summary>Texto original</summary><pre>${h(d.original)}</pre></details>`:''}</aside></div>`;
 const read=(form,submitting=false)=>{readAttacks(form,d,submitting);for(const k of fields)d[k]=form.elements[k]?.value??d[k];const readRows=(sel,old)=>$$(sel,form).map((r,i)=>({...old[i],...Object.fromEntries($$('[data-k]',r).map(e=>[e.dataset.k,e.value]))}));d.experiences=readRows('[data-exp]',d.experiences);d.features=readRows('[data-feat]',d.features);return d};
 modal({title:opts.title||(d.id?'Editar adversário':'Novo adversário'),body,wide:true,cls:'adv-modal',submit:review?(opts.index===opts.total-1?'Concluir importação':'Revisar próxima ficha'):'Salvar ficha',after:el=>{
 const form=$('form',el);
 const reviewList=(selector,rows,properties)=>{
  const list=$(selector,el),group=list.closest('fieldset');
  const incomplete=!rows.length||rows.some(row=>properties.some(key=>!String(row[key]??'').trim()));
  let message=group.querySelector('[data-review-message]');
  if(incomplete&&!message){message=document.createElement('p');message.className='hint';message.dataset.reviewMessage='';group.append(message)}
  if(message){message.hidden=!incomplete;message.textContent=rows.length?'Confira os itens com campos em branco.':'Nenhum item identificado. Confira o texto original.'}
 };
 const update=()=>{
  read(form);$('#sheet-live',el).innerHTML=sheetView(d,true);hydrate($('#sheet-live',el));
  if(review){
   const omissions=concerns(d);
   for(const k of fields)form.elements[k]?.closest('.field')?.classList.toggle('needs-review',omissions.includes(k));
   for(const input of $$('.attack-edit [name]',form)){
    if(['attackName','range','damage','damageType'].includes(input.name)){
     input.closest('.field').classList.toggle('needs-review',!input.value.trim());
    }
   }
   reviewList('#exp-rows',d.experiences,['name','modifier']);
   reviewList('#feat-rows',d.features,['name','kind','text']);
  }
 };
 bindAttackEditor(form,update);
 form.oninput=update;
 el.addEventListener('click',e=>{const b=e.target.closest('[data-row-op]');if(!b)return;read(form);const i=Number(b.dataset.idx),op=b.dataset.rowOp;if(op==='new-exp')d.experiences.push({name:'',modifier:''});if(op==='new-feat')d.features.push({name:'',kind:review?'':'Passiva',text:''});if(op==='del-exp')d.experiences.splice(i,1);if(op==='del-feat')d.features.splice(i,1);if(op==='up'&&i>0)[d.features[i],d.features[i-1]]=[d.features[i-1],d.features[i]];if(op==='down'&&i<d.features.length-1)[d.features[i],d.features[i+1]]=[d.features[i+1],d.features[i]];$('#exp-rows',el).innerHTML=expRows(d.experiences);$('#feat-rows',el).innerHTML=featRows(d.features);hydrate(el);update()});update()
 },onSubmit:async(_,form)=>{read(form,true);d.name=d.name.trim();if(!d.name)throw Error('O nome é necessário para salvar a ficha.');const file=form.elements.image.files[0];if(file)d._file=file;if(review){await opts.next(d);return}
 if(d._file){d.image=await storeImage(d._file,null);delete d._file}const batch=advBatch(d,d.id);await change(batch);open('adversary',batch.adv.id);toast('Ficha salva na biblioteca global.')}})
}
on('new-adv',()=>formAdv(emptyAdv()));on('edit-adv',id=>formAdv(advData(get(id))));
export function reviewQueue(rows){
 if(!rows.length)throw Error('Nenhuma ficha foi identificada no conteúdo.');const accepted=[];
 const next=i=>formAdv(rows[i],{title:'Revisar ficha importada',review:true,index:i,total:rows.length,next:async data=>{accepted[i]=structuredClone(data);if(i+1<rows.length){next(i+1);return}const write=[];for(const r of accepted){if(r._file){r.image=await storeImage(r._file,null);delete r._file}else if(r.imageData){const response=await fetch(r.imageData);r.image=await storeImage(await response.blob(),null);delete r.imageData}delete r.id;const b=advBatch(r);write.push(...b.put)}await change({put:write});open('adversaries');toast(accepted.length+' ficha(s) importada(s).')}});next(0)
}
on('import-adv',()=>{modal({title:'Importar fichas de Daggerheart',body:`<p class="modal-lead">Cole uma ou mais fichas em português ou inglês, ou selecione um arquivo para revisão.</p>${field('Texto das fichas','text','',{area:true,rows:8,placeholder:'Nome do adversário\nTipo (1º patamar)\nDificuldade: …'})}<label class="field"><span>Arquivo PDF, imagem, TXT ou JSON</span><input name="file" type="file" accept=".pdf,.txt,.md,.json,image/png,image/jpeg,image/webp"></label><p class="hint">PDFs digitalizados e imagens usam OCR neste dispositivo. O modelo incluído é inglês. Confira acentos e números no resultado.</p><p id="import-progress" role="status"></p>`,submit:'Interpretar e revisar',onSubmit:async(d,form)=>{const file=form.elements.file.files[0];if(!file&&!d.text.trim())throw Error('Cole o texto ou escolha um arquivo.');const update=msg=>{$('#import-progress',form).textContent=msg};update('Interpretando fichas…');try{const results=file?await readSheets(file,update):parseText(d.text);reviewQueue(results)}catch(e){update('Falha na interpretação. Confira o formato ou cole o texto.');throw e}}})});

