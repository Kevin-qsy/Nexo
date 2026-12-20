import {validEmoji} from './folder-emoji.js';
import {get,make,put,fold} from './store.js';
import {$,$$,ctx,views,hooks,on,open,inCampaign,h,ic,head,action,iconBtn,select,options,empty,trail,searchBox} from './ui.js';
const state=()=>ctx.moduleState.graph||={local:'',folder:'',query:'',selected:'',zoom:1,x:0,y:0};
function data(){
 const s=state(),notes=inCampaign('note'),links=inCampaign('link').filter(e=>get(e.from)?.type==='note'&&get(e.to)?.type==='note');
 const local=new Set([s.local]);for(const e of links){if(e.from===s.local)local.add(e.to);if(e.to===s.local)local.add(e.from)}
 function inFolder(n){const seen=new Set();while(n?.parent&&!seen.has(n.id)){if(n.parent===s.folder)return true;seen.add(n.id);n=get(n.parent)}return false}
 const nodes=notes.filter(n=>(!s.local||local.has(n.id))&&(!s.folder||inFolder(n)));const ids=new Set(nodes.map(n=>n.id));
 return {nodes,edges:links.filter(l=>ids.has(l.from)&&ids.has(l.to))}
}
function markup(){
 const s=state(),{nodes,edges}=data();if(!nodes.length)return empty('waypoints','Nenhuma nota neste grafo','Crie uma nota ou ajuste os filtros.');
 const positions=new Map(nodes.map((n,i)=>{const old=get('pos-'+n.id);const angle=i*2.39996,radius=i===0?0:70+36*Math.sqrt(i);return[n.id,old||{x:440+Math.cos(angle)*radius,y:270+Math.sin(angle)*radius}]}));
 const near=new Set([s.selected]);for(const l of edges){if(l.from===s.selected)near.add(l.to);if(l.to===s.selected)near.add(l.from)}
 const lines=edges.map(l=>{const a=positions.get(l.from),b=positions.get(l.to);return '<line class="graph-edge '+([l.from,l.to].includes(s.selected)?'lit':'')+'" data-a="'+l.from+'" data-b="'+l.to+'" x1="'+a.x+'" y1="'+a.y+'" x2="'+b.x+'" y2="'+b.y+'"/>'}).join('');
 const points=nodes.map(n=>{const p=positions.get(n.id),dim=(s.selected&&!near.has(n.id))||!fold(n.name).includes(fold(s.query));return '<g role="button" tabindex="0" aria-label="'+h(n.name)+'" class="graph-node '+(dim?'dim ':'')+(n.id===s.selected?'selected':'')+'" data-node="'+n.id+'" transform="translate('+p.x+' '+p.y+')"><circle r="9"/><text text-anchor="middle" y="27">'+h(n.name)+'</text></g>'}).join('');
 return '<svg id="graph-canvas" viewBox="0 0 880 540" aria-label="Grafo interativo de notas"><g id="graph-world" transform="translate('+s.x+' '+s.y+') scale('+s.zoom+')">'+lines+points+'</g></svg>'
}
views.graph=()=>{const s=state(),n=get(s.selected),d=data();return head('Grafo de conexões',action('graph-fit','Ajustar à tela','scan'))+'<div class="filter-bar">'+searchBox('graph-search','Pesquisar notas…',s.query)+select('Visualização','graph-local',s.local,options(inCampaign('note'),'Grafo global'))+select('Pasta','graph-folder',s.folder,options(inCampaign('folder').map(f=>({...f,name:(validEmoji(f.emoji)?f.emoji+' ':'')+trail(f.id)})),'Todas as pastas'))+'</div><div class="graph-surface"><div id="graph-draw">'+markup()+'</div><div class="canvas-controls">'+iconBtn('graph-more','Aproximar','plus')+iconBtn('graph-less','Afastar','minus')+'</div></div><div class="canvas-caption"><span>'+d.nodes.length+' notas · '+d.edges.length+' conexões</span><span>Arraste para mover · Clique duas vezes para abrir</span></div>'+(n?'<div class="panel graph-selection"><strong>'+h(n.name)+'</strong>'+action('open-record','Abrir nota','file-text','button',n.id)+'</div>':'')};
function apply(){const s=state();$('#graph-world')?.setAttribute('transform','translate('+s.x+' '+s.y+') scale('+s.zoom+')')}
function scale(f,x=440,y=270){const s=state(),z=Math.min(8,Math.max(.15,s.zoom*f)),k=z/s.zoom;s.x=x-(x-s.x)*k;s.y=y-(y-s.y)*k;s.zoom=z;apply()}
on('graph-more',()=>scale(1.2));on('graph-less',()=>scale(1/1.2));on('graph-fit',()=>{Object.assign(state(),{zoom:1,x:0,y:0});apply()});
on('local-graph',id=>{Object.assign(state(),{local:id,selected:id,folder:'',query:'',zoom:1,x:0,y:0});open('graph')});
function bind(){const svg=$('#graph-canvas'),world=$('#graph-world'),s=state();if(!svg)return;const p=(e,target)=>new DOMPoint(e.clientX,e.clientY).matrixTransform(target.getScreenCTM().inverse());
 svg.onwheel=e=>{e.preventDefault();const a=p(e,svg);scale(e.deltaY<0?1.14:.877,a.x,a.y)};
 svg.onkeydown=e=>{const n=e.target.closest('[data-node]');if(n&&e.key==='Enter')open('note',n.dataset.node)};
 svg.onpointerdown=e=>{if(e.button!==0)return;const n=e.target.closest('[data-node]'),id=n?.dataset.node,base=n?world:svg,start=p(e,base),mx=n?.transform.baseVal.getItem(0).matrix;let x=mx?.e??s.x,y=mx?.f??s.y;const ox=x,oy=y;let moved=false;svg.setPointerCapture(e.pointerId);
 svg.onpointermove=ev=>{const cur=p(ev,base),dx=cur.x-start.x,dy=cur.y-start.y;if(Math.abs(dx)+Math.abs(dy)>3)moved=true;if(!moved)return;x=ox+dx;y=oy+dy;if(!n){s.x=x;s.y=y;apply();return}n.setAttribute('transform','translate('+x+' '+y+')');for(const l of $$('line',world)){if(l.dataset.a===id){l.setAttribute('x1',x);l.setAttribute('y1',y)}if(l.dataset.b===id){l.setAttribute('x2',x);l.setAttribute('y2',y)}}};
 svg.onpointerup=async()=>{svg.onpointermove=null;svg.onpointerup=null;if(!id)return;if(moved){await put(make('graphpos',{id:'pos-'+id,cid:ctx.cid,noteId:id,x,y}));return}if(s.selected===id&&Date.now()-s.last<500){open('note',id);return}s.last=Date.now();s.selected=id;ctx.content()}}}
hooks.graph=()=>{bind();const s=state();$('#graph-search').oninput=e=>{s.query=e.target.value;$('#graph-draw').innerHTML=markup();bind()};for(const k of ['local','folder'])$('[name=graph-'+k+']').onchange=e=>{s[k]=e.target.value;s.selected='';ctx.content()}};
