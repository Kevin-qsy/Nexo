import {fold} from './store.js';

const groups = [
 ['Vegetação','#79bd90',[
  ['forest','Floresta','Trees','mata pinheiros'],['tree','Árvore','TreeDeciduous'],['grove','Bosque','TreePine'],
  ['swamp','Pântano','Sprout','brejo mangue'],['palm','Palmeiral','TreePalm'],['bush','Arbustos','Shrub'],['garden','Jardim','Flower2']]],
 ['Relevo','#bead92',[
  ['mountains','Montanhas','MountainSnow','cordilheira picos'],['hill','Colinas','Mountain','morro'],['cave','Caverna','DoorOpen','gruta'],
  ['cliff','Penhasco','Layers','falésia'],['volcano','Vulcão','Flame'],['dunes','Dunas','Wind','deserto'],['glacier','Geleira','Snowflake']]],
 ['Hidrografia','#74b6d5',[
  ['river','Rio','Waves','riacho curso de água'],['lake','Lago','Shell','lagoa'],['waterfall','Cachoeira','WavesArrowDown','cascata'],
  ['spring','Nascente','Droplets','fonte'],['island','Ilha','TreePalm'],['reef','Recife','WavesLadder']]],
 ['Civilizações','#d9b273',[
  ['city','Cidade','Building2','urbano'],['village','Vila','House','aldeia'],['hamlet','Povoado','TentTree','vilarejo'],
  ['capital','Capital','Crown','reino'],['settlement','Assentamento','TentTree','colônia'],['outpost','Posto avançado','FlagTriangleRight']]],
 ['Construções','#b7a5c8',[
  ['castle','Castelo','Castle'],['fort','Fortaleza','Shield','forte'],['tower','Torre','ChessRook','vigia'],
  ['temple','Templo','Church','santuário'],['wall','Muralha','BrickWall','muro'],['monument','Monumento','Landmark'],['mill','Moinho','Fan']]],
 ['Pequenas instalações','#d8a180',[
  ['house','Casa','House','cabana moradia'],['tavern','Taverna','Beer','estalagem taberna pousada'],
  ['shop','Loja','Store','mercado'],['farm','Fazenda','Wheat','sítio plantação'],['stable','Estábulo','Warehouse','cavalos'],
  ['camp','Acampamento','Tent'],['forge','Ferraria','Anvil'],['well','Poço','Cylinder']]],
 ['Perigos','#da8e86',[
  ['risk','Área de risco','TriangleAlert','perigo'],['monster','Monstro','Skull','criatura'],['curse','Região amaldiçoada','Ghost','maldição'],
  ['hostile','Território hostil','Swords','inimigo'],['fire','Incêndio','Flame'],['trap','Armadilha','Crosshair']]],
 ['Exploração','#a9a0da',[
  ['dungeon','Masmorra','Vault','calabouço'],['ruin','Ruínas','Columns3','escombros'],['mine','Mina','Pickaxe','mineração'],
  ['mystery','Local misterioso','Sparkles','mistério'],['tomb','Tumba','Cross','cripta'],['portal','Portal','Orbit']]],
 ['Transporte','#80bdb8',[
  ['bridge','Ponte','Cable'],['port','Porto','Anchor','doca'],['crossing','Cruzamento','Signpost','encruzilhada'],
  ['ferry','Travessia de balsa','Sailboat'],['pass','Passagem','Footprints','desfiladeiro'],['lighthouse','Farol','LampWallDown']]],
 ['Marcadores especiais','#d7c776',[
  ['flag','Bandeira','Flag'],['treasure','Tesouro','Gem','baú'],['question','Interrogação','CircleHelp','dúvida'],
  ['pin','Ponto de interesse','MapPin','marcador genérico'],['star','Destaque','Star'],['objective','Objetivo','Target','missão']]]
];

export const categories=groups.map(([name,color,items])=>({
 name,color,items:items.map(([id,title,glyph,words=''])=>({id,title,glyph,color,terms:fold([name,title,words].join(' ')).split(/\s+/)}))
}));
export const symbols=new Map(categories.flatMap(g=>g.items.map(item=>[item.id,item])));
export function findSymbols(query,category=''){
 const words=fold(query).trim().split(/\s+/);
 return categories.filter(g=>!category||g.name===category)
  .map(g=>({...g,items:g.items.filter(i=>words.every(w=>i.terms.some(term=>term.startsWith(w))))})).filter(g=>g.items.length);
}

