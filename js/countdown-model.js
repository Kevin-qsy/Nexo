export const kinds = {standard: 'Padrão', progress: 'Progresso', consequence: 'Consequência'};
export const modes = {once: 'Única', loop: 'Cíclica', increasing: 'Crescente', decreasing: 'Decrescente'};

export const outcomes = [
  {label:'Sucesso crítico',      standard:1, progress:3, consequence:0},
  {label:'Sucesso com Esperança', standard:1, progress:2, consequence:0},
  {label:'Sucesso com Medo',     standard:1, progress:1, consequence:1},
  {label:'Falha com Esperança',  standard:1, progress:0, consequence:2},
  {label:'Falha com Medo',       standard:1, progress:0, consequence:3}
];

export function validCountdown(row) {
  return typeof row.cid === 'string' && !!row.cid &&
    typeof row.name === 'string' && !!row.name.trim() && typeof row.effect === 'string' &&
    typeof row.kind === 'string' && Object.hasOwn(kinds, row.kind) &&
    typeof row.mode === 'string' && Object.hasOwn(modes, row.mode) &&
    Number.isSafeInteger(row.start) && row.start > 0 &&
    Number.isSafeInteger(row.remaining) && row.remaining >= 0 && row.remaining <= row.start &&
    typeof row.finished === 'boolean' && (!row.finished || row.remaining === 0);
}

export function adjust(row, delta) {
  const remaining = Math.max(0, Math.min(row.start, row.remaining + delta));
  return {...row, remaining, finished: false};
}

export function restart(row, start = row.start) {
  return {...row, start, remaining:start, finished:false};
}

// Keep zero visible until the GM acknowledges the effect, including after a reload.
export function resolveEffect(row) {
  if (row.remaining || row.finished) return row;
  if (row.mode === 'once') return {...row, finished:true};
  if (row.mode === 'increasing') return restart(row, row.start + 1);
  if (row.mode === 'decreasing') return restart(row, Math.max(1, row.start - 1));
  return restart(row);
}
