import {make,newCampaign,change,advBatch,emptyAdv,all} from './store.js';
export async function seed(){if(all('meta').some(r=>r.id==='installation'))return;
const c={...newCampaign('Vale dos Tornados','Entre muralhas de pedra, rotas antigas e os ventos do baronato.'),demo:true},cid=c.id;
const file=(name,builtin)=>make('attachment',{cid,name,builtin,mime:'image/webp'}),cover=file('Vale dos Tornados.webp','./assets/vale.webp'),art=file('Ruínas do vale.webp','./assets/ruinas.webp'),atlas=file('Mapa de exemplo.webp','./assets/atlas.webp');c.cover=cover.id;
const folder=(name,parent=null)=>make('folder',{cid,name,parent}),world=folder('Locais'),people=folder('Personagens'),prep=folder('Preparação'),lore=folder('O baronato',world.id);
const note=(name,parent,icon,tone)=>make('note',{cid,name,parent:parent.id,icon,tone,body:''});
const n=note('Esturquela',world,'castle','mint'),b=note('Experimento de Teseu',prep,'flask-conical','violet'),p=note('Barão Leffery Azaki',people,'contact-round','amber'),g=note('Guarda dos Quatro Ventos',lore,'shield','blue'),v=note('Vale dos Tornados',world,'mountain','mint'),il=note('Ilício',world,'map-pin','blue'),market=note('Mercado das Velas Rasgadas',lore,'store','amber'),citadel=note('Cidadela de Azaki',lore,'castle','violet');
const map=make('map',{cid,name:'Mapa regional do vale',image:atlas.id,description:'Mapa de exemplo com posições ilustrativas.'}),layer=make('layer',{cid,mapId:map.id,name:'Cidades',visible:true,color:'#71d6b2'});
const enc=make('encounter',{cid,name:'Câmara de Avaliação',noteId:b.id,art:art.id});
const adv=advBatch({...emptyAdv(),name:'Autômato de avaliação',tier:'1',role:'Comum',description:'Constructo de treino. Ficha de exemplo.',tactics:'Testar defesas e proteger a câmara.',difficulty:'12',major:'6',severe:'12',hp:'5',stress:'3',attackMod:'+1',attackName:'Golpe mecânico',range:'Corpo a corpo',damage:'1d8+2',damageType:'Físico',tags:'Exemplo, Constructo',experiences:[{name:'Vigilância',modifier:'+2'}],features:[{name:'Guarda reforçada',kind:'Reação',text:'Marque 1 PS quando um alvo próximo se mover para proteger a entrada da câmara.'}]}).put;
const link=r=>'[['+r.name+'|@'+r.id+']]';
n.body='A maior cidade do '+link(v)+' é o centro político, militar e comercial do baronato. Muralhas baixas e torres arredondadas desviam as rajadas.\n\n## Pontos da cidade\n\n- '+link(citadel)+'\n- '+link(market)+'\n- '+link(g)+'\n\n## Mapa regional\n\n!{map:'+map.id+'}';
b.body='Quatro alavancas representam Corpo, Mente, Dor e Obediência na Câmara dos Protocolos.\n\n## Câmara de Avaliação\n\nUm autômato é ativado para testar a resistência dos aventureiros.\n\n!{encounter:'+enc.id+'}';
p.body='Meio-elfo da linhagem fundadora do baronato, Leffery sente as mudanças no vento. Governa a partir de '+link(n)+'.';
g.body='A guarda de '+link(n)+' treina para lutar sob ventos fortes e conduzir evacuações. Seus soldados de elite dominam o vento em combate.';
v.body='O baronato de Azaki reúne três núcleos: '+link(n)+', Lenventin e '+link(il)+'.\n\n!{map:'+map.id+'}';
il.body='Um dos três núcleos do Baronato de Azaki, no '+link(v)+'.';
market.body='No centro comercial de '+link(n)+', as tendas podem ser recolhidas rapidamente. Cordas e pesos de pedra prendem o tecido grosso.';
citadel.body='No ponto mais alto de '+link(n)+', a fortaleza de '+link(p)+' parece, à distância, uma rocha esculpida.';
const notes=[n,b,p,g,v,il,market,citadel],links=notes.flatMap(r=>[...new Set([...r.body.matchAll(/\|@([\w-]+)\]\]/g)].map(m=>m[1]))].map(to=>make('link',{cid,from:r.id,to})));
const marker=(note,x,y,icon,color,description)=>make('marker',{cid,mapId:map.id,layer:layer.id,name:note.name,x,y,icon,color,description,noteId:note.id});
const session=make('session',{cid,name:'Preparação em Esturquela',number:1,date:new Date().toLocaleDateString('sv-SE'),summary:'Referências para apresentar a cidade e seus distritos.',body:'- [ ] Consultar '+link(n)+'.\n- [ ] Abrir o mapa regional.'});
const player=name=>make('player',{cid,name,hp:6,stress:6,armor:3,hpMarks:[],stressMarks:[],armorMarks:[]});
await change({put:[make('meta',{id:'installation',version:1}),c,cover,art,atlas,world,people,prep,lore,map,layer,marker(n,.38,.45,'castle','#66d6b1','Centro do baronato.'),marker(il,.71,.56,'house','#f1bc75','Um dos três núcleos do vale.'),enc,...adv,make('member',{cid,encounterId:enc.id,adversaryId:adv[0].id,count:2}),session,make('link',{cid,from:session.id,to:n.id}),...links,player('Ari'),player('Noa'),...notes.reverse()]})}

