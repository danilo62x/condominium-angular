/**
 * Âncora de "agora".
 *
 * Todo cálculo derivado (cota vencida, juros de mora, atraso de ocorrência,
 * reserva passada) recebe `now` por parâmetro e cai neste valor quando quem
 * chama não passa nada. Resolver a âncora **uma vez por chamada** evita o
 * caso em que duas linhas da mesma tela leem relógios diferentes e a
 * conferência deixa de fechar por um milissegundo de diferença.
 */
export const NOW: Date = new Date();

/** Milissegundos da âncora. */
export const NOW_MS: number = NOW.getTime();

export const DAY_MS = 86_400_000;

/** Meia-noite do dia informado (não muda o objeto recebido). */
export function startOfDay(d: Date = NOW): Date {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

/** Data ISO curta `YYYY-MM-DD` — o formato usado nas reservas. */
export function isoDate(d: Date = NOW): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/** Competência `YYYY-MM` do mês deslocado em `offset` meses. */
export function competenceOf(offset = 0, from: Date = NOW): string {
  const d = new Date(from.getFullYear(), from.getMonth() + offset, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

/** Primeiro dia da competência `YYYY-MM`. */
export function competenceStart(competence: string): Date {
  const [y, m] = competence.split('-').map(Number);
  return new Date(y, (m || 1) - 1, 1);
}

/** Quantos dias tem a competência `YYYY-MM`. */
export function daysInCompetence(competence: string): number {
  const [y, m] = competence.split('-').map(Number);
  return new Date(y, m, 0).getDate();
}

/** Data ISO completa a `days` dias da âncora (hora fixa, sem fuso surpresa). */
export function daysFromNow(days: number, hour = 12): string {
  const d = new Date(NOW);
  d.setHours(hour, 0, 0, 0);
  d.setDate(d.getDate() + days);
  return d.toISOString();
}

/** Atalho legível para datas no passado. */
export function daysAgo(days: number, hour = 12): string {
  return daysFromNow(-days, hour);
}

/** Dia da semana 0..6 de uma data `YYYY-MM-DD` lida como data local. */
export function weekdayOf(date: string): number {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(y, m - 1, d).getDay();
}

/** Converte `YYYY-MM-DD` em `Date` local (evita o -1 dia do parser UTC). */
export function parseDate(date: string): Date {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(y, m - 1, d);
}

/** Diferença em dias inteiros entre duas datas (b - a). */
export function diffDays(a: Date | string, b: Date | string): number {
  const ms =
    (typeof b === 'string' ? new Date(b) : b).getTime() - (typeof a === 'string' ? new Date(a) : a).getTime();
  return Math.floor(ms / DAY_MS);
}
