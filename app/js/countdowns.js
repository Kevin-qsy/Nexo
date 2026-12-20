import {get, make, change} from './store.js';
import {$, $$, ctx, camp, inCampaign, h, ic, iconBtn, action, on, field, select,
  modal, confirm, pop, item, hydrate, toast} from './ui.js';
import {dieTypes, rollDamage} from './damage.js';
import {kinds, modes, outcomes, validCountdown, adjust, restart, resolveEffect} from './countdown-model.js';

const rows = () => inCampaign('countdown').sort((a,b) => String(b.created || '').localeCompare(String(a.created || '')));
let panel = null;
let pinned = false;
let compact = false;
let selected = null;
let campaignId;

function current(id) {
  const row = get(id);
  if (row?.type !== 'countdown' || row.cid !== ctx.cid) throw Error('Contagem indisponível nesta campanha.');
  return row;
}

export function countdownButton() {
  const {count,label} = indicator();
  return `<button type="button" class="icon-btn countdown-trigger" data-act="countdowns"
    title="${label}" aria-label="${label}" aria-expanded="${!!panel && campaignId === ctx.cid}">
    ${ic('hourglass',17)}<strong>Contagens</strong><span ${count ? '' : 'hidden'}>${count}</span>
  </button>`;
}

function indicator() {
  const count = inCampaign('countdown').filter(row => row.remaining > 0).length;
  return {count, label:'Contagens regressivas · ' + count + (count === 1 ? ' ativa' : ' ativas')};
}

function refreshButton() {
  const button = $('.countdown-trigger');
  const nav = $('.countdown-nav');
  if (nav) {
    nav.classList.toggle('active', !!panel);
    nav.setAttribute('aria-expanded', String(!!panel));
  }
  if (!button) return;
  const {count,label} = indicator();
  button.title = label;
  button.setAttribute('aria-label',label);
  button.setAttribute('aria-expanded',String(!!panel));
  const badge = $('span',button);
  badge.hidden = !count;
  badge.textContent = count;
}

// Backups use the remaining amount. The panel displays progress toward the total.
function progress(row) {
  return row.start - row.remaining;
}

function counterValue(row) {
  const value = progress(row);
  return `<span class="countdown-value" title="${value} de ${row.start}" aria-live="polite"><b>${value}</b>/${row.start}</span>`;
}

function stepButton(row, delta) {
  const forward = delta > 0;
  const disabled = forward ? row.remaining === 0 : progress(row) === 0;
  const label = (forward ? 'Avançar' : 'Recuar') + ' 1 ponto em ' + row.name;
  return action('countdown-step', '', forward ? 'plus' : 'minus', 'icon-btn countdown-step', row.id,
    `data-delta="${delta}" title="${h(label)}" aria-label="${h(label)}" ${disabled ? 'disabled' : ''}`);
}

function effectNotice(row) {
  const next = resolveEffect(row);
  const label = next.finished ? 'Concluir' : 'Próximo ciclo · ' + next.start;
  return `<div class="countdown-effect" role="status">
    <div>${ic('bell-ring',14)} Efeito ativado
    ${action('countdown-resolve',label,'check','text-btn',row.id)}</div>
    ${row.effect ? `<p>${h(row.effect)}</p>` : ''}
  </div>`;
}

function countdownCard(row) {
  const description = h([row.name, kinds[row.kind], modes[row.mode]].join(' · '));
  const title = `<strong class="countdown-name" title="${description}" aria-label="${description}">${h(row.name)}</strong>`;
  const value = counterValue(row);
  if (compact) {
    return `<div class="countdown-line countdown-mini" data-kind="${row.kind}">${title}${value}</div>`;
  }
  const menu = iconBtn('countdown-menu','Opções de ' + row.name,'ellipsis-vertical',row.id);
  const steps = row.finished ? '' : stepButton(row,-1) + stepButton(row,1);
  return `<article class="${row.finished ? 'countdown-finished' : 'countdown-card'}" data-kind="${row.kind}">
    <div class="countdown-line">${title}${value}${steps}${menu}</div>
    ${!row.remaining && !row.finished ? effectNotice(row) : ''}
  </article>`;
}

function clampPosition(x, y) {
  const maxX = innerWidth - panel.offsetWidth - 8;
  const maxY = innerHeight - panel.offsetHeight - 8;
  panel.style.left = Math.max(8, Math.min(x, maxX)) + 'px';
  panel.style.top = Math.max(8, Math.min(y, maxY)) + 'px';
}

function reposition() {
  if (!panel) return;
  const anchor = $('.countdown-trigger')?.getBoundingClientRect();
  if (pinned && panel.style.left) clampPosition(panel.offsetLeft, panel.offsetTop);
  else clampPosition((anchor?.right ?? innerWidth) - panel.offsetWidth, (anchor?.bottom ?? 42) + 9);
}

