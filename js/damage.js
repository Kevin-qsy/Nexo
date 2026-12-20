export const dieTypes = [4, 6, 8, 10, 12, 20];
export const maxDice = 10000;

export function validDamage({dice, modifier}) {
  if (!Array.isArray(dice) || !Number.isSafeInteger(modifier)) return false;
  let count = 0;
  for (const group of dice) {
    if (!dieTypes.includes(group?.sides) || !Number.isInteger(group.count) || group.count < 1) return false;
    count += group.count;
  }
  return count <= maxDice && Number.isSafeInteger(modifier + count * 20);
}

// Only convert a complete expression. Free-form damage in older sheets stays readable.
export function parseDamage(value) {
  const text = String(value ?? '').trim().replace(/[−–—]/g, '-');
  const fallback = {dice: [], modifier: 0, damageText: text ? String(value) : ''};
  if (!text) return fallback;
  const dice = [];
  let modifier = 0;
  const terms = text.split(/(?=[+-])/);
  for (let index = 0; index < terms.length; index++) {
    const term = terms[index].trim();
    const die = term.match(/^\+?\s*(\d*)\s*d\s*(\d+)$/i);
    if (die) {
      dice.push({count: Number(die[1] || 1), sides: Number(die[2])});
    } else if (index === terms.length - 1 && /^[+-]?\s*\d+$/.test(term)) {
      modifier = Number(term.replace(/\s/g, ''));
    } else {
      return fallback;
    }
  }
  const result = {dice, modifier};
  return validDamage(result) ? result : fallback;
}

export function damageExpression(attack) {
  if (attack.damageText != null) return attack.damageText;
  if (!validDamage(attack)) return '';
  const {dice, modifier} = attack;
  if (!dice.length) return String(modifier);
  const expression = dice.map(group => group.count + 'd' + group.sides).join(' + ');
  if (!modifier) return expression;
  return expression + (modifier < 0 ? ' - ' : ' + ') + Math.abs(modifier);
}

export function attacksFor(sheet) {
  if (Array.isArray(sheet.attacks)) return sheet.attacks;
  const {attackName, range, damage, damageType} = sheet;
  if (![attackName, range, damage, damageType].some(v => String(v ?? '').trim())) return [];
  return [{
    name: String(attackName ?? ''), range: String(range ?? ''),
    damageType: String(damageType ?? ''), ...parseDamage(damage)
  }];
}

export function checkAttacks(attacks) {
  if (!Array.isArray(attacks)) throw Error('Lista de ataques inválida.');
  for (const attack of attacks) {
    if (!attack || !validDamage(attack) ||
        ![attack.name, attack.range, attack.damageType, attack.damageText ?? ''].every(v => typeof v === 'string') ||
        (attack.damageText != null && (attack.dice.length || attack.modifier))) {
      throw Error('Confira os dados e o modificador de dano de cada ataque.');
    }
  }
}

// Keep the first attack accessible to readers of the original Nexo format.
export function setAttacks(sheet, attacks) {
  const first = attacks[0];
  sheet.attacks = attacks;
  sheet.attackName = first?.name ?? '';
  sheet.range = first?.range ?? '';
  sheet.damageType = first?.damageType ?? '';
  sheet.damage = first ? damageExpression(first) : '';
}

export function rollDamage(attack) {
  if (!validDamage(attack) || attack.damageText != null) throw Error('Confira a expressão de dano na ficha.');
  let total = attack.modifier;
  const groups = attack.dice.map(({sides, count}) => {
    const values = [];
    // Discard the incomplete interval to give every face the same probability.
    const limit = Math.floor(4294967296 / sides) * sides;
    const random = crypto.getRandomValues(new Uint32Array(count));
    for (let value of random) {
      while (value >= limit) value = crypto.getRandomValues(new Uint32Array(1))[0];
      const face = value % sides + 1;
      values.push(face);
      total += face;
    }
    return {sides, values};
  });
  return {groups, modifier: attack.modifier, total};
}
