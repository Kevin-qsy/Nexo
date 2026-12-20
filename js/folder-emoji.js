import {fold,get,put} from './store.js';
import {$,h,ic,ctx,on,modal,toast,hydrate} from './ui.js';

const groups=[
 ['Campanha',[['📖','Livro campanha'],['📜','Pergaminho história'],['🗺️','Mapa'],['🌍','Mundo localidades'],['🧭','Bússola exploração'],['🗝️','Chave missão'],['🎲','Dados sessões'],['📝','Anotações']]],
 ['Personagens',[['👤','Pessoa personagem'],['🧙','Mago'],['🧝','Elfo'],['🛡️','Guardião escudo'],['👑','Rei rainha reinos'],['⚔️','Guerreiro espadas'],['🎭','Máscaras'],['🤝','Aliados']]],
 ['Lugares',[['🏰','Castelo cidade'],['🏘️','Vila cidades'],['🏠','Casa'],['🏔️','Montanha'],['🌲','Floresta'],['🌊','Rio mar'],['⛺','Acampamento'],['🍺','Taverna']]],
 ['Criaturas',[['🐉','Dragão criaturas'],['🐺','Lobo'],['🦉','Coruja'],['🦅','Águia'],['🐍','Serpente'],['🐻','Urso'],['🦇','Morcego'],['🕷️','Aranha']]],
 ['Magia e perigos',[['🔮','Cristal itens mágicos'],['💀','Caveira masmorras'],['🔥','Fogo'],['🌀','Portal'],['✨','Estrelas magia'],['⚡','Raio'],['🧪','Poção'],['🗡️','Adaga']]],
 ['Objetos',[['💎','Gema tesouros'],['⚒️','Ferramentas'],['⚓','Âncora porto'],['🔔','Sino'],['🏳️','Bandeira'],['📦','Caixa inventário'],['🧩','Enigma'],['⏳','Ampulheta']]]
];
export function validEmoji(input){
 const text=String(input||'').trim();
 if(!text||text.length>48||!/\p{Extended_Pictographic}|\p{Regional_Indicator}|\u20e3/u.test(text))return false;
 if(typeof Intl.Segmenter==='function')return [...new Intl.Segmenter('pt',{granularity:'grapheme'}).segment(text)].length===1;
 return /^(?:\p{Regional_Indicator}{2}|[#*0-9]\uFE0F?\u20E3|\p{Extended_Pictographic}[\uFE0E\uFE0F\p{Emoji_Modifier}]*(?:\u200D\p{Extended_Pictographic}[\uFE0E\uFE0F\p{Emoji_Modifier}]*)*)$/u.test(text);
}
export function folderIcon(folder,expanded=false,size=15){
 return validEmoji(folder?.emoji)?'<span class="folder-emoji" aria-hidden="true">'+h(folder.emoji)+'</span>':ic(expanded?'folder-open':'folder',size);
}
export function iconChooser(initial,onChoose){
 const body='<div class="emoji-controls"><label class="search-field">'+ic('search',15)+'<input type="search" placeholder="Pesquisar emojis…" aria-label="Pesquisar emojis"></label>'+
  '<label><span class="atlas-sr">Categoria de emojis</span><select aria-label="Categoria de emojis"><option value="">Todas as categorias</option>'+groups.map(([name])=>'<option>'+h(name)+'</option>').join('')+'</select></label></div>'+
  '<div class="emoji-list"></div><div class="emoji-custom"><label class="field"><span>Outro emoji</span><input name="customEmoji" placeholder="Cole um emoji"></label><button type="button" class="button" data-custom>Usar emoji</button></div>'+
  '<button type="button" class="text-btn" data-default>'+ic('folder',15)+' Restaurar ícone padrão</button>';
 modal({title:'Alterar ícone da pasta',body,after:(el,close)=>{
  el.dataset.escapePicker='true';
  const search=$('input[type=search]',el),filter=$('select',el),list=$('.emoji-list',el),custom=$('[name=customEmoji]',el);
  const choose=async v=>{await onChoose(v);close()};
  const render=()=>{const q=fold(search.value.trim());list.innerHTML=groups.filter(([name])=>!filter.value||filter.value===name)
   .map(([name,entries])=>[name,entries.filter(([v,n])=>(fold(name+' '+n)+' '+v).includes(q))]).filter(([,items])=>items.length)
   .map(([name,items])=>'<section><h3>'+h(name)+'</h3><div class="emoji-grid">'+items.map(([v,n])=>'<button type="button" data-emoji="'+v+'" aria-pressed="'+(v===initial)+'" title="'+h(n)+'" aria-label="'+h(n)+'">'+v+'</button>').join('')+'</div></section>').join('')||'<p class="hint">Nenhum emoji encontrado.</p>'};
  search.oninput=render;filter.onchange=render;render();
  list.onclick=e=>{const b=e.target.closest('[data-emoji]');if(b)choose(b.dataset.emoji).catch(e=>toast(e.message,true))};
  $('[data-default]',el).onclick=()=>choose('').catch(e=>toast(e.message,true));
  const use=()=>{const v=custom.value.trim();if(!validEmoji(v)){custom.setCustomValidity('Informe um único emoji.');custom.reportValidity();return}choose(v).catch(e=>toast(e.message,true))};
  custom.oninput=()=>custom.setCustomValidity('');custom.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();use()}};
  $('[data-custom]',el).onclick=use;
 }});
}
export function creationIconField(){
 return '<div class="field"><span>Ícone da pasta</span><input type="hidden" name="emoji" value=""><button class="button folder-pick" type="button" data-folder-pick>'+folderIcon(null)+' Escolher ícone</button></div>';
}
export function bindCreationIcon(el){
 const btn=$('[data-folder-pick]',el),input=$('[name=emoji]',el);
 if(btn)btn.onclick=()=>iconChooser(input.value,v=>{input.value=v;btn.innerHTML=folderIcon({emoji:v})+' Escolher ícone';hydrate(btn)});
}
on('folder-icon',id=>{const r=get(id);if(!r)return;iconChooser(r.emoji,async emoji=>{const folder=get(id);if(folder){await put({...folder,emoji});ctx.render();toast('Ícone da pasta atualizado.')}})});