function draw() {
  if (!panel) return;
  const list = rows();
  const active = list.filter(row => !row.finished);
  const finished = list.filter(row => row.finished);
  if (!active.length) compact = false;
  const historyOpen = $('details',panel)?.open;
  const scroll = $('.countdown-list',panel)?.scrollTop || 0;
  const focused = panel.contains(document.activeElement) ? document.activeElement.dataset : null;
  panel.classList.toggle('is-pinned',pinned);
  panel.classList.toggle('is-compact',compact);
  panel.innerHTML = `<header>
    <h2>${ic(pinned ? 'grip-vertical' : 'hourglass',16)}${compact ? 'Contagens' : 'Contagens regressivas'}</h2>
    ${iconBtn('countdown-pin',pinned ? 'Desafixar painel' : 'Fixar e arrastar painel',pinned ? 'pin-off' : 'pin')}
    ${active.length ? iconBtn('countdown-size',compact ? 'Expandir' : 'Minimizar',compact ? 'maximize-2' : 'minimize-2') : ''}
    ${iconBtn('countdown-close','Fechar contagens','x')}
  </header>
  <div class="countdown-list">
    ${active.map(countdownCard).join('') || '<p class="hint">Nenhuma contagem ativa.</p>'}
    ${!compact && finished.length ? `<details ${historyOpen ? 'open' : ''}><summary>Concluídas (${finished.length})</summary>
      ${finished.map(countdownCard).join('')}</details>` : ''}
  </div>
  ${compact ? '' : `<footer>
    ${action('countdown-new','Nova contagem','plus','text-btn')}
    ${active.some(row => row.remaining) ? action('countdown-roll','Registrar rolagem','dices','button') : ''}
  </footer>`}`;
  hydrate(panel);
  $('.countdown-list',panel).scrollTop = scroll;
  reposition();
  if (focused?.act) {
    const target = $$('button',panel).find(b => b.dataset.act === focused.act &&
      b.dataset.id === focused.id && b.dataset.delta === focused.delta);
    (target || panel).focus({preventScroll:true});
  }
}

function closePanel(focus = false) {
  panel?.remove();
  panel = null;
  pinned = compact = false;
  refreshButton();
  if (focus) $('.countdown-trigger')?.focus({preventScroll:true});
}

export function escapeCountdown() {
  if (!panel || (pinned && !panel.contains(document.activeElement))) return false;
  closePanel(true);
  return true;
}

export function syncCountdownPanel() {
  if (ctx.cid !== campaignId) {
    selected = null;
    campaignId = ctx.cid;
    if (panel) closePanel();
  }
  if (panel) {
    refreshButton();
    draw();
  }
}

on('countdowns', () => {
  if (!camp()) return toast('Selecione ou crie uma campanha para usar as contagens.');
  if (panel) return closePanel(true);
  campaignId = ctx.cid;
  panel = document.createElement('section');
  panel.className = 'countdown-panel';
  panel.tabIndex = -1;
  panel.setAttribute('role','dialog');
  panel.setAttribute('aria-label','Contagens regressivas');
  document.body.append(panel);
  panel.onpointerdown = event => {
    if (!pinned || event.button !== 0 || !event.target.closest('h2')) return;
    event.preventDefault();
    const grip = event.target.closest('h2');
    const dx = event.clientX - panel.offsetLeft, dy = event.clientY - panel.offsetTop;
    grip.setPointerCapture(event.pointerId);
    grip.onpointermove = move => clampPosition(move.clientX - dx, move.clientY - dy);
    grip.onlostpointercapture = () => { grip.onpointermove = null; };
  };
  draw();
  refreshButton();
  panel.focus({preventScroll:true});
});
on('countdown-close', () => closePanel(true));
on('countdown-pin', () => {
  pinned = !pinned;
  if (!pinned) compact = false;
  draw();
});
on('countdown-size', () => {
  pinned = true;
  compact = !compact;
  draw();
});
document.addEventListener('pointerdown', event => {
  if (panel && !pinned && !event.target.closest('.countdown-panel,[data-act="countdowns"],.pop-menu,.modal-layer')) {
    closePanel();
  }
},true);
addEventListener('resize', reposition);
addEventListener('nexo:external', () => {
  refreshButton();
  syncCountdownPanel();
});

async function save(changes) {
  if (changes.put?.some(row => !validCountdown(row))) throw Error('Confira os valores da contagem.');
  const triggered = changes.put?.filter(row => !row.remaining && get(row.id)?.remaining > 0);
  try {
    await change(changes);
  } finally {
    refreshButton();
    draw();
  }
  if (triggered?.length && triggered[0].cid === ctx.cid) {
    toast(triggered.length === 1 ? 'Efeito ativado · ' + triggered[0].name : triggered.length + ' contagens atingiram o total.');
  }
}

