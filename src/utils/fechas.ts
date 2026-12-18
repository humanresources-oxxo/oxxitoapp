// src/utils/fechas.ts
// One way to show the date of the data in every header: "15 dic 2026".
// The sheets give it as "2026-12-15", "15/12/2026" or "11/dic/2026".
const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

export function fechaDato(v?: string | null): string {
  const t = String(v ?? '').trim();
  let m = t.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return `${+m[3]} ${MESES[+m[2] - 1]} ${m[1]}`;
  m = t.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (m && +m[2] >= 1 && +m[2] <= 12) return `${+m[1]} ${MESES[+m[2] - 1]} ${m[3]}`;
  m = t.match(/^(\d{1,2})\/([a-záéíóú]{3})[a-z.]*\/(\d{4})/i);
  if (m && MESES.includes(m[2].toLowerCase())) return `${+m[1]} ${m[2].toLowerCase()} ${m[3]}`;
  return t;
}
