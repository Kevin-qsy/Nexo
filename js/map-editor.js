import {all,get,put,change,fold} from './store.js';
import {$,$$,ctx,tab,on,run,open,h,ic,head,action,iconBtn,field,select,options,modal,confirm,toast,pop,item,hydrate,fail,searchBox} from './ui.js';
import {categories,symbols,findSymbols,symbolIcon} from './map-symbols.js';
import {CELL,isBoard,defaultCamera,clamp,color,roadStyles,mapItems,layerList,makeBoard,makeSymbol,makeRoad,cloneElement,MapHistory,screenToWorld,zoomAround,centerCamera,boundsOf} from './map-model.js';
import {svgKey,defs,gridRect,objectSVG,strokeData} from './map-render.js';

const sessions=()=>ctx.moduleState.boards??=new Map();
function state(map){
 if(!sessions().has(map.id))sessions().set(map.id,{
  camera:{...defaultCamera(),...map.camera},tool:'select',chosen:'forest',selected:null,props:false,
  query:'',category:'',history:new MapHistory(),road:{style:'main',color:roadStyles.main.color,width:roadStyles.main.width}
 });
 return sessions().get(map.id);
}
const current=()=>{const m=get(tab().id);return isBoard(m)?m:null};
let mounted;
const active=()=>mounted?.canvas.isConnected&&current()?.id===mounted.map.id?mounted:null;