on('countdown-step', (id, button) => save({put:[adjust(current(id), -Number(button.dataset.delta))]}));
on('countdown-reset', id => save({put:[restart(current(id))]}));
on('countdown-resolve', id => save({put:[resolveEffect(current(id))]}));
on('countdown-menu', (id,button) => {
  const row = current(id);
  const advance = points => action('countdown-step', 'Avançar ' + points + ' pontos',
    'chevrons-right', 'menu-item', id, `data-delta="${points}"`);
  const shortcuts = row.remaining ? advance(2) + advance(3) + '<hr>' : '';
  pop(button, shortcuts + item('countdown-reset','Reiniciar','rotate-ccw',id) +
    item('countdown-edit','Editar','pencil',id) + item('countdown-delete','Excluir','trash-2',id,true));
});
on('countdown-delete', id => confirm('Excluir “' + current(id).name + '”?',
  'A contagem será excluída desta campanha.', () => save({del:[current(id).id]})));

function countdownForm(id) {
  const row = id ? current(id) : make('countdown', {
    cid:ctx.cid, name:'', start:6, remaining:6, kind:'standard', mode:'once', effect:'', finished:false
  });
  const dice = dieTypes.map(n => [n, 'd' + n]);
  modal({
    title:id ? 'Editar contagem' : 'Nova contagem', cls:'countdown-dialog',
    submit:id ? 'Salvar' : 'Criar contagem',
    body:field('Nome','name',row.name,{required:true, placeholder:'Chegada dos reforços'}) +
      `<div class="countdown-start">
        ${field('Total','start',row.start,{type:'number',min:1,required:true})}
        ${select('Dado','die',6,dice)}
        <button type="button" class="button" data-roll-start>${ic('dices',16)}Rolar</button>
      </div>
      <div class="countdown-options">
        ${select('Tipo','kind',row.kind,Object.entries(kinds))}
        ${select('Comportamento','mode',row.mode,Object.entries(modes))}
      </div>` +
      field('Efeito ao atingir o total','effect',row.effect,{area:true,rows:2}),
    after:el => {
      const form = $('form',el);
      $('[data-roll-start]',el).onclick = () => {
        const sides = Number(form.elements.die.value);
        form.elements.start.value = rollDamage({dice:[{sides,count:1}],modifier:0}).total;
      };
    },
    onSubmit:async data => {
      const name = data.name.trim(), start = Number(data.start);
      if (!name) throw Error('Informe o nome da contagem.');
      if (!Number.isSafeInteger(start) || start < 1) throw Error('Use um total inteiro e positivo.');
      if (row.cid !== ctx.cid || !camp()) throw Error('Abra a campanha da contagem.');
      const latest = id ? current(id) : row;
      const updated = {...latest, name, kind:data.kind, mode:data.mode, effect:data.effect.trim(), start};
      if (!id || start !== latest.start) {
        const elapsed = progress(latest);
        updated.remaining = latest.finished ? 0 : Math.max(0, start - elapsed);
      }
      await save({put:[updated]});
      if (!id && panel) {
        selected?.add(updated.id);
        $('.countdown-list',panel).scrollTop = 0;
      }
    }
  });
}

on('countdown-new', () => countdownForm());
on('countdown-edit', countdownForm);

on('countdown-roll', () => {
  const active = rows().filter(row => row.remaining > 0);
  const hasSelection = active.some(row => selected?.has(row.id));
  const choices = active.map(row => `<label class="countdown-choice" data-kind="${row.kind}">
    <input type="checkbox" name="target" value="${h(row.id)}" ${!hasSelection || selected.has(row.id) ? 'checked' : ''}>
    <span>${h(row.name)}<small>${kinds[row.kind]}</small></span><output></output>
  </label>`).join('');
  modal({
    title:'Registrar rolagem', cls:'countdown-dialog', submit:'Aplicar',
    body:select('Resultado da ação','result','',[['','Selecione o resultado'],
      ...outcomes.map((outcome,index) => [index,outcome.label])],true) + choices,
    after:el => {
      const form = $('form',el);
      const preview = () => {
        const outcome = outcomes[form.elements.result.value];
        const checks = $$('[name=target]',form);
        checks.forEach((check,index) => {
          const row = active[index];
          const next = outcome && check.checked ? adjust(row,-outcome[row.kind]) : row;
          const before = next.remaining === row.remaining ? '' : progress(row) + ' → ';
          $('output',check.parentElement).innerHTML = before + counterValue(next);
        });
        $('button[type=submit]',form).disabled = !outcome || !checks.some(check => check.checked);
      };
      form.onchange = preview;
      preview();
    },
    onSubmit:async (data, form) => {
      const outcome = outcomes[data.result];
      const ids = new Set(new FormData(form).getAll('target'));
      if (!outcome || !ids.size) throw Error('Selecione o resultado e pelo menos uma contagem.');
      const updates = [];
      for (const id of ids) {
        const row = current(id);
        if (row.remaining && outcome[row.kind]) updates.push(adjust(row,-outcome[row.kind]));
      }
      if (updates.length) await save({put:updates});
      else toast('O resultado mantém os valores selecionados.');
      selected = ids;
    }
  });
});