// Cartographic silhouettes use a shared 24-unit drawing space.
const drawings={
 forest:'M2 18 6 11H4l4-8 4 8h-2l4 7ZM14 16l3-5h-2l3-7 4 7h-2l3 5ZM8 18v3m10-5v4',
 grove:'m2 16 5-8 5 8Zm5 0v4m3-6 6-11 6 11h-3l4 5H11l4-5m2 5v3',
 swamp:'M2 17q3-2 6 0t6 0 7 0M3 21q4-2 8 0t10 0M7 16V6m0 7-3-3m3 0 3-3m6 8V4m0 7 4-4M6 4v3m10-5v3',
 mountains:'M1 20 9 6l5 9 3-5 6 10ZM5.5 12.1 8 13l1-2 2.2 1.4M14 15l3 5',
 hill:'M1 18q5-12 11-4 5-9 11 4M3 20h18',
 cave:'M2 19 5 8l5-4 7 2 5 13H2Zm5 0 2-6 3-3 3 2 2 7M5 8l3 1m9-3-2 3',
 well:'M4 10 12 3l8 7M6 10v7m12-7v7M4 16q8 4 16 0v4q-8 4-16 0Zm7-7v4h3V9',
 settlement:'m1 18 6-11 6 11Zm7-4 2 4M12 16l5-11 6 13h-8m1-5 3 5',
 cliff:'M2 18h8l1-5h4l1-5h6M3 12h4l1-5h5l2-4h6M6 21h14',
 volcano:'m2 20 6-6 3-6h4l3 7 4 5H2Zm7-7 3 1 2-3 3 3M10 5 8 3m6 2 1-3m3 5 3-2',
 dunes:'M1 17q4 0 8-10 2 7 7 7 3 0 7-4M4 20q6 0 10-4m-5-9 4 2',
 river:'M7 2c8 3 7 6 2 9s-4 6 4 11M12 2c8 4 8 8 2 12s0 5 5 8',
 lake:'M3 15c0-4 5-3 6-7s8-3 8 1 5 3 5 7-7 5-12 4-7-2-7-5ZM8 15q3 2 6 0',
 waterfall:'M2 6h9c4 0 6 2 6 6v6M3 9h7c3 0 4 2 4 4v3m-4-7v8m-7 3q3-2 6 0t6 0 6 0m-1-15h2',
 island:'M2 19q2-3 8-3t10 3M12 16l1-9m0 0q-4-5-8 0 5-1 8 0Zm0 0q3-6 8-2-5 0-8 2Zm0 0 5 3',
 city:'M2 20V10l3-3 3 3v10m0 0V6l3-4 3 4v14m0 0v-9l4-4 4 4v9ZM2 20h20M4 13h1m5-5h1m-1 3h1m7 2h1m-8 7v-3h2v3',
 village:'m1 14 5-5 5 5m-9 0v6h7v-6m2-3 6-6 6 6m-11 0v9h9v-9m-6 9v-5h3v5',
 hamlet:'m2 13 4-4 4 4m-7 0v6h6v-6m2 2 5-5 6 5m-9-1v6h7v-6M4 21h17',
 castle:'M2 7V3h2v2h2V3h2v4l-1 2v4h10V9l-1-2V3h2v2h2V3h2v4l-1 2v12H3V9ZM9 21v-3a3 3 0 0 1 6 0v3',
 fort:'M2 8 6 5l3 2 3-3 4 3 3-2 3 3-2 12H4ZM7 11v3m10-3v3m-8 6v-5h6v5',
 tower:'M6 3h3v3h2V3h3v3h2V3h3v5l-3 3 2 10H6l2-10-2-3Zm4 5h5m-4 12v-4h3v4',
 house:'m2 12 10-8 10 8M5 10v11h14V10M9 21v-7h5v7m2-15V3h3v6',
 stable:'m1 11 11-7 11 7m-20 0v9h18v-9M6 20v-7h5v7m3-7h4v4h-4z',
 mill:'M8 21h10l-2-9m-5 2-3 7m5-13 2-6 3 2-5 5 7 2-1 3-6-5-2 6-3-2 5-4-7-2 2-3z',
 bridge:'M1 19h4v-2a7 7 0 0 1 14 0v2h4M2 13q10-10 20 0M2 12V6m4 4V5m12 5V5m4 7V6M1 22q3-2 6 0t6 0 7 0',
 ruin:'M3 20h18M5 17V8l3-1v10m3 0V4l3-2v15m3 0v-6l3-2v8M3 8l5-3m1 0 5-3'
};

const glyphCache=new Map();
export function glyphMarkup(id){
 const custom=drawings[id];
 if(custom)return '<path d="'+custom+'"/>';
 if(glyphCache.has(id))return glyphCache.get(id);
 const icon=symbols.get(id);
 const nodes=globalThis.lucide?.icons?.[icon?.glyph];
 if(!nodes)return '<circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="1"/>';
 const value=nodes.map(([tag,attrs])=>'<'+tag+' '+Object.entries(attrs).filter(([k])=>k!=='key').map(([k,v])=>k+'="'+v+'"').join(' ')+'/>').join('');
 glyphCache.set(id,value);return value;
}
export function symbolIcon(id,size=24){
 return '<svg width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+glyphMarkup(id)+'</svg>';
}