export function boardForm(id){
 if(!ctx.cid){run('new-campaign');return}
 const old=id?get(id):null;
 modal({title:old?'Editar mapa':'Criar mapa',body:field('Nome do mapa','name',old?.name||'',{required:true,placeholder:'Nome da região ou localidade'})+
  field('Descrição','description',old?.description||'',{area:true})+(!old?'<p class="hint">O mapa começa com uma grade quadrada. Você pode expandir o desenho em qualquer direção.</p>':''),
  submit:old?'Salvar':'Criar mapa',onSubmit:async d=>{
   const name=d.name.trim();if(!name)throw Error('Informe o nome do mapa.');
   if(old){await put({...get(old.id),name,description:d.description});open('map',old.id);return}
   const {map,layer}=makeBoard(ctx.cid,name,d.description);
   await change({put:[map,layer]});if(innerWidth>750)ctx.explorer=true;open('map',map.id);toast('Mapa criado.');
  }});
}
on('create-board',()=>boardForm());
export function boardPalette(map){
 const s=state(map);
 return '<div class="explorer-title"><strong>Biblioteca de ícones</strong>'+iconBtn('explorer','Recolher biblioteca','panel-left-close')+'</div>'+
  searchBox('atlas-search','Pesquisar ícones…',s.query)+
  '<label class="atlas-category"><span class="atlas-sr">Categoria de ícones</span><select id="atlas-category"><option value="">Todas as categorias</option>'+
  categories.map(g=>'<option'+(s.category===g.name?' selected':'')+'>'+h(g.name)+'</option>').join('')+'</select></label>'+
  '<div id="atlas-symbols" class="atlas-symbols">'+paletteResults(s)+'</div>';
}
function paletteResults(s){
 const result=findSymbols(s.query,s.category);
 return result.map(g=>'<section class="atlas-category-group" style="--category-ink:'+g.color+'"><h3><i></i>'+h(g.name)+'</h3><div class="atlas-icon-grid">'+
  g.items.map(a=>'<button type="button" data-act="atlas-symbol" data-id="'+a.id+'" draggable="true" title="'+h(a.title)+'" aria-pressed="'+(s.tool==='place'&&s.chosen===a.id)+'">'+
   symbolIcon(a.id,25)+'<span>'+h(a.title)+'</span></button>').join('')+'</div></section>').join('')||
  '<p class="hint">Nenhum ícone corresponde à busca.</p>';
}
function refreshPalette(s){const box=$('#atlas-symbols');if(box)box.innerHTML=paletteResults(s)}
function bindPalette(s){
 const search=$('#atlas-search'),category=$('#atlas-category'),box=$('#atlas-symbols');
 if(!search||!category||!box)return;
 search.oninput=()=>{s.query=search.value;refreshPalette(s)};category.onchange=()=>{s.category=category.value;refreshPalette(s)};
 box.ondragstart=e=>{const b=e.target.closest('[data-act="atlas-symbol"]');if(b){e.dataTransfer.setData('application/x-nexo-symbol',b.dataset.id);e.dataTransfer.effectAllowed='copy'}};
}
const tools=[
 ['select','Selecionar','mouse-pointer-2'],['pan','Mover câmera','hand'],['palette','Inserir ícone','shapes'],['draw','Desenhar caminho','route'],
 ['undo','Desfazer','undo-2'],['redo','Refazer','redo-2'],['delete','Excluir elemento','trash-2']
];
const toolButton=([key,title,icon])=>'<button type="button" data-board-tool="'+key+'" aria-label="'+title+'" title="'+title+'">'+ic(icon,16)+'<span>'+title+'</span></button>';
export function boardView(map){
 const prefix=svgKey();
 return head(map.name,action('map-layers','Camadas','layers-3','button',map.id)+iconBtn('map-menu','Opções do mapa','ellipsis',map.id))+
  '<section class="atlas-editor" id="atlas-editor" data-map="'+h(map.id)+'"><div class="atlas-tools" role="toolbar" aria-label="Ferramentas do mapa">'+tools.map(toolButton).join('')+
  '<div class="atlas-tools-end">'+toolButton(['grid','Exibir grade','grid-2x2'])+toolButton(['properties','Propriedades','panel-right'])+'</div></div>'+
  '<div class="atlas-layout"><div class="atlas-stage"><svg id="atlas-canvas" role="group" tabindex="0" aria-label="Área de edição do mapa" data-prefix="'+prefix+'" preserveAspectRatio="none">'+
  defs(prefix)+gridRect(prefix,map.gridVisible!==false,[-350,-250,700,500])+'<g class="atlas-world"></g><path class="atlas-draft" fill="none" stroke-linejoin="round" stroke-linecap="round" pointer-events="none"/></svg>'+
  '<div class="atlas-nav" role="group" aria-label="Navegação do mapa">'+toolButton(['out','Afastar','minus'])+'<output id="atlas-zoom">100%</output>'+toolButton(['in','Aproximar','plus'])+
  toolButton(['fit','Centralizar mapa','scan'])+toolButton(['full','Tela cheia','maximize'])+'</div></div><aside id="atlas-inspector" class="atlas-inspector" aria-label="Propriedades do mapa" hidden></aside></div>'+
  '<div class="atlas-status"><span id="atlas-hint"></span><span id="atlas-count"></span></div></section>';
}
function inspectorContent(m,s,selected){
 const top='<div class="atlas-inspector-title"><strong>'+(!selected&&s.tool==='draw'?'Traçado':'Propriedades')+'</strong>'+toolButton(['properties','Recolher propriedades','panel-right-close'])+'</div>';
 const road=selected?.type==='road'||(!selected&&s.tool==='draw');
 const value=selected||(road?s.road:null);
 if(!value)return top+'<p class="hint">Selecione um elemento no mapa para editar suas propriedades.</p>';
 const form=selected?field('Nome','name',value.name,{required:true})+field('Descrição','description',value.description||'',{area:true,rows:2}):'';
 const styleOption=Object.entries(roadStyles).map(([id,d])=>[id,d.name]);
 const appearance=road?select('Estilo do caminho','style',value.style,styleOption)+
  '<div class="atlas-field-pair">'+field('Espessura','width',value.width,{type:'number',min:1,max:60})+field('Cor','color',color(value.color),{type:'color'})+'</div>':
  '<div class="atlas-selected-symbol" style="color:'+color(value.color)+'">'+symbolIcon(value.icon,28)+'<span>'+h(symbols.get(value.icon)?.title)+'</span></div>'+
  '<div class="atlas-field-pair">'+field('Tamanho','size',value.size,{type:'number',min:8,max:512})+field('Rotação (°)','angle',value.angle??0,{type:'number',min:-360,max:360})+'</div>'+field('Cor','color',color(value.color),{type:'color'});
 let relations='';
 if(selected){
  relations=select('Camada','layer',value.layer,options(layerList(m),'Sem camada'))+
   select('Nota vinculada','noteId',value.noteId,options(all('note',m.cid)))+
   (value.noteId?action('open-record','Abrir nota vinculada','file-text','text-btn',value.noteId):action('note-from-pin','Criar nota vinculada','file-plus','text-btn',value.id))+
   select('Submapa','submap',value.submap,options(all('map',m.cid).filter(a=>a.id!==m.id)))+
   (value.submap?action('open-record','Abrir submapa','map','text-btn',value.submap):'')+
   '<div class="atlas-item-actions">'+toolButton(['front','Trazer para frente','bring-to-front'])+toolButton(['back','Enviar para trás','send-to-back'])+
   toolButton(['duplicate','Duplicar elemento','copy'])+toolButton(['delete','Excluir elemento','trash-2'])+(road?toolButton(['redraw','Redesenhar traçado','pen-line']):'')+'</div>';
 }
 return top+'<div class="atlas-fields" data-record="'+h(selected?.id||'')+'">'+appearance+form+relations+'</div>';
}

