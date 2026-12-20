import {$, $$, h, ic, action, field, select, hydrate, ctx, on} from './ui.js';
import {get} from './store.js';
import {attacksFor, checkAttacks, damageExpression, dieTypes, maxDice, parseDamage, rollDamage, setAttacks} from './damage.js';

function editorButton(op, title, icon, compact = false) {
  const cls = compact ? 'icon-btn' : 'text-btn';
  return `<button type="button" class="${cls}" data-attack-op="${op}" aria-label="${title}" title="${title}">
    ${ic(icon, 16)}${compact ? '' : title}</button>`;
}

function dieRow({count, sides}) {
  return `<div class="die-row">
    ${field('Quantidade', 'dieCount', count, {type:'number', min:1, max:maxDice, required:true})}
    ${select('Tipo de dado', 'dieSides', sides, dieTypes.map(n => [n, 'd' + n]))}
    ${editorButton('remove-die', 'Remover dado', 'x', true)}
  </div>`;
}

function diceFields(attack) {
  return `<div class="dice-list">${attack.dice.map(dieRow).join('')}</div>
    ${editorButton('add-die', 'Adicionar dado', 'plus')}
    <label class="field damage-mod"><span>Modificador de dano</span>
      <input name="damageMod" value="${h(attack.modifier)}" placeholder="0" pattern="[+\\-]?[0-9]+">
    </label>`;
}

function attackRow(attack, existing = false) {
  const types = ['Físico', 'Mágico'];
  if (attack.damageType && !types.includes(attack.damageType)) types.push(attack.damageType);
  return `<div class="attack-edit" ${existing ? 'data-existing' : ''}>
    <div class="split">${field('Nome do ataque', 'attackName', attack.name)}
      ${editorButton('remove-attack', 'Remover ataque', 'trash-2', true)}</div>
    <div class="form-grid">
      ${field('Alcance', 'range', attack.range)}
      ${select('Tipo de dano', 'damageType', attack.damageType, [['','Não informado'], ...types])}
    </div>
    <div class="dice-config">${diceFields(attack)}</div>
    ${field('Expressão de dano', 'damage', damageExpression(attack), {placeholder:'2d8 + 4'})}
    <small class="damage-warning" ${attack.damageText ? '' : 'hidden'}>Para rolar, digite uma expressão como 2d8 + 4 ou configure os dados.</small>
  </div>`;
}

const blankAttack = () => ({name:'', range:'', damageType:'', ...parseDamage('')});

export function attackEditor(sheet) {
  const attacks = attacksFor(sheet);
  const rows = attacks.length ? attacks.map(attack => attackRow(attack, true)).join('') : attackRow(blankAttack());
  return `<div id="attack-rows">${rows}</div>
    ${editorButton('add-attack', 'Adicionar ataque', 'plus')}`;
}

function readDice(row) {
  const dice = $$('.die-row', row).map(group => ({
    count: Number($('[name=dieCount]', group).value),
    sides: Number($('[name=dieSides]', group).value)
  }));
  return {dice, modifier:Number($('[name=damageMod]', row).value)};
}

export function readAttacks(form, sheet, submitting = false) {
  const attacks = [];
  for (const row of $$('.attack-edit', form)) {
    const value = key => $('[name=' + key + ']', row).value.trim();
    const name = value('attackName'), range = value('range'), damageType = value('damageType');
    const config = readDice(row);
    if (!name && !range && !damageType && !value('damage') && !config.dice.length) continue;
    const damage = config.dice.length ? config : parseDamage(value('damage'));
    if (submitting && !row.hasAttribute('data-existing')) {
      if (!name) throw Error('Informe o nome do ataque.');
      if (damage.damageText != null) throw Error('Configure o dano de “' + name + '” com dados ou uma expressão válida.');
    }
    if (submitting && config.dice.reduce((sum, die) => sum + die.count, 0) > maxDice) {
      throw Error('Use até ' + maxDice + ' dados por ataque.');
    }
    attacks.push({name, range, damageType, ...damage});
  }
  if (submitting) checkAttacks(attacks);
  setAttacks(sheet, attacks);
}

function syncExpression(row) {
  const damage = readDice(row);
  $('[name=damage]', row).value = damage.dice.length || damage.modifier ? damageExpression(damage) : '';
  $('.damage-warning', row).hidden = true;
}

export function bindAttackEditor(form, update) {
  const list = $('#attack-rows', form);
  list.addEventListener('input', event => {
    const input = event.target, row = input.closest('.attack-edit');
    if (input.name === 'damage') {
      const parsed = parseDamage(input.value);
      const config = $('.dice-config', row);
      config.innerHTML = diceFields(parsed);
      $('.damage-warning', row).hidden = !parsed.damageText;
      hydrate(config);
    } else if (input.closest('.dice-config')) {
      syncExpression(row);
    }
  });
  list.closest('fieldset').addEventListener('click', event => {
    const button = event.target.closest('[data-attack-op]');
    if (!button) return;
    const op = button.dataset.attackOp;
    const row = button.closest('.attack-edit');
    if (op === 'add-attack') {
      list.insertAdjacentHTML('beforeend', attackRow(blankAttack()));
      hydrate(list.lastElementChild);
      $('[name=attackName]', list.lastElementChild).focus();
    } else if (op === 'remove-attack') {
      row.remove();
    } else {
      const dice = $('.dice-list', row);
      if (op === 'add-die') {
        dice.insertAdjacentHTML('beforeend', dieRow({count:1, sides:6}));
        hydrate(dice.lastElementChild);
        $('[name=dieCount]', dice.lastElementChild).select();
      } else {
        button.closest('.die-row').remove();
      }
      syncExpression(row);
    }
    update();
  });
}

function rollResult(result) {
  if (!result) return '';
  const groups = result.groups.map(group => `<span>d${group.sides} · ${group.values.join(', ')}</span>`);
  const sign = result.modifier > 0 ? '+' : '';
  return `<strong>Dano total <b>${result.total}</b></strong>
    ${groups.join('')}<span>Modificador ${sign}${result.modifier}</span>`;
}

export function attackSection(sheet, instanceId) {
  const attacks = attacksFor(sheet);
  if (!attacks.length) return '';
  const rows = attacks.map((attack, index) => {
    const info = [attack.range, damageExpression(attack), attack.damageType].filter(Boolean).map(h).join(' · ');
    let controls = '';
    if (instanceId && attack.damageText == null) {
      const result = ctx.moduleState['roll-' + instanceId + '-' + index];
      controls = action('roll-damage', 'Rolar dano', 'dices', 'text-btn', instanceId, 'data-attack="' + index + '"') +
        `<output class="damage-result" aria-live="polite">${rollResult(result)}</output>`;
    }
    return `<div class="attack-line"><strong>${h(attack.name || 'Ataque ' + (index + 1))}</strong>
      <span>${info}</span>${controls}</div>`;
  });
  return '<section><h3>Ataques</h3>' + rows.join('') + '</section>';
}

on('roll-damage', (id, button) => {
  const instance = get(id);
  if (instance?.type !== 'instance') return;
  const index = Number(button.dataset.attack);
  const attack = attacksFor(instance.sheet)[index];
  if (!attack || attack.damageText != null) return;
  const result = rollDamage(attack);
  ctx.moduleState['roll-' + id + '-' + index] = result;
  $('.damage-result', button.closest('.attack-line')).innerHTML = rollResult(result);
});
