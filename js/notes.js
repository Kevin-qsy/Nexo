import {attacksFor,damageExpression} from './damage.js';
import {folderIcon,validEmoji,creationIconField,bindCreationIcon} from './folder-emoji.js';
import {isBoard} from './map-model.js';
import {boardPreview} from './map-render.js';
import {marked} from '../vendor/marked.js';
import {all,get,put,make,change,resolveText,saveDoc,refIds,copyRecords,fold,storeImage,advData,stateName} from './store.js';
import {$,$$,ctx,views,explorers,hooks,open,nav,tab,on,run,camp,inCampaign,h,ic,iconBtn,action,namedIcon,head,empty,field,select,options,modal,pop,item,hydrate,toast,trail,img,searchBox,filterLive,dateText,filePick,download,dismissMenu,fail} from './ui.js';
export const notesByName=()=>inCampaign('note').sort((a,b)=>a.name.localeCompare(b.name,'pt-BR'));
const folders=()=>inCampaign('folder').sort((a,b)=>a.name.localeCompare(b.name,'pt-BR'));
const currentFolder=()=>ctx.moduleState.folder||null;
const pathOpts=()=>[['','Raiz da campanha'],...folders().map(f=>[f.id,(validEmoji(f.emoji)?f.emoji+' ':'')+trail(f.id)])];
const rowMenu=r=>item('rename','Renomear','pencil',r.id)+item('move','Mover para pasta','folder-input',r.id)+item('duplicate-doc','Duplicar','copy',r.id)+(r.type==='folder'?item('folder-icon','Alterar ícone','smile',r.id)+item('new-note','Criar nota aqui','file-plus',r.id)+item('new-folder','Criar subpasta','folder-plus',r.id):item('export-note','Exportar Markdown','download',r.id))+'<hr>'+item('delete','Excluir','trash-2',r.id,true);
function tree(parent,depth=0,visited=new Set()){if(depth>128)return '';const forParent=r=>(r.parent||null)===(parent||null)&&!visited.has(r.id);const q=fold(ctx.filter.tree||'');
 const fs=folders().filter(forParent);const ns=notesByName().filter(forParent);const folderLine=f=>{visited.add(f.id);const ex=ctx.expanded.has(f.id);return `<div class="tree-line ${currentFolder()===f.id?'chosen':''}" style="--indent:${depth}" data-tree="${f.id}" draggable="true"><button data-act="folder-toggle" data-id="${f.id}">${ic(ex?'chevron-down':'chevron-right',12)}${folderIcon(f,ex,15)}<span>${h(f.name)}</span></button>${iconBtn('tree-menu','Opções da pasta','ellipsis',f.id,'row-menu')}</div>${ex?tree(f.id,depth+1,visited):''}`};
 const noteLine=(n,d=depth)=>`<div class="tree-line ${tab().id===n.id?'active':''}" style="--indent:${d}" data-tree="${n.id}" draggable="true"><button data-act="open-record" data-id="${n.id}">${ic('file-text',15)}<span>${h(n.name)}</span></button>${iconBtn('tree-menu','Opções da nota','ellipsis',n.id,'row-menu')}</div>`;
 if(q&&depth===0)return notesByName().filter(n=>fold(n.name+' '+n.body).includes(q)).map(n=>noteLine(n,0)).join('')||'<p class="hint">Nenhuma nota encontrada.</p>';
 return fs.map(folderLine).join('')+ns.map(n=>noteLine(n)).join('')
}
explorers.notes=()=>`<div class="explorer-title"><strong>Explorador</strong><div>${iconBtn('new-note','Nova nota','file-plus-2')}${iconBtn('new-folder','Nova pasta','folder-plus')}${iconBtn('explorer','Recolher','panel-left-close')}</div></div>${searchBox('tree-search','Pesquisar notas…',ctx.filter.tree)}<div class="tree-root" data-root-folder>${tree(null)||'<p class="hint">Crie uma nota ou pasta.</p>'}</div>`;
on('folder-toggle',id=>{ctx.expanded.has(id)?ctx.expanded.delete(id):ctx.expanded.add(id);ctx.moduleState.folder=id;ctx.persist();ctx.render()});on('tree-menu',(id,el,ev)=>pop(el,rowMenu(get(id)),ev?.type==='contextmenu'?{x:ev.clientX,y:ev.clientY}:null));
function newDoc(type,parent){if(!ctx.cid){run('new-campaign');return}modal({title:type==='note'?'Nova nota':'Nova pasta',body:field('Nome','name','',{required:true})+select('Pasta','parent',parent||currentFolder()||'',pathOpts())+(type==='folder'?creationIconField():''),after:el=>{if(type==='folder')bindCreationIcon(el)},submit:'Criar',onSubmit:async d=>{if(!d.name.trim())throw Error('Informe um nome.');const r=make(type,{cid:ctx.cid,name:d.name.trim(),parent:d.parent||null,...(type==='note'?{body:'',icon:'file-text',tone:'mint'}:{emoji:validEmoji(d.emoji)?d.emoji:''})});await put(r);if(r.parent)ctx.expanded.add(r.parent);if(type==='folder'){ctx.expanded.add(r.id);ctx.moduleState.folder=r.id;open('notes')}else open('note',r.id);toast(type==='note'?'Nota criada.':'Pasta criada.')}})}
on('new-note',id=>newDoc('note',id));on('new-folder',id=>newDoc('folder',id));
on('rename',id=>{const r=get(id);modal({title:'Renomear '+(r.type==='folder'?'pasta':'nota'),body:field('Nome','name',r.name,{required:true}),onSubmit:async d=>{if(!d.name.trim())throw Error('Informe um nome.');await put({...r,name:d.name.trim()});ctx.render();toast('Nome atualizado.')}})});
function canMove(r,parent){const seen=new Set([r.id]);let f=get(parent);while(f){if(seen.has(f.id))return false;seen.add(f.id);f=get(f.parent)}return true}
async function relocate(id,parent){const r=get(id);if(!r||!canMove(r,parent))throw Error('Escolha uma pasta fora desta hierarquia.');await put({...r,parent:parent||null});if(parent)ctx.expanded.add(parent);ctx.render()}
on('move',id=>{const r=get(id);modal({title:'Mover '+r.name,body:select('Destino','parent',r.parent||'',pathOpts().filter(([p])=>canMove(r,p))),onSubmit:d=>relocate(id,d.parent)})});
on('duplicate-doc',async id=>{const r=get(id);if(r.type==='note'){const n={...r,id:make('note').id,name:r.name+' (cópia)'};await saveDoc(n,n.body);open('note',n.id)}else{const list=[r],ids=new Set([id]);for(let i=0;i<list.length;i++){const p=list[i];for(const a of [...folders(),...notesByName()])if(a.parent===p.id&&!ids.has(a.id)){list.push(a);ids.add(a.id)}}const links=inCampaign('link').filter(l=>ids.has(l.from));const copy=copyRecords([...list,...links]);copy.items[0].name+=' (cópia)';await change({put:copy.items});ctx.render()}toast('Cópia criada.')});
document.addEventListener('contextmenu',e=>{const row=e.target.closest('[data-tree]');if(row){e.preventDefault();run('tree-menu',row.dataset.tree,row,e)}});
document.addEventListener('input',e=>{if(e.target.id==='tree-search'){ctx.filter.tree=e.target.value;const root=$('.tree-root');root.innerHTML=tree(null);hydrate(root)}});
document.addEventListener('dragstart',e=>{const row=e.target.closest('[data-tree]');if(row){e.dataTransfer.setData('application/x-nexo-id',row.dataset.tree);e.dataTransfer.effectAllowed='move'}});
document.addEventListener('dragover',e=>{if(e.target.closest('[data-root-folder]')&&e.dataTransfer.types.includes('application/x-nexo-id')){e.preventDefault();e.dataTransfer.dropEffect='move'}});
document.addEventListener('drop',e=>{const parent=e.target.closest('[data-root-folder]');if(!parent)return;const id=e.dataTransfer.getData('application/x-nexo-id');if(!id)return;e.preventDefault();const target=get(e.target.closest('[data-tree]')?.dataset.tree);relocate(id,target?.type==='folder'?target.id:target?.parent||null).catch(fail)});
export function docRows(list){return list.map(r=>`<div class="data-row" data-tree="${r.id}" draggable="true"><button data-act="open-record" data-id="${r.id}">${namedIcon(r.icon||'file-text',r.tone||'mint')}<span><strong>${h(r.name)}</strong><small>${validEmoji(get(r.parent)?.emoji)?folderIcon(get(r.parent))+' ':''}${h(trail(r.parent)||'Raiz da campanha')}</small></span></button><span class="row-date">${dateText(r.updated)}</span>${iconBtn('tree-menu','Opções da nota','ellipsis',r.id)}</div>`).join('')}
views.notes=()=>{const q=ctx.filter.notes||'',list=notesByName().filter(x=>fold(x.name+' '+x.body).includes(fold(q)));return head('Notas',action('new-folder','Nova pasta','folder-plus')+action('new-note','Nova nota','plus','button primary'))+searchBox('notes-query','Pesquisar por título ou conteúdo…',q)+`<div class="panel rows-panel">${list.length?docRows(list):empty('notebook-pen','Nenhuma nota encontrada',q?'Experimente outra busca.':'Crie uma nota para começar a escrever.')}</div>`};
hooks.notes=()=>filterLive('#notes-query',v=>{ctx.filter.notes=v;ctx.content()});
function sessionForm(id){const r=get(id)||make('session',{cid:ctx.cid,name:'',date:new Date().toLocaleDateString('sv-SE'),number:Math.max(0,...inCampaign('session').map(s=>Number(s.number)||0))+1,body:'',summary:''});modal({title:id?'Editar registro':'Registrar sessão',body:field('Título','name',r.name,{required:true})+`<div class="form-grid">${field('Número da sessão','number',r.number,{type:'number',min:0,required:true})}${field('Data','date',r.date,{type:'date',required:true})}</div>`+field('Resumo dos acontecimentos','summary',r.summary,{area:true}),onSubmit:async d=>{if(!d.name.trim())throw Error('Informe um título.');await put({...r,...d,number:Number(d.number)});open('session',r.id);toast('Sessão registrada.')}})}
on('new-session',()=>sessionForm());on('edit-session',sessionForm);
const deleteSessionButton=(id,cls)=>action('delete','Excluir sessão','trash-2',cls+' danger-text',id);
views.journal=()=>{
 const q=ctx.filter.sessions||'',list=inCampaign('session').filter(s=>fold(s.name+' '+s.summary+' '+s.body).includes(fold(q))).sort((a,b)=>b.date.localeCompare(a.date)||b.number-a.number);
 return head('Diário de sessões',action('new-session','Registrar sessão','plus','button primary'))+
 searchBox('journal-query','Pesquisar sessões…',q)+
 `<div class="journal-list">${list.length?list.map(s=>`<article class="panel journal-card">
 <div class="split"><span class="chip violet">Sessão ${h(s.number)}</span><small>${dateText(s.date,true)}</small></div>
 <h2><button data-act="open-record" data-id="${h(s.id)}">${h(s.name)}</button></h2><p>${h(s.summary)}</p>
 <div class="actions">${action('open-record','Abrir registro','book-open','text-btn',s.id)}${deleteSessionButton(s.id,'text-btn')}</div>
 </article>`).join(''):empty('book-open','Nenhuma sessão','Registre a data e os acontecimentos da sua mesa.')}</div>`
};
hooks.journal=()=>filterLive('#journal-query',v=>{ctx.filter.sessions=v;ctx.content()});
const allowed=new Set('P BR H1 H2 H3 H4 H5 H6 B STRONG EM I S DEL UL OL LI INPUT BLOCKQUOTE HR TABLE THEAD TBODY TR TH TD IMG A PRE CODE DETAILS SUMMARY DIV SPAN'.split(' '));
function safeURL(str){return /^(https?:\/\/|mailto:|attachment:[\w-]+$)/i.test(str||'')}
function sanitized(html){const t=document.createElement('template');t.innerHTML=html;const clean=p=>{for(const e of [...p.children]){if(['SCRIPT','STYLE','IFRAME','OBJECT','SVG'].includes(e.tagName)){e.remove();continue}clean(e);if(!allowed.has(e.tagName)){e.replaceWith(...e.childNodes);continue}
 const url=e.getAttribute(e.tagName==='IMG'?'src':'href'),alt=e.getAttribute('alt')||'',checked=e.hasAttribute('checked'),task=e.tagName==='INPUT'&&e.type==='checkbox';for(const a of [...e.attributes])e.removeAttribute(a.name);
 if(e.tagName==='INPUT'){if(!task){e.remove();continue}e.type='checkbox';e.checked=checked;e.toggleAttribute('checked',checked);e.setAttribute('aria-label','Marcar tarefa')}
 if(e.tagName==='A'&&safeURL(url)&&!url.startsWith('attachment:')){e.href=url;e.target='_blank';e.rel='noopener noreferrer'}
 if(e.tagName==='IMG'){if(url?.startsWith('attachment:'))e.dataset.asset=url.slice(11);else if(/^https?:\/\//.test(url))e.src=url;else{e.remove();continue}e.alt=alt}
 }};clean(t.content);return t}
function embed(type,id){const r=get(id);if(!r)return `<span class="missing-embed">Registro removido</span>`;
 const tag=`data-embed="${h(type)}" data-ref="${h(id)}" contenteditable="false"`;
 if(type==='map'&&isBoard(r)){
  return '<section class="embed map-embed" '+tag+'><div class="embed-head">'+ic('map')+'<strong>'+h(r.name)+'</strong>'+action('open-record','Abrir mapa','maximize-2','text-btn',id)+'</div>'+boardPreview(r,true)+'</section>';
 }
 if(type==='map'){const pins=all('marker',r.cid).filter(m=>m.mapId===id&&get(m.layer)?.visible!==false);return `<section class="embed map-embed" ${tag}><div class="embed-head">${ic('map')}<strong>${h(r.name)}</strong>${action('open-record','Abrir mapa','maximize-2','text-btn',id)}</div><div class="embed-map-frame"><div class="embed-image-wrap">${img(r.image,'embedded-map',r.name)}${pins.map(p=>`<button type="button" class="mini-pin" style="left:${Number(p.x)*100}%;top:${Number(p.y)*100}%" title="${h(p.name)}" data-act="embedded-pin" data-id="${p.id}">${ic('map-pin',17)}</button>`).join('')}</div></div></section>`}
 if(type==='adversary'){const d=advData(r);return `<details class="embed" ${tag}><summary>${ic('skull')}<strong>${h(r.name)}</strong><small>Patamar ${h(r.tier||'—')} · ${h(r.role||'—')}</small></summary><div class="embed-details"><p>Dificuldade ${h(r.difficulty||'—')} · PV ${h(r.hp||'—')} · PS ${h(r.stress||'—')}</p>${attacksFor(d).map(a=>`<p>${h(a.name)} · ${h(damageExpression(a))}</p>`).join('')}${d.features.map(f=>`<p><b>${h(f.name)}</b> · ${h(f.text)}</p>`).join('')}${action('open-record','Ver ficha','external-link','text-btn',id)}</div></details>`}
 const combat=all('combat',r.cid).find(c=>c.encounterId===id);const listing=new Map();if(combat){for(const i of all('instance',r.cid).filter(x=>x.combatId===combat.id)){const name=i.sheet?.name||'Adversário';listing.set(name,(listing.get(name)||0)+1)}}else for(const m of all('member',r.cid).filter(x=>x.encounterId===id)){const name=get(m.adversaryId)?.name||'Adversário';listing.set(name,(listing.get(name)||0)+m.count)}
 return `<section class="embed encounter-embed" ${tag}><div class="embed-head">${namedIcon('swords','amber')}<div><small>ENCONTRO</small><strong>${h(r.name)}</strong></div><span class="chip">${stateName(id)}</span></div><p>${[...listing].map(([n,c])=>h(n)+' × '+c).join(' · ')||'Sem adversários'}</p>${action('start-encounter',stateName(id)==='Preparado'?'Iniciar combate':'Retomar combate','play','button primary',id)} ${action('edit-encounter','Preparar encontro','pencil','text-btn',id)}</section>`
}
function renderMD(md,cid){
 const t=sanitized(marked.parse(resolveText(md,cid)||'',{gfm:true,breaks:true}));const walker=document.createTreeWalker(t.content,NodeFilter.SHOW_TEXT),nodes=[];while(walker.nextNode())nodes.push(walker.currentNode);
 for(const node of nodes){if(node.parentElement?.closest('code,pre,a'))continue;const text=node.textContent,rx=/\[\[([^\]\n|]+)(?:\|@([\w-]+))?\]\]|!\{(map|adversary|encounter):([\w-]+)\}/g;const list=[...text.matchAll(rx)];if(!list.length)continue;const fragment=document.createDocumentFragment();let pos=0;
 for(const m of list){fragment.append(text.slice(pos,m.index));const s=document.createElement('template');if(m[3])s.innerHTML=embed(m[3],m[4]);else{const n=get(m[2]);s.innerHTML=n?`<a class="wiki" href="#" contenteditable="false" data-ref="${h(n.id)}" data-act="open-record" data-id="${h(n.id)}">${h(n.name)}</a>`:`<span class="unresolved">${h(m[0])}</span>`}fragment.append(s.content);pos=m.index+m[0].length}fragment.append(text.slice(pos));node.replaceWith(fragment)}
 return t.innerHTML
}
function mdFrom(node){
 if(node.nodeType===3)return node.textContent.replace(/\u00a0/g,' ');if(node.nodeType!==1)return '';
 const tag=node.tagName;if(node.dataset.embed)return `\n\n!{${node.dataset.embed}:${node.dataset.ref}}\n\n`;if(node.dataset.ref)return `[[${get(node.dataset.ref)?.name||node.textContent}|@${node.dataset.ref}]]`;
 const children=()=>[...node.childNodes].map(mdFrom).join('');const v=children();
 if(/^H[1-6]$/.test(tag))return '\n\n'+'#'.repeat(Number(tag[1]))+' '+v.trim()+'\n\n';
 if(tag==='P'||tag==='DIV')return '\n\n'+v.trim()+'\n\n';if(tag==='BR')return '\n';
 if(tag==='STRONG'||tag==='B')return '**'+v+'**';if(tag==='I'||tag==='EM')return '*'+v+'*';if(tag==='S'||tag==='DEL')return '~~'+v+'~~';
 if(tag==='UL'||tag==='OL')return '\n\n'+[...node.children].map((li,i)=>(tag==='UL'?'- ':(i+1)+'. ')+[...li.childNodes].map(mdFrom).join('').trim().replace(/\n\n+/g,'\n').replace(/\n/g,'\n  ')).join('\n')+'\n\n';
 if(tag==='INPUT')return node.checked?'[x] ':'[ ] ';if(tag==='BLOCKQUOTE')return '\n\n'+v.trim().split('\n').map(x=>'> '+x).join('\n')+'\n\n';if(tag==='HR')return '\n\n---\n\n';
 if(tag==='A')return '['+v+']('+node.getAttribute('href')+')';if(tag==='IMG')return '!['+(node.alt||'Imagem')+']('+(node.dataset.asset?'attachment:'+node.dataset.asset:node.src)+')';
 if(tag==='CODE'&&node.parentElement.tagName!=='PRE')return '`'+v+'`';if(tag==='PRE')return '\n\n```\n'+v+'\n```\n\n';
 if(tag==='DETAILS'){const title=node.querySelector('summary')?.textContent||'Detalhes';return '\n\n<details><summary>'+h(title)+'</summary>\n\n'+[...node.childNodes].filter(n=>n.nodeName!=='SUMMARY').map(mdFrom).join('').trim()+'\n\n</details>\n\n'}
 if(tag==='TABLE'){const rows=[...node.rows].map(r=>[...r.cells].map(c=>[...c.childNodes].map(mdFrom).join('').trim().replace(/\|/g,'\\|').replace(/\n/g,' ')));if(!rows.length)return '';const count=Math.max(...rows.map(r=>r.length));rows.splice(1,0,Array(count).fill('---'));return '\n\n'+rows.map(r=>'| '+r.join(' | ')+' |').join('\n')+'\n\n'}
 return v
}
const mode=id=>ctx.moduleState['mode-'+id]||'visual';
function publicMD(r,exporting=false){
 const names=new Map();
 for(const note of all('note',r.cid)){const k=fold(note.name);names.set(k,(names.get(k)||0)+1)}
 return (r.body||'').replace(/\[\[([^\]\n|]+)\|@([\w-]+)\]\]/g,(match,oldName,id)=>{
  const linked=get(id),name=linked?.name||oldName;
  if(names.get(fold(name))>1){
   if(!exporting)return '[['+name+'|@'+id+']]';
   if(linked?.parent)return '[['+trail(linked.parent).split(' / ').join('/')+'/'+name+'|'+name+']]';
  }
  return '[['+name+']]';
 }).replace(/!\{(map|adversary|encounter):([\w-]+)\}/g,(match,type,id)=>exporting?'[['+(get(id)?.name||'Registro removido')+']]':match);
}
const tools=[['bold','Negrito','bold'],['italic','Itálico','italic'],['strike','Riscado','strikethrough'],['heading','Título','heading-2'],['ul','Lista','list'],['task','Tarefas','list-checks'],['quote','Citação','quote'],['link','Link interno','link-2'],['image','Imagem','image'],['commands','Mais elementos','circle-plus']];
function editorView(id){const r=get(id),ses=r.type==='session';const links=inCampaign('link').filter(l=>l.to===id).map(l=>get(l.from)).filter(Boolean);
 const recordActions=ses?action('edit-session','Editar registro','pencil','button',id)+deleteSessionButton(id,'button'):iconBtn('tree-menu','Opções da nota','ellipsis',id);
 return head(r.name,action('writing-focus',ctx.writingFocus?'Sair do foco':'Modo de foco',ctx.writingFocus?'minimize-2':'maximize-2','button')+recordActions)+
 `<div class="doc-meta">${ses?`${ic('book-open',15)} Sessão ${h(r.number)} · ${dateText(r.date,true)}`:`${folderIcon(get(r.parent),false,15)} ${h(trail(r.parent)||'Raiz da campanha')}`}</div>${ses&&r.summary?`<div class="session-intro"><strong>Resumo</strong><p>${h(r.summary)}</p></div>`:''}
 <section class="writer"><div class="editor-bar"><div class="editor-tools">${tools.map(([a,title,icon])=>iconBtn('edit-command',title,icon,a)).join('')}</div><button class="mode-btn" data-act="editor-mode" data-id="${r.id}" title="Alternar editor">${ic(mode(id)==='visual'?'code-2':'pen-line',15)} ${mode(id)==='visual'?'Markdown':'Visual'}</button></div>${mode(id)==='visual'?`<article id="editor" class="prose" role="textbox" aria-label="Conteúdo da ${ses?'sessão':'nota'}" aria-multiline="true" contenteditable="true" data-placeholder="Escreva aqui ou digite / para inserir um bloco…">${renderMD(r.body,r.cid)}</article>`:`<textarea id="source-editor" aria-label="Fonte Markdown" spellcheck="false" placeholder="Escreva em Markdown…">${h(publicMD(r))}</textarea>`}</section>
 <details class="backlinks"><summary>${ic('link-2',17)} Referências a esta ${ses?'sessão':'nota'} <small>${links.length}</small></summary>${!ses?action('local-graph','Grafo local','waypoints','text-btn',id):''}${links.length?links.map(n=>action('open-record',n.name,'file-text','ref-chip',n.id)).join(''):'<p class="hint">Nenhuma referência recebida.</p>'}</details>`
}
views.note=editorView;views.session=editorView;
let savedRange=null,prefix='',savedDoc=null;
const editor=()=>$('#editor')||$('#source-editor');
const readBody=()=>$('#source-editor')?.value??[...($('#editor')?.childNodes||[])].map(mdFrom).join('').replace(/\n{3,}/g,'\n\n').trim();
function writeDoc(){const r=get(tab().id);if(r&&editor())saveDoc(r,readBody()).catch(fail)}
function keepRange(){const s=getSelection();if(s?.rangeCount&&$('#editor')?.contains(s.anchorNode)){savedRange=s.getRangeAt(0).cloneRange();savedDoc=tab().id}}
function beforeCursor(){const ed=editor();if(!ed)return '';if(ed.tagName==='TEXTAREA')return ed.value.slice(0,ed.selectionStart);const sel=getSelection();return sel?.anchorNode?.nodeType===3?sel.anchorNode.textContent.slice(0,sel.anchorOffset):''}
function insert(md,remove=0){
 const ed=editor();if(!ed)return;ed.focus();if(ed.tagName==='TEXTAREA'){ed.setRangeText(md,Math.max(0,ed.selectionStart-remove),ed.selectionEnd,'end');writeDoc();return}
 const s=getSelection();if(savedRange&&savedDoc===tab().id&&ed.contains(savedRange.commonAncestorContainer)){s.removeAllRanges();s.addRange(savedRange)}
 if(!s.rangeCount||!ed.contains(s.anchorNode)){const range=document.createRange();range.selectNodeContents(ed);range.collapse(false);s.removeAllRanges();s.addRange(range)}
 const r=s.getRangeAt(0);if(remove&&r.startContainer.nodeType===3)r.setStart(r.startContainer,Math.max(0,r.startOffset-remove));r.deleteContents();
 const tmp=document.createElement('template');tmp.innerHTML=renderMD(md,ctx.cid);let f=tmp.content;if(f.children.length===1&&f.firstElementChild?.tagName==='P'){const frag=document.createDocumentFragment();frag.append(...f.firstElementChild.childNodes);f=frag}const end=document.createTextNode(' ');f.append(end);r.insertNode(f);r.setStartAfter(end);r.collapse(true);s.removeAllRanges();s.addRange(r);keepRange();hydrate(ed);writeDoc()
}
const commands=[['heading','Título','heading-2'],['ul','Lista com marcadores','list'],['ol','Lista numerada','list-ordered'],['task','Lista de tarefas','list-checks'],['image','Imagem de arquivo','image'],['table','Tabela','table-2'],['quote','Citação','quote'],['divider','Divisor','minus'],['details','Bloco recolhível','list-collapse'],['link','Link para nota','link-2'],['external','Link externo','external-link'],['map','Mapa interativo','map'],['adversary','Ficha de adversário','skull'],['encounter','Encontro de combate','swords']];
function caretMenu(list){const ed=editor();const s=getSelection();const r=(ed.tagName!=='TEXTAREA'&&s?.rangeCount?s.getRangeAt(0).getBoundingClientRect():ed.getBoundingClientRect());return pop(ed,list,{x:r.left||ed.getBoundingClientRect().left+20,y:(r.bottom||ed.getBoundingClientRect().top)+5})}
function inlineMenu(){keepRange();const prev=beforeCursor(),wiki=prev.match(/\[\[([^\]\n[]{0,90})$/),slash=prev.match(/(?:^|\s)(\/[^\s/]{0,22})$/);if(wiki){prefix=wiki[0];const candidates=notesByName().filter(n=>fold(n.name).includes(fold(wiki[1]))).slice(0,9);const p=caretMenu('<div class="menu-title">Vincular nota</div>'+candidates.map(n=>item('insert-wiki',n.name,'file-text',n.id)).join('')+(candidates.length?'':'<div class="hint">Nenhuma nota encontrada.</div>'));p.onmousedown=e=>e.preventDefault()}
 else if(slash){prefix=slash[1];const q=fold(prefix.slice(1));const p=caretMenu(commands.filter(c=>fold(c[1]).includes(q)).map(([a,n,i])=>item('edit-command',n,i,a)).join('')||'<div class="hint">Nenhum comando.</div>');p.onmousedown=e=>e.preventDefault()}else{prefix='';dismissMenu()}}
on('insert-wiki',id=>{const n=get(id);insert('[['+n.name+'|@'+id+']]',prefix.length);prefix='';dismissMenu()});
function chooseResource(kind,n){const list=kind==='adversary'?all('adversary'):inCampaign(kind==='link'?'note':kind);
 const title={link:'Vincular nota',map:'Inserir mapa',adversary:'Inserir ficha de adversário',encounter:'Inserir encontro'}[kind];
 modal({title,body:select('Selecionar registro','id','',options(list,'Escolha um registro'),kind!=='encounter')+(kind==='encounter'?field('Ou criar um encontro','newName','',{placeholder:'Nome do novo encontro'}):'')+(!list.length&&kind!=='encounter'?'<p class="hint">Cadastre um registro no módulo correspondente.</p>':''),submit:'Inserir',onSubmit:async d=>{let id=d.id;if(kind==='encounter'&&d.newName?.trim()){const e=make('encounter',{cid:ctx.cid,name:d.newName.trim(),noteId:get(tab().id)?.type==='note'?tab().id:null});await put(e);id=e.id}if(!id)throw Error('Selecione um registro.');const r=get(id);insert(kind==='link'?'[['+r.name+'|@'+id+']]':'\n\n!{'+kind+':'+id+'}\n\n',n);toast('Referência inserida.')}})
}
on('edit-command',(id,el)=>{keepRange();let n=prefix.length;prefix='';if(id==='commands'){const p=pop(el,commands.map(([a,n,i])=>item('edit-command',n,i,a)).join(''));p.onmousedown=e=>e.preventDefault();return}
 if(['link','map','encounter','adversary'].includes(id)){chooseResource(id,n);return}
 if(id==='image'){const cid=ctx.cid;filePick('image/png,image/jpeg,image/webp,image/gif,image/avif',async file=>{const aid=await storeImage(file,cid);insert('!['+file.name.replace(/[\[\]]/g,'')+'](attachment:'+aid+')',n)});return}
 if(id==='external'){modal({title:'Inserir link externo',body:field('Texto','label','',{required:true})+field('Endereço','url','',{type:'url',required:true}),submit:'Inserir',onSubmit:d=>{if(!/^https?:\/\//i.test(d.url))throw Error('Use um endereço HTTP ou HTTPS.');insert('['+d.label+']('+d.url+')',n)}});return}
 const ed=editor();if(!ed)return;const selected=ed.tagName==='TEXTAREA'?ed.value.slice(ed.selectionStart,ed.selectionEnd):savedRange?.toString()||'';
 if(['bold','italic','strike'].includes(id)&&ed.tagName!=='TEXTAREA'){ed.focus();if(savedRange&&ed.contains(savedRange.commonAncestorContainer)){getSelection().removeAllRanges();getSelection().addRange(savedRange)}document.execCommand({bold:'bold',italic:'italic',strike:'strikeThrough'}[id],false);writeDoc();return}
 const a=selected||'Texto';const snippets={bold:'**'+a+'**',italic:'*'+a+'*',strike:'~~'+a+'~~',heading:'## '+(selected||'Título'),ul:'- '+(selected||'Item'),ol:'1. '+(selected||'Item'),task:'- [ ] '+(selected||'Tarefa'),table:'| Coluna 1 | Coluna 2 |\n| --- | --- |\n| Valor | Valor |',quote:'> '+(selected||'Citação'),divider:'\n\n---\n\n',details:'<details><summary>Detalhes</summary>\n\n'+(selected||'Conteúdo')+'\n\n</details>'};insert(snippets[id]||'',n)
});
on('editor-mode',id=>{writeDoc();ctx.moduleState['mode-'+id]=mode(id)==='visual'?'source':'visual';ctx.content()});
function finishWikiLink(ed){
 if(ed.tagName==='TEXTAREA')return;
 const selection=getSelection(),node=selection?.anchorNode;
 if(!selection?.isCollapsed||node?.nodeType!==Node.TEXT_NODE||!ed.contains(node)||node.parentElement?.closest('pre,code,a,[contenteditable=false]'))return;
 const end=selection.anchorOffset,match=node.textContent.slice(0,end).match(/\[\[([^\]\n|]+)\]\]$/);
 if(!match)return;
 const target=notesByName().find(n=>fold(n.name)===fold(match[1].trim()));
 if(!target)return;
 const link=document.createElement('a');
 link.href='#';link.className='wiki';link.contentEditable='false';link.textContent=target.name;
 link.dataset.act='open-record';link.dataset.ref=target.id;link.dataset.id=target.id;
 const range=document.createRange();
 range.setStart(node,end-match[0].length);range.setEnd(node,end);range.deleteContents();range.insertNode(link);
 range.setStartAfter(link);range.collapse(true);selection.removeAllRanges();selection.addRange(range);
}
function bindEditor(id){savedRange=null;savedDoc=id;prefix='';const ed=editor();if(!ed)return;ed.oninput=()=>{finishWikiLink(ed);writeDoc();inlineMenu()};ed.onkeyup=e=>{if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End'].includes(e.key))keepRange()};ed.onmouseup=keepRange;
 ed.onchange=e=>{if(e.target.type==='checkbox')writeDoc()};ed.onkeydown=e=>{const p=$('.pop-menu');if(p&&e.key==='Enter'&&!e.shiftKey){const first=$('button',p);if(first){e.preventDefault();first.click()}}};
 const transfer=async e=>{const data=e.clipboardData||e.dataTransfer;const files=[...(data?.files||[])].filter(f=>f.type.startsWith('image/'));if(files.length){e.preventDefault();keepRange();for(const f of files){const a=await storeImage(f,ctx.cid);insert('!['+f.name.replace(/[\[\]]/g,'')+'](attachment:'+a+')')}return}
 if(e.type==='paste'&&ed.tagName!=='TEXTAREA'){e.preventDefault();document.execCommand('insertText',false,data.getData('text/plain'));writeDoc()}};ed.onpaste=e=>transfer(e).catch(fail);ed.ondrop=e=>transfer(e).catch(fail);ed.ondragover=e=>{if(e.dataTransfer.types.includes('Files'))e.preventDefault()};
 $$('.editor-tools button').forEach(b=>b.onmousedown=e=>{e.preventDefault();keepRange()});
}
hooks.note=bindEditor;hooks.session=bindEditor;
export const exportMarkdown=r=>'# '+r.name+'\n\n'+publicMD(r,true)+'\n';
on('export-note',id=>{const r=get(id);const assets=refIds(r.body).filter(k=>get(k)?.type==='attachment');if(assets.length){run('export-note-assets',id);return}download(r.name.replace(/[\\/]/g,'-')+'.md',exportMarkdown(r),'text/markdown;charset=utf-8');toast('Nota exportada.')});