function svgNode(text){
 const wrap=document.createElementNS('http://www.w3.org/2000/svg','svg');wrap.innerHTML=text;return wrap.firstElementChild;
}
const boxes=new WeakMap();
function extent(r){if(!boxes.has(r))boxes.set(r,boundsOf([r]));return boxes.get(r)}
const sameBounds=(a,b)=>a.left<=b.right&&a.right>=b.left&&a.top<=b.bottom&&a.bottom>=b.top;
const safeLayer=map=>layerList(map).find(l=>l.visible!==false)?.id||null;
const cameraTimers=new Map();
function saveCamera(map,s,later=false){
 clearTimeout(cameraTimers.get(map.id));
 const save=()=>{cameraTimers.delete(map.id);const live=get(map.id);if(live)put({...live,camera:{...s.camera}}).catch(fail)};
 if(later)cameraTimers.set(map.id,setTimeout(save,140));else save();
}
export function bindBoard(map){
 mounted?.cleanup();
 const s=state(map),canvas=$('#atlas-canvas'),world=$('.atlas-world',canvas),grid=$('.atlas-paper-grid',canvas),draft=$('.atlas-draft',canvas);
 const editor=$('#atlas-editor'),panel=$('#atlas-inspector'),prefix=canvas.dataset.prefix;
 let visible=[],items=[],gesture=null,animation=0,space=false,busyHistory=false;
 const cache=new Map();
 const size=()=>({w:Math.max(1,canvas.clientWidth),h:Math.max(1,canvas.clientHeight)});
 const point=e=>{const r=canvas.getBoundingClientRect();return {x:e.clientX-r.left,y:e.clientY-r.top}};
 const worldAt=e=>screenToWorld(s.camera,size(),point(e));
 const selected=()=>{const r=get(s.selected);return r?.mapId===map.id&&get(r.layer)?.visible!==false?r:null};
 function updateCamera(){
  const {w,h:height}=size(),z=s.camera.zoom,b=[s.camera.x-w/(2*z),s.camera.y-height/(2*z),w/z,height/z];
  canvas.setAttribute('viewBox',b.join(' '));['x','y','width','height'].forEach((k,i)=>grid.setAttribute(k,b[i]));
  grid.setAttribute('visibility',get(map.id)?.gridVisible===false?'hidden':'visible');
  grid.classList.toggle('far',z<.26);canvas.classList.toggle('zoomed-out',z<.42);
  $('#atlas-zoom').textContent=Math.round(z*100)+'%';
  if(visible.length>220)paintObjects();
 }
 function paintObjects(){
  const {w,h:height}=size(),z=s.camera.zoom,hw=w/(2*z),hh=height/(2*z),c=s.camera;
  const viewport={left:c.x-hw*1.4,right:c.x+hw*1.4,top:c.y-hh*1.4,bottom:c.y+hh*1.4};
  const needed=visible.length>220?visible.filter(r=>r.id===s.selected||sameBounds(extent(r),viewport)):visible;
  const ids=new Set(needed.map(r=>r.id));
  for(const [id,entry] of cache)if(!ids.has(id)){entry.el.remove();cache.delete(id)}
  let cursor=world.firstElementChild;
  for(const r of needed){
   let entry=cache.get(r.id);
   if(!entry||entry.row!==r){
    const el=svgNode(objectSVG(r,prefix,{interactive:true}));if(entry){if(cursor===entry.el)cursor=el;entry.el.replaceWith(el)}
    entry={el,row:r};cache.set(r.id,entry);
   }
   if(entry.el!==cursor)world.insertBefore(entry.el,cursor);
   entry.el.classList.toggle('selected',s.selected===r.id);entry.el.setAttribute('aria-pressed',String(s.selected===r.id));
   cursor=entry.el.nextElementSibling;
  }
 }
 function status(){
  const t=s.tool;
  canvas.dataset.tool=t;
  $('#atlas-hint').textContent={select:'Arraste um elemento para movê-lo ou o fundo para navegar.',pan:'Arraste para mover a câmera.',place:'Clique na grade para posicionar '+(symbols.get(s.chosen)?.title||'o ícone')+'.',draw:'Pressione e arraste para desenhar o caminho.',redraw:'Arraste para substituir o traçado. Esc cancela.'}[t];
  $('#atlas-count').textContent=items.length+(items.length===1?' elemento':' elementos');
  for(const b of $$('[data-board-tool]',editor)){
   const k=b.dataset.boardTool;
   if(['select','pan','draw','palette','grid','properties'].includes(k))b.setAttribute('aria-pressed',String(k===t||(k==='palette'&&t==='place')||(k==='grid'&&get(map.id)?.gridVisible!==false)||(k==='properties'&&s.props)));
   if(['undo','redo','delete','duplicate','front','back'].includes(k))b.disabled=k==='undo'?!s.history.past.length:k==='redo'?!s.history.future.length:!selected();
  }
 }
 function properties(){const chosen=selected();panel.hidden=!s.props;if(s.props){panel.innerHTML=inspectorContent(map,s,chosen);hydrate(panel)}status()}
 function sync(panelToo=true){
  if(!canvas.isConnected)return;
  items=mapItems(map);visible=items.filter(r=>get(r.layer)?.visible!==false);
  if(s.selected&&!selected())s.selected=null;
  updateCamera();paintObjects();if(panelToo)properties();else status();
 }
 async function commit(id,next,panels=true){
  try{await s.history.perform(id,next);sync(panels)}catch(error){sync();fail(error)}
 }
 function choose(id){
  s.selected=id||null;if(id)s.props=true;
  paintObjects();properties();
 }
 function setTool(t){
  s.tool=t;
  if(t==='draw'){s.selected=null;s.props=true}
  if(t==='place'){s.selected=null;s.props=false}
  refreshPalette(s);paintObjects();properties();
 }
 async function stamp(icon,p){
  const r=makeSymbol(map,icon,p,safeLayer(map));s.selected=r.id;s.tool='select';s.props=true;
  await commit(r.id,r);refreshPalette(s);
 }
 function erase(){
  const r=selected();if(!r)return;
  confirm('Excluir “'+r.name+'”?','O elemento será retirado deste mapa. Use Desfazer para recuperá-lo.',async()=>{s.selected=null;await commit(r.id,null)});
 }
 async function step(redo){
  if(busyHistory)return;busyHistory=true;
  try{await s.history.step(redo);sync()}catch(error){fail(error)}finally{busyHistory=false}
 }
 function operate(k){
  saveEditing();const r=selected();
  if(['select','pan','draw'].includes(k)){setTool(k);return}
  switch(k){
  case 'palette':
   if(!ctx.explorer){ctx.explorer=true;ctx.persist();ctx.render()}else $('#atlas-search')?.focus();
   break;
  case 'properties':s.props=!s.props;properties();break;
  case 'grid':commit(map.id,{...get(map.id),gridVisible:get(map.id).gridVisible===false},false);break;
  case 'undo':step(false);break;
  case 'redo':step(true);break;
  case 'duplicate':if(r){const copy=cloneElement(map,r,s.camera.zoom);s.selected=copy.id;commit(copy.id,copy)}break;
  case 'delete':erase();break;
  case 'redraw':if(r?.type==='road'){s.props=false;setTool('redraw')}break;
  case 'front':case 'back':
   if(r){const edge=k==='front'?(items.at(-1)?.order||0)+1:(items[0]?.order||0)-1;commit(r.id,{...r,order:edge})}break;
  case 'fit':s.camera=centerCamera(visible,size());updateCamera();saveCamera(map,s);break;
  case 'in':case 'out':{const v=size();s.camera=zoomAround(s.camera,v,{x:v.w/2,y:v.h/2},k==='in'?1.25:.8);updateCamera();saveCamera(map,s);break}
  case 'full':(document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()).catch(fail);break;
  }
 }
 editor.onclick=e=>{const b=e.target.closest('[data-board-tool]');if(b&&!b.disabled)operate(b.dataset.boardTool)};
 function editField(input){
  const k=input.name;if(!k)return;
  const r=selected();
  if(input.closest('.atlas-fields')?.dataset.record!==(r?.id||''))return;
  let v=input.value;
  if(['size','angle','width'].includes(k)){
   if(!v||!Number.isFinite(Number(v)))return;
   const limits={angle:[-360,360],size:[8,512],width:[1,60]}[k];v=clamp(Number(v),...limits);input.value=v;
  }
  if(!r&&s.tool==='draw'){
   if(k==='style'&&roadStyles[v]){s.road={style:v,width:roadStyles[v].width,color:roadStyles[v].color};properties()}
   else if(['width','color'].includes(k))s.road[k]=v;
   return;
  }
  if(!r||!['name','description','size','angle','color','width','style','layer','noteId','submap'].includes(k))return;
  if(k==='name'){v=v.trim();if(!v){input.value=r.name;return}}
  if(['layer','noteId','submap'].includes(k))v=v||null;
  if(r[k]===v)return;
  commit(r.id,{...r,[k]:v},['noteId','submap','layer'].includes(k));
 }
 let textTimer=null,editing=null;
 function saveEditing(){
  clearTimeout(textTimer);textTimer=null;
  if(editing){const {input,id}=editing;editing=null;if(id===s.selected)editField(input)}
 }
 const autosaveFields=new Set(['name','description','size','angle','width','color']);
 panel.oninput=e=>{
  const input=e.target;if(!autosaveFields.has(input.name))return;
  if(editing&&editing.input!==input)saveEditing();
  clearTimeout(textTimer);editing={input,id:s.selected};textTimer=setTimeout(saveEditing,260);
 };
 panel.onfocusout=e=>{if(autosaveFields.has(e.target.name)){saveEditing();editField(e.target)}};
 panel.onchange=e=>{saveEditing();editField(e.target)};
 panel.onkeydown=e=>{if(e.key==='Enter'&&e.target.tagName==='INPUT'){e.preventDefault();e.target.blur()}};
 const pathPoint=(p)=>[p.x,p.y];
 function sample(p){
  const a=gesture.points,last=a.at(-1);if(!last||Math.hypot(p.x-last[0],p.y-last[1])>1/s.camera.zoom)a.push(pathPoint(p));
 }
 function previewGesture(){
  animation=0;if(!gesture)return;
  if(gesture.kind==='draw')draft.setAttribute('d',strokeData(gesture.points));
  else if(gesture.kind==='pan')updateCamera();
  else if(gesture.preview){
   const {original,preview}=gesture,el=cache.get(original.id)?.el;if(!el)return;
   if(gesture.kind==='move')el.setAttribute('transform','translate('+preview.x+' '+preview.y+')');
   else{const next=svgNode(objectSVG(preview,prefix,{selected:true,interactive:true}));el.replaceWith(next);cache.set(original.id,{el:next,row:null})}
  }
 }
 function frame(){if(!animation)animation=requestAnimationFrame(previewGesture)}
 function cancel(){
  if(!gesture)return false;
  if(gesture.kind==='pan')s.camera=gesture.camera;
  if(canvas.hasPointerCapture?.(gesture.pointer))canvas.releasePointerCapture(gesture.pointer);
  gesture=null;draft.removeAttribute('d');canvas.classList.remove('dragging');cache.forEach(entry=>entry.row=null);sync(false);return true;
 }
 canvas.onpointerdown=e=>{
  if(gesture||e.button>1)return;
  saveEditing();canvas.focus({preventScroll:true});
  const p=point(e),w=worldAt(e),hit=e.target.closest('[data-object]'),obj=hit?get(hit.dataset.object):null;
  let kind=s.tool==='pan'||e.button===1||space?'pan':s.tool;
  const replacing=kind==='redraw'?selected():null;if(replacing)kind='draw';
  if(kind==='select')kind=obj?(e.target.closest('[data-handle]')?.dataset.handle||'move'):'pan';
  gesture={kind,pointer:e.pointerId,start:p,startWorld:w,camera:{...s.camera},original:obj,replacing,moved:false,empty:!hit};
  if(kind==='move'||kind==='scale'||kind==='rotate'){if(s.selected!==obj.id){s.selected=obj.id;paintObjects();if(s.props)properties();else status()}}
  if(kind==='draw'){
   const brush=replacing||s.road;gesture.points=[pathPoint(w)];draft.setAttribute('stroke',brush.color);draft.setAttribute('stroke-width',brush.width);
   const dash=roadStyles[brush.style].dash;draft.setAttribute('stroke-dasharray',dash?dash.map(n=>n*brush.width).join(' '):'none');
  }
  e.preventDefault();canvas.setPointerCapture(e.pointerId);canvas.classList.add('dragging');
 };
 function move(e){
  const g=gesture;if(!g||g.pointer!==e.pointerId)return;
  const p=point(e),w=worldAt(e),dx=p.x-g.start.x,dy=p.y-g.start.y;
  if(Math.hypot(dx,dy)>2)g.moved=true;
  if(g.kind==='pan'){s.camera={...g.camera,x:g.camera.x-dx/g.camera.zoom,y:g.camera.y-dy/g.camera.zoom}}
  if(g.kind==='draw'){for(const event of e.getCoalescedEvents?.()||[])sample(worldAt(event));sample(w)}
  if(g.original&&g.moved){
   const obj=g.original;
   if(g.kind==='move')g.preview={...obj,x:obj.x+w.x-g.startWorld.x,y:obj.y+w.y-g.startWorld.y};
   if(g.kind==='scale'){
    const start=Math.hypot(g.startWorld.x-obj.x,g.startWorld.y-obj.y)||1;
    g.preview={...obj,size:clamp(Math.round(obj.size*Math.hypot(w.x-obj.x,w.y-obj.y)/start),8,512)};
   }
   if(g.kind==='rotate')g.preview={...obj,angle:Math.round(Math.atan2(w.y-obj.y,w.x-obj.x)*180/Math.PI+90)};
  }
  frame();
 }
 canvas.onpointermove=move;
 canvas.onpointerup=e=>{
  const g=gesture;if(!g||e.pointerId!==g.pointer)return;move(e);previewGesture();
  const w=worldAt(e);gesture=null;if(canvas.hasPointerCapture(e.pointerId))canvas.releasePointerCapture(e.pointerId);
  draft.removeAttribute('d');canvas.classList.remove('dragging');
  if(g.kind==='pan'){if(g.moved)saveCamera(map,s);else if(s.tool==='select'&&g.empty){s.props=false;choose(null)}return}
  if(g.kind==='place'){if(!g.moved)stamp(s.chosen,w);return}
  if(g.kind==='draw'){
   const path=makeRoad(map,g.points,g.replacing||s.road,safeLayer(map),.55/s.camera.zoom);
   if(path){
    const r=g.replacing?{...g.replacing,x:path.x,y:path.y,points:path.points}:path;
    s.tool='select';s.props=true;s.selected=r.id;commit(r.id,r);
   }
   return;
  }
  if(g.preview){s.props=true;commit(g.original.id,g.preview)}else if(g.original)choose(g.original.id);
 };
 canvas.onpointercancel=cancel;
 canvas.onlostpointercapture=()=>{if(gesture)cancel()};
 canvas.onwheel=e=>{
  e.preventDefault();if(gesture)return;
  const factor=Math.exp(-clamp(e.deltaY*(e.deltaMode===1?15:1),-300,300)*.0024);
  s.camera=zoomAround(s.camera,size(),point(e),factor);updateCamera();saveCamera(map,s,true);
 };
 canvas.ondragover=e=>{if(e.dataTransfer.types.includes('application/x-nexo-symbol')){e.preventDefault();e.dataTransfer.dropEffect='copy'}};
 canvas.ondrop=e=>{const id=e.dataTransfer.getData('application/x-nexo-symbol');if(symbols.has(id)){e.preventDefault();stamp(id,worldAt(e))}};
 const focusCanvas=e=>{
  if(e.key==='Enter'){
   e.preventDefault();const id=e.target.closest('[data-object]')?.dataset.object;
   if(id)choose(id);else if(s.tool==='place')stamp(s.chosen,{x:s.camera.x,y:s.camera.y});
  }
  if(e.key===' '){e.preventDefault();space=true}
  if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)){
   e.preventDefault();const [x,y]={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key],r=selected();
   const step=(e.shiftKey?CELL:6)/s.camera.zoom;
   if(s.tool==='select'&&r)commit(r.id,{...r,x:r.x+x*step,y:r.y+y*step},false);
   else{s.camera={...s.camera,x:s.camera.x+x*step*4,y:s.camera.y+y*step*4};updateCamera();saveCamera(map,s,true)}
  }
 };
 canvas.onkeydown=focusCanvas;canvas.onkeyup=e=>{if(e.key===' ')space=false};canvas.onblur=()=>{space=false};
 const resize=new ResizeObserver(()=>{if(canvas.isConnected)updateCamera();else resize.disconnect()});resize.observe(canvas);
 function cleanup(){saveEditing();resize.disconnect();if(animation)cancelAnimationFrame(animation);if(cameraTimers.has(map.id))saveCamera(map,s)}
 function handleEscape(){
  saveEditing();
  if(cancel())return true;
  if(s.tool==='redraw'){s.props=true;setTool('select');return true}
  if(!panel.hidden&&getComputedStyle(panel).position==='absolute'){s.props=false;properties();return true}
  return false;
 }
 mounted={map,s,canvas,cleanup,operate,handleEscape,chooseSymbol(id){saveEditing();s.chosen=id;setTool('place');if(innerWidth<=750&&ctx.explorer){ctx.explorer=false;ctx.persist();ctx.render()}else canvas.focus({preventScroll:true})}};
 bindPalette(s);sync();
}
on('atlas-symbol',id=>{if(symbols.has(id))active()?.chooseSymbol(id)});
export function exitBoardOverlay(){return active()?.handleEscape()||false}
document.addEventListener('keydown',e=>{
 const board=active();if(!board||e.isComposing||e.repeat||e.target.closest('input,textarea,select,[contenteditable=true],.modal-layer,.pop-menu')||$('.modal-layer,.pop-menu'))return;
 const key=e.key.toLowerCase(),mod=e.ctrlKey||e.metaKey;
 if(mod&&['z','y'].includes(key)){e.preventDefault();board.operate(key==='y'||e.shiftKey?'redo':'undo')}
 if(!mod&&!e.altKey){const cmd={v:'select',h:'pan',p:'draw',delete:'delete',backspace:'delete'}[key];if(cmd){e.preventDefault();board.operate(cmd)}}
});
addEventListener('pagehide',()=>mounted?.cleanup());
on('board-item',(id,el)=>{
 const r=get(id),m=get(r?.mapId);if(!r||!m)return;
 pop(el,'<div class="pin-info"><b>'+h(r.name)+'</b>'+(r.description?'<p>'+h(r.description)+'</p>':'')+'</div>'+
  (r.noteId?item('open-record','Abrir nota vinculada','file-text',r.noteId):'')+(r.submap?item('open-record','Abrir submapa','map',r.submap):'')+item('edit-board-item','Editar no mapa','pencil',id));
});
on('edit-board-item',id=>{const r=get(id),m=get(r?.mapId);if(!isBoard(m))return;Object.assign(state(m),{selected:id,props:true,tool:'select',camera:{x:r.x,y:r.y,zoom:1}});open('map',m.id)});
document.addEventListener('keydown',e=>{const el=e.target.closest('[data-act="board-item"]');if(el&&['Enter',' '].includes(e.key)){e.preventDefault();run('board-item',el.dataset.id,el)}});

