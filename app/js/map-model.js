import {all,change,get,make} from './store.js';
import {symbols} from './map-symbols.js';

export const CELL=48;
export const defaultCamera=()=>({x:0,y:0,zoom:1});
export const isBoard=m=>m?.type==='map'&&m.mode==='grid';
export const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
export const color=(value,fallback='#79bd90')=>/^#[0-9a-f]{6}$/i.test(value||'')?value:fallback;
export const roadStyles={
 main:{name:'Estrada principal',color:'#d8bb8e',width:7},
 dirt:{name:'Estrada de terra',color:'#b58c66',width:5},
 trail:{name:'Trilha',color:'#96ac86',width:3,dash:[4,2.5]},
 dotted:{name:'Caminho pontilhado',color:'#b8acdc',width:4,dash:[.1,2.3]},
 trade:{name:'Rota comercial',color:'#78bfc6',width:5,dash:[6,2,.2,2]}
};
export const layerList=map=>all('layer',map.cid).filter(l=>l.mapId===map.id);
export function mapItems(map,visibleOnly=false){
 const visible=r=>r.mapId===map.id&&(!visibleOnly||get(r.layer)?.visible!==false);
 return [...all('marker',map.cid).filter(visible),...all('road',map.cid).filter(visible)].sort((a,b)=>(a.order||0)-(b.order||0)||String(a.created).localeCompare(String(b.created))||a.id.localeCompare(b.id));
}
export function makeBoard(cid,name,description=''){
 const map=make('map',{cid,name,description,mode:'grid',gridVisible:true,camera:defaultCamera()});
 const layer=make('layer',{cid,mapId:map.id,name:'Mapa base',visible:true,color:'#79bd90'});
 return {map,layer};
}
const newOrder=map=>mapItems(map).at(-1)?.order+1||1;
function base(map,layer){return {cid:map.cid,mapId:map.id,layer:layer||null,description:'',noteId:null,submap:null,order:newOrder(map)}}
export function makeSymbol(map,icon,position,layer){
 const preset=symbols.get(icon);if(!preset)throw Error('Escolha um símbolo da biblioteca.');
 return make('marker',{...base(map,layer),...position,icon,name:preset.title,color:preset.color,size:48,angle:0});
}
export function screenToWorld(camera,size,p){return {x:camera.x+(p.x-size.w/2)/camera.zoom,y:camera.y+(p.y-size.h/2)/camera.zoom}}
export function zoomAround(camera,size,p,factor){
 const target=screenToWorld(camera,size,p),zoom=clamp(camera.zoom*factor,.025,12);
 return {x:target.x-(p.x-size.w/2)/zoom,y:target.y-(p.y-size.h/2)/zoom,zoom};
}
// Remove redundant samples while keeping bends and end points of each freehand stroke.
export function simplify(points,tolerance){
 if(points.length<3)return points;
 const kept=new Uint8Array(points.length),last=points.length-1,stack=[[0,last]];
 kept[0]=kept[last]=1;
 while(stack.length){
  const [a,b]=stack.pop(),[x,y]=points[a],dx=points[b][0]-x,dy=points[b][1]-y,len=dx*dx+dy*dy;
  let limit=tolerance*tolerance,pivot=0;
  for(let i=a+1;i<b;i++){
   const px=points[i][0]-x,py=points[i][1]-y,t=len?clamp((px*dx+py*dy)/len,0,1):0;
   const dist=(px-t*dx)**2+(py-t*dy)**2;if(dist>limit){limit=dist;pivot=i}
  }
  if(pivot){kept[pivot]=1;stack.push([a,pivot],[pivot,b])}
 }
 return points.filter((_,i)=>kept[i]);
}
export function makeRoad(map,points,settings,layer,tolerance=.55){
 if(points.length<2)return null;
 const reduced=simplify(points,tolerance);
 if(reduced.length===2&&Math.hypot(reduced[1][0]-reduced[0][0],reduced[1][1]-reduced[0][1])<tolerance)return null;
 const [x,y]=reduced[0],style=roadStyles[settings.style]||roadStyles.main;
 return make('road',{...base(map,layer),x,y,name:style.name,style:settings.style,color:color(settings.color,style.color),
  width:clamp(Number(settings.width)||style.width,1,60),points:reduced.map(([px,py])=>[+(px-x).toFixed(3),+(py-y).toFixed(3)])});
}
export function boundsOf(items){
 let left=Infinity,top=Infinity,right=-Infinity,bottom=-Infinity;
 const add=(x,y,p)=>{left=Math.min(left,x-p);right=Math.max(right,x+p);top=Math.min(top,y-p);bottom=Math.max(bottom,y+p)};
 for(const item of items){
  if(item.type==='road'){for(const [x,y] of item.points)add(item.x+x,item.y+y,item.width/2)}
  else add(item.x,item.y,item.size*.73+12);
 }
 return Number.isFinite(left)?{left,top,right,bottom}:null;
}
export function centerCamera(items,size){
 const box=boundsOf(items);if(!box)return defaultCamera();
 return {x:(box.left+box.right)/2,y:(box.top+box.bottom)/2,zoom:clamp(Math.min((size.w-42)/Math.max(60,box.right-box.left),(size.h-42)/Math.max(60,box.bottom-box.top)),.025,1.6)};
}
export function cloneElement(map,record,zoom=1){
 const step=16/zoom;return {...structuredClone(record),id:make(record.type).id,name:record.name+' (cópia)',x:record.x+step,y:record.y+step,order:newOrder(map)};
}

// Each undo entry contains only fields changed by that gesture, so unrelated changes survive.
export class MapHistory{
 constructor(){this.past=[];this.future=[]}
 async perform(id,after){
  const before=get(id)||null;
  const keys=before&&after?Object.keys(after).filter(k=>k!=='updated'&&before[k]!==after[k]):null;
  if(keys&&!keys.length)return;
  const subset=(row)=>row&&structuredClone(keys?Object.fromEntries(keys.map(k=>[k,row[k]])):row);
  const entry={id,before:subset(before),after:subset(after),partial:!!keys};
  await this.apply(entry,'after');
  this.past.push(entry);if(this.past.length>80)this.past.shift();this.future=[];
 }
 async apply(entry,field){
  const value=entry[field];
  if(!value){await change({del:[entry.id]});return}
  const old=get(entry.id);if(entry.partial&&!old)return;
  const row=entry.partial?{...old,...value}:structuredClone(value);
  if(row.mapId&&!get(row.mapId))return;
  for(const k of ['noteId','submap','layer'])if(row[k]&&!get(row[k]))row[k]=null;
  await change({put:[row]});
 }
 async step(redo=false){
  const from=redo?this.future:this.past,to=redo?this.past:this.future,entry=from.at(-1);
  if(!entry)return;
  await this.apply(entry,redo?'after':'before');from.pop();to.push(entry);
 }
}

export function validBoardItem(item){
 if(!Number.isFinite(item.x)||!Number.isFinite(item.y)||!Number.isFinite(item.order??0))return false;
 if(item.type==='marker')return symbols.has(item.icon)&&Number.isFinite(item.size)&&item.size>=8&&item.size<=512&&Number.isFinite(item.angle);
 return item.type==='road'&&Object.hasOwn(roadStyles,item.style)&&Number.isFinite(item.width)&&item.width>=1&&item.width<=60&&Array.isArray(item.points)&&item.points.length>=2&&item.points.every(p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite));
}

