import {h} from './ui.js';
import {CELL,boundsOf,color,mapItems,roadStyles} from './map-model.js';
import {glyphMarkup,symbols} from './map-symbols.js';

let counter=0;
export const svgKey=()=>'atlas-'+(++counter);
const amount=n=>Number.isFinite(n)?n:0;
export const strokeData=points=>points.map(([x,y],i)=>(i?'L':'M')+amount(x)+' '+amount(y)).join(' ');
export function defs(prefix,ids=symbols.keys()){
 const symbolDefs=[...new Set(ids)].map(id=>
  '<symbol id="'+prefix+'-'+h(id)+'" viewBox="0 0 24 24"><g fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round">'+glyphMarkup(id)+'</g></symbol>').join('');
 return '<defs><pattern id="'+prefix+'-grid" width="'+(CELL*5)+'" height="'+(CELL*5)+'" patternUnits="userSpaceOnUse">'+
  '<path class="atlas-grid-major" d="M240 0H0V240" fill="none" vector-effect="non-scaling-stroke"/>'+
  '<path class="atlas-grid-minor" d="M48 0v240 M96 0v240 M144 0v240 M192 0v240 M0 48h240 M0 96h240 M0 144h240 M0 192h240" fill="none" vector-effect="non-scaling-stroke"/></pattern>'+symbolDefs+'</defs>';
}
export function gridRect(id,visible,box){
 const [x,y,w,hgt]=box;
 return '<rect class="atlas-paper-grid" x="'+x+'" y="'+y+'" width="'+w+'" height="'+hgt+'" fill="url(#'+id+'-grid)" pointer-events="none"'+(visible?'':' visibility="hidden"')+'/>';
}
export function objectSVG(r,prefix,{selected=false,interactive=false,embedded=false}={}){
 const attrs=interactive?' tabindex="0" role="button" aria-label="'+h(r.name)+'"'+(embedded?' data-act="board-item" data-id="'+h(r.id)+'"':''):'';
 const start='<g class="atlas-object '+(r.type==='road'?'route-object':'symbol-object')+(selected?' selected':'')+'" data-object="'+h(r.id)+'" transform="translate('+amount(r.x)+' '+amount(r.y)+')"'+attrs+'><title>'+h(r.name)+'</title>';
 if(r.type==='road'){
  const paint=color(r.color,roadStyles.main.color),width=amount(r.width)||5,d=strokeData(r.points),style=roadStyles[r.style]||roadStyles.main;
  const dash=style.dash?' stroke-dasharray="'+style.dash.map(n=>+(n*width).toFixed(2)).join(' ')+'"':'';
  return start+'<path d="'+d+'" fill="none" stroke="transparent" stroke-width="15" vector-effect="non-scaling-stroke" pointer-events="stroke"/>'+
   '<path class="route-selection" d="'+d+'" fill="none" stroke-width="'+(width+4)+'"/>'+
   '<path d="'+d+'" fill="none" stroke="'+paint+'" stroke-width="'+width+'" stroke-linecap="round" stroke-linejoin="round"'+dash+'/>'+
   (r.style==='main'?'<path d="'+d+'" fill="none" stroke="var(--atlas-paper)" opacity=".58" stroke-width="'+(width*.27)+'" stroke-linecap="round" pointer-events="none"/>':'')+'</g>';
 }
 const size=amount(r.size)||48,half=size/2,pad=4;
 const name=r.name||symbols.get(r.icon)?.title||'Símbolo';
 return start+'<g transform="rotate('+amount(r.angle)+')">'+
  '<rect class="symbol-bounds" x="'+(-half-pad)+'" y="'+(-half-pad)+'" width="'+(size+pad*2)+'" height="'+(size+pad*2)+'" rx="4"/>'+
  '<use href="#'+prefix+'-'+h(r.icon)+'" x="'+(-half)+'" y="'+(-half)+'" width="'+size+'" height="'+size+'" color="'+color(r.color)+'" pointer-events="none"/>'+
  (interactive&&!embedded?'<g class="atlas-handles"><path d="M0 '+(-half-pad)+'v-12"/><circle data-handle="rotate" cx="0" cy="'+(-half-pad-12)+'" r="4.5"/><rect data-handle="scale" x="'+(half+pad-4)+'" y="'+(half+pad-4)+'" width="8" height="8" rx="1"/></g>':'')+'</g>'+
  '<text class="atlas-label" x="0" y="'+(half+15)+'" text-anchor="middle" pointer-events="none">'+h(name)+'</text></g>';
}
export function boardPreview(map,embedded=false){
 const objects=mapItems(map,true),box=boundsOf(objects),prefix=svgKey();
 const cx=box?(box.left+box.right)/2:0,cy=box?(box.top+box.bottom)/2:0;
 const w=Math.max(380,box?box.right-box.left+68:0),height=Math.max(200,box?box.bottom-box.top+56:0);
 const b=[cx-w/2,cy-height/2,w,height];
 return '<svg class="atlas-preview'+(embedded?' embedded-atlas':'')+'" role="'+(embedded?'group':'img')+'" aria-label="'+h(map.name)+'" viewBox="'+b.join(' ')+'">'+
  defs(prefix,objects.filter(r=>r.type==='marker').map(r=>r.icon))+gridRect(prefix,map.gridVisible!==false,b)+objects.map(r=>objectSVG(r,prefix,{interactive:embedded,embedded})).join('')+'</svg>';
}

