import { NOW, DAY_MS, isoDate, parseDate, startOfDay } from '@app/lib/clock';
import type {
  Assembly,
  Booking,
  CalcLine,
  CommonArea,
  CondoSettings,
  Due,
  DueStatus,
  Entry,
  Notice,
  Person,
  Priority,
  Ticket,
  Unit,
} from './types';

const round2 = (v: number) => Math.round(v * 100) / 100;
const cents = (v: number) => Math.round(v * 100);

// =========================================================================
// Lookups
// =========================================================================

export function unitById(list: Unit[], id: number): Unit | undefined {
  return list.find((u) => u.id === id);
}
export function personById(list: Person[], id: number): Person | undefined {
  return list.find((p) => p.id === id);
}
export function areaById(list: CommonArea[], id: number): CommonArea | undefined {
  return list.find((a) => a.id === id);
}
export function assemblyById(list: Assembly[], id: number): Assembly | undefined {
  return list.find((a) => a.id === id);
}
export function ticketById(list: Ticket[], id: number): Ticket | undefined {
  return list.find((t) => t.id === id);
}
export function ownerOf(unit: Unit | undefined, people: Person[]): Person | undefined {
  return unit ? personById(people, unit.ownerId) : undefined;
}
export function residentsOf(unit: Unit | undefined, people: Person[]): Person[] {
  if (!unit) return [];
  return unit.residentIds.map((id) => personById(people, id)).filter((p): p is Person => Boolean(p));
}

// =========================================================================
// Unidades e fração ideal
// =========================================================================

/** Ordena por bloco, depois andar, depois código. */
export function sortUnits(list: Unit[]): Unit[] {
  return [...list].sort(
    (a, b) => a.block.localeCompare(b.block) || a.floor - b.floor || a.code.localeCompare(b.code)
  );
}

/** Fração em partes por milhão — a soma só fecha em inteiro. */
export function fractionPpm(fraction: number): number {
  return Math.round(fraction * 1_000_000);
}

/** Soma das frações ideais, em ppm. Fecha em 1.000.000 quando está certo. */
export function fractionSumPpm(units: Unit[]): number {
  return units.reduce((sum, u) => sum + fractionPpm(u.fraction), 0);
}

/** Soma das frações em porcentagem (100 quando fecha). */
export function fractionSumPercent(units: Unit[]): number {
  return fractionSumPpm(units) / 10_000;
}

/** A conferência que a tela de unidades mostra: as frações somam 100%? */
export function fractionsClosed(units: Unit[]): boolean {
  return fractionSumPpm(units) === 1_000_000;
}

export function blocksOf(units: Unit[]): string[] {
  return [...new Set(units.map((u) => u.block))].sort();
}

// =========================================================================
// Rateio pela fração ideal
//
// A cota ordinária de cada unidade é `despesa rateável * fração`. Como o
// arredondamento para centavos nunca fecha sozinho, o resíduo vai inteiro
// para a maior fração e a linha de conferência mostra isso — é assim que a
// administradora faz na planilha.
// =========================================================================

export interface ApportionLine {
  unitId: number;
  code: string;
  fraction: number;
  /** Valor exato antes do arredondamento. */
  raw: number;
  /** Valor da cota ordinária, já arredondado (e ajustado, se for o caso). */
  amount: number;
  /** Centavos de ajuste recebidos por esta unidade. */
  adjustment: number;
}

export interface Apportionment {
  /** Despesa rateável usada como base. */
  expense: number;
  lines: ApportionLine[];
  /** Soma das cotas ordinárias — tem de bater com `expense`. */
  total: number;
  /** Diferença entre a soma e a despesa: sempre 0 depois do ajuste. */
  difference: number;
  /** Centavos que sobraram do arredondamento e foram realocados. */
  residue: number;
  /** Unidade que absorveu o resíduo. */
  adjustedUnitId: number | null;
  closed: boolean;
}

/** Rateio de um valor pelas frações ideais das unidades informadas. */
export function apportion(expense: number, units: Unit[]): Apportionment {
  const target = cents(expense);
  const active = units.filter((u) => u.active);
  const lines: ApportionLine[] = active.map((u) => ({
    unitId: u.id,
    code: u.code,
    fraction: u.fraction,
    raw: expense * u.fraction,
    amount: Math.round(expense * u.fraction * 100) / 100,
    adjustment: 0,
  }));

  const sum = lines.reduce((acc, l) => acc + cents(l.amount), 0);
  const residue = target - sum;

  let adjustedUnitId: number | null = null;
  if (residue !== 0 && lines.length > 0) {
    const biggest = lines.reduce((a, b) => (b.fraction > a.fraction ? b : a));
    biggest.amount = round2(biggest.amount + residue / 100);
    biggest.adjustment = residue / 100;
    adjustedUnitId = biggest.unitId;
  }

  const total = round2(lines.reduce((acc, l) => acc + cents(l.amount), 0) / 100);
  return {
    expense: round2(expense),
    lines,
    total,
    difference: round2(total - round2(expense)),
    residue: residue / 100,
    adjustedUnitId,
    closed: cents(total) === target,
  };
}

/** Despesa rateável de uma competência: tudo que foi lançado como despesa. */
export function rateableExpense(entries: Entry[], competence: string): number {
  return round2(
    entries
      .filter((e) => e.competence === competence && e.kind === 'despesa')
      .reduce((sum, e) => sum + e.amount, 0)
  );
}

// =========================================================================
// Cotas: situação e juros — sempre derivados
// =========================================================================

/**
 * `vencida` não existe nos dados: sai daqui. `acordo` é decisão registrada e
 * por isso continua valendo mesmo depois do vencimento.
 */
export function dueStatus(due: Due, now: Date = NOW): DueStatus {
  if (due.paidAt) return 'paga';
  if (due.status === 'acordo') return 'acordo';
  return new Date(due.dueAt).getTime() < now.getTime() ? 'vencida' : 'aberta';
}

export function isOverdue(due: Due, now: Date = NOW): boolean {
  return dueStatus(due, now) === 'vencida';
}

/** Dias inteiros de atraso; 0 quando não está vencida. */
export function daysLate(due: Due, now: Date = NOW): number {
  if (!isOverdue(due, now)) return 0;
  const diff = now.getTime() - new Date(due.dueAt).getTime();
  return Math.max(0, Math.floor(diff / DAY_MS));
}

export interface InterestResult {
  days: number;
  principal: number;
  fine: number;
  interest: number;
  /** Principal + multa + juros. */
  total: number;
  /** Percentual de juros ao dia, derivado do mensal. */
  dailyPercent: number;
  lines: CalcLine[];
}

/**
 * Multa fixa sobre o principal mais juros de mora pro rata die. Nunca lê
 * `due.interest`: aquele campo guarda o que já foi cobrado na baixa.
 */
export function computeInterest(due: Due, settings: CondoSettings, now: Date = NOW): InterestResult {
  const principal = round2(due.total);
  const days = daysLate(due, now);
  const dailyPercent = settings.monthlyInterestPercent / 30;

  if (days === 0) {
    return {
      days: 0,
      principal,
      fine: 0,
      interest: 0,
      total: principal,
      dailyPercent,
      lines: [{ key: 'principal', amount: principal }, { key: 'total', amount: principal, check: true }],
    };
  }

  const fine = round2((principal * settings.finePercent) / 100);
  const interest = round2((principal * dailyPercent * days) / 100);
  const total = round2(principal + fine + interest);

  return {
    days,
    principal,
    fine,
    interest,
    total,
    dailyPercent,
    lines: [
      { key: 'principal', amount: principal },
      { key: 'fine', params: { percent: settings.finePercent }, amount: fine },
      {
        key: 'interest',
        params: { count: days, monthly: settings.monthlyInterestPercent, daily: dailyPercent },
        amount: interest,
      },
      { key: 'total', amount: total, check: true },
    ],
  };
}

export function duesOfCompetence(dues: Due[], competence: string): Due[] {
  return dues.filter((d) => d.competence === competence);
}

export function duesOfUnit(dues: Due[], unitId: number): Due[] {
  return dues
    .filter((d) => d.unitId === unitId)
    .sort((a, b) => b.competence.localeCompare(a.competence));
}

export interface Delinquency {
  /** Valor emitido no recorte. */
  issued: number;
  paid: number;
  /** Valor em aberto e ainda dentro do prazo. */
  open: number;
  /** Valor vencido — o numerador da inadimplência. */
  overdue: number;
  /** Valor em acordo (fora do cálculo de vencido). */
  agreement: number;
  /** `overdue / issued`, em porcentagem. */
  rate: number;
  overdueCount: number;
  count: number;
}

const EMPTY_DELINQUENCY: Delinquency = {
  issued: 0,
  paid: 0,
  open: 0,
  overdue: 0,
  agreement: 0,
  rate: 0,
  overdueCount: 0,
  count: 0,
};

/**
 * Inadimplência = valor vencido / valor emitido. Serve para a competência
 * inteira (sem `unitId`) e para uma unidade (sem `competence`).
 */
export function delinquency(
  dues: Due[],
  filter: { competence?: string; unitId?: number } = {},
  now: Date = NOW
): Delinquency {
  const rows = dues.filter(
    (d) =>
      (filter.competence === undefined || d.competence === filter.competence) &&
      (filter.unitId === undefined || d.unitId === filter.unitId)
  );
  if (rows.length === 0) return { ...EMPTY_DELINQUENCY };

  const acc = { ...EMPTY_DELINQUENCY, count: rows.length };
  for (const d of rows) {
    acc.issued += d.total;
    const st = dueStatus(d, now);
    if (st === 'paga') acc.paid += d.total;
    else if (st === 'vencida') {
      acc.overdue += d.total;
      acc.overdueCount++;
    } else if (st === 'acordo') acc.agreement += d.total;
    else acc.open += d.total;
  }
  acc.issued = round2(acc.issued);
  acc.paid = round2(acc.paid);
  acc.open = round2(acc.open);
  acc.overdue = round2(acc.overdue);
  acc.agreement = round2(acc.agreement);
  acc.rate = acc.issued > 0 ? round2((acc.overdue / acc.issued) * 100) : 0;
  return acc;
}

/** Unidade inadimplente = tem pelo menos uma cota vencida. */
export function isUnitDelinquent(dues: Due[], unitId: number, now: Date = NOW): boolean {
  return dues.some((d) => d.unitId === unitId && isOverdue(d, now));
}

export function delinquentUnitIds(dues: Due[], now: Date = NOW): Set<number> {
  const set = new Set<number>();
  for (const d of dues) if (isOverdue(d, now)) set.add(d.unitId);
  return set;
}

/** Cotas em aberto que vencem nos próximos `days` dias. */
export function dueSoon(dues: Due[], days = 15, now: Date = NOW): Due[] {
  const limit = now.getTime() + days * DAY_MS;
  return dues
    .filter((d) => dueStatus(d, now) === 'aberta' && new Date(d.dueAt).getTime() <= limit)
    .sort((a, b) => a.dueAt.localeCompare(b.dueAt));
}

export function overdueDues(dues: Due[], now: Date = NOW): Due[] {
  return dues.filter((d) => isOverdue(d, now)).sort((a, b) => a.dueAt.localeCompare(b.dueAt));
}

// =========================================================================
// Reservas de área comum
// =========================================================================

/** Reservas que ocupam a agenda (recusada e cancelada não bloqueiam). */
export function blockingBookings(bookings: Booking[]): Booking[] {
  return bookings.filter((b) => b.status === 'solicitada' || b.status === 'aprovada');
}

export function bookingsOfDate(bookings: Booking[], date: string): Booking[] {
  return bookings.filter((b) => b.date === date).sort((a, b) => a.startHour - b.startHour);
}

export function bookingsOfUnit(bookings: Booking[], unitId: number): Booking[] {
  return bookings.filter((b) => b.unitId === unitId).sort((a, b) => b.date.localeCompare(a.date));
}

/** Reservas que contam para o teto mensal da unidade naquela área. */
export function bookingsInMonth(
  bookings: Booking[],
  unitId: number,
  areaId: number,
  date: string,
  ignoreId?: number
): Booking[] {
  const month = date.slice(0, 7);
  return blockingBookings(bookings).filter(
    (b) => b.unitId === unitId && b.areaId === areaId && b.date.slice(0, 7) === month && b.id !== ignoreId
  );
}

export interface BookingDraft {
  id?: number;
  areaId: number;
  unitId: number;
  date: string;
  startHour: number;
  endHour: number;
}

export interface BookingCheck {
  ok: boolean;
  /** Chave i18n em `bookings.issues.*`. */
  issue?: string;
  params?: Record<string, string | number>;
  /** A reserva que bloqueou — a mensagem diz com qual conflita. */
  conflict?: Booking;
}

/**
 * A regra da reserva, na ordem em que a portaria confere: faixa válida,
 * horário de funcionamento, duração mínima, data no passado, conflito com
 * outra reserva da mesma área e, por fim, o teto por unidade no mês.
 */
export function checkBooking(
  draft: BookingDraft,
  area: CommonArea | undefined,
  bookings: Booking[],
  units: Unit[],
  now: Date = NOW
): BookingCheck {
  if (!area) return { ok: false, issue: 'noArea' };

  if (!draft.date) return { ok: false, issue: 'noDate' };

  if (draft.endHour <= draft.startHour) return { ok: false, issue: 'range' };

  if (draft.startHour < area.openHour || draft.endHour > area.closeHour) {
    return { ok: false, issue: 'closed', params: { open: area.openHour, close: area.closeHour } };
  }

  const hours = draft.endHour - draft.startHour;
  if (hours < area.minHours) {
    return { ok: false, issue: 'minHours', params: { count: area.minHours, hours } };
  }

  if (parseDate(draft.date).getTime() < startOfDay(now).getTime()) {
    return { ok: false, issue: 'past' };
  }

  const conflict = blockingBookings(bookings).find(
    (b) =>
      b.areaId === draft.areaId &&
      b.date === draft.date &&
      b.id !== draft.id &&
      draft.startHour < b.endHour &&
      draft.endHour > b.startHour
  );
  if (conflict) {
    const other = unitById(units, conflict.unitId);
    return {
      ok: false,
      issue: 'overlap',
      conflict,
      params: {
        code: other?.code ?? '—',
        id: conflict.id,
        start: conflict.startHour,
        end: conflict.endHour,
      },
    };
  }

  const inMonth = bookingsInMonth(bookings, draft.unitId, draft.areaId, draft.date, draft.id);
  if (inMonth.length >= area.maxPerMonth) {
    return {
      ok: false,
      issue: 'maxPerMonth',
      params: { count: area.maxPerMonth, used: inMonth.length },
    };
  }

  return { ok: true };
}

/** Reservas dos próximos `days` dias, já ordenadas. */
export function upcomingBookings(bookings: Booking[], days = 7, now: Date = NOW): Booking[] {
  const from = isoDate(startOfDay(now));
  const until = new Date(now.getTime() + days * DAY_MS);
  const to = isoDate(until);
  return blockingBookings(bookings)
    .filter((b) => b.date >= from && b.date <= to)
    .sort((a, b) => a.date.localeCompare(b.date) || a.startHour - b.startHour);
}

/** Grade do mês: uma entrada por dia, com as reservas daquele dia. */
export interface CalendarCell {
  date: string;
  day: number;
  inMonth: boolean;
  isToday: boolean;
  isPast: boolean;
  bookings: Booking[];
}

export function bookingCalendar(
  bookings: Booking[],
  competence: string,
  areaId: number | 'todas',
  now: Date = NOW
): CalendarCell[] {
  const [y, m] = competence.split('-').map(Number);
  const first = new Date(y, m - 1, 1);
  const start = new Date(first);
  start.setDate(1 - first.getDay());
  const today = isoDate(startOfDay(now));

  const pool = areaId === 'todas' ? bookings : bookings.filter((b) => b.areaId === areaId);
  const cells: CalendarCell[] = [];
  for (let i = 0; i < 42; i++) {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    const date = isoDate(d);
    cells.push({
      date,
      day: d.getDate(),
      inMonth: d.getMonth() === m - 1,
      isToday: date === today,
      isPast: date < today,
      bookings: pool.filter((b) => b.date === date).sort((a, b) => a.startHour - b.startHour),
    });
  }
  return cells;
}

// =========================================================================
// Assembleias: voto com peso da fração, quórum e ata
// =========================================================================

export type AssemblyPhase = 'convocada' | 'em-votacao' | 'encerrada';

/** Em votação = já passou da convocação e ainda não tem ata lavrada. */
export function assemblyPhase(a: Assembly, now: Date = NOW): AssemblyPhase {
  if (a.minutes) return 'encerrada';
  return new Date(a.happensAt).getTime() <= now.getTime() ? 'em-votacao' : 'convocada';
}

export interface VoteEligibility {
  allowed: boolean;
  /** Chave i18n em `assemblies.blocked.*`. */
  reason?: 'delinquent' | 'inactive' | 'already' | 'closed';
  /** Valor vencido que travou o voto. */
  overdue?: number;
}

/**
 * Uma unidade vota uma vez por item. Unidade inadimplente não vota — a tela
 * mostra o motivo e o valor vencido que trava o voto.
 */
export function voteEligibility(
  unit: Unit,
  assembly: Assembly,
  itemId: number,
  dues: Due[],
  now: Date = NOW
): VoteEligibility {
  if (assemblyPhase(assembly, now) !== 'em-votacao') return { allowed: false, reason: 'closed' };
  if (!unit.active) return { allowed: false, reason: 'inactive' };

  const overdue = delinquency(dues, { unitId: unit.id }, now).overdue;
  if (overdue > 0) return { allowed: false, reason: 'delinquent', overdue };

  const voted = assembly.votes.some((v) => v.itemId === itemId && v.unitId === unit.id);
  if (voted) return { allowed: false, reason: 'already' };

  return { allowed: true };
}

export interface OptionTally {
  option: string;
  /** Soma das frações, em porcentagem. */
  weight: number;
  /** Peso relativo entre os votos válidos, em porcentagem. */
  share: number;
  count: number;
}

export interface ItemTally {
  itemId: number;
  options: OptionTally[];
  /** Soma das frações que votaram no item, em porcentagem. */
  totalWeight: number;
  votedUnits: number;
  /** Votos descartados por a unidade estar inadimplente hoje. */
  discarded: number;
  leader: OptionTally | null;
}

/**
 * Apuração ponderada pela fração ideal. Voto de unidade que ficou
 * inadimplente é descartado e contabilizado à parte — a tela diz quantos.
 */
export function tallyItem(
  assembly: Assembly,
  itemId: number,
  units: Unit[],
  dues: Due[],
  now: Date = NOW
): ItemTally {
  const item = assembly.agenda.find((i) => i.id === itemId);
  const blocked = delinquentUnitIds(dues, now);
  const options: OptionTally[] = (item?.options ?? []).map((option) => ({
    option,
    weight: 0,
    share: 0,
    count: 0,
  }));

  let totalPpm = 0;
  let votedUnits = 0;
  let discarded = 0;

  for (const vote of assembly.votes) {
    if (vote.itemId !== itemId) continue;
    const unit = unitById(units, vote.unitId);
    if (!unit || !unit.active) {
      discarded++;
      continue;
    }
    if (blocked.has(unit.id)) {
      discarded++;
      continue;
    }
    const row = options.find((o) => o.option === vote.option);
    if (!row) {
      discarded++;
      continue;
    }
    row.weight += fractionPpm(unit.fraction);
    row.count++;
    totalPpm += fractionPpm(unit.fraction);
    votedUnits++;
  }

  for (const o of options) {
    const ppm = o.weight;
    o.weight = round2(ppm / 10_000);
    o.share = totalPpm > 0 ? round2((ppm / totalPpm) * 100) : 0;
  }

  const leader = options.reduce<OptionTally | null>(
    (best, o) => (o.count > 0 && (!best || o.weight > best.weight) ? o : best),
    null
  );

  return {
    itemId,
    options,
    totalWeight: round2(totalPpm / 10_000),
    votedUnits,
    discarded,
    leader,
  };
}

export interface QuorumResult {
  /** Soma das frações presentes, em porcentagem. */
  percent: number;
  requiredPercent: number;
  reached: boolean;
  votedUnits: number;
  totalUnits: number;
  /** Quanto ainda falta de fração para bater o quórum. */
  missingPercent: number;
}

/**
 * Quórum = soma das frações das unidades que votaram (uma vez, em qualquer
 * item) contra `quorumPercent`. A ata só sai com quórum atingido.
 */
export function assemblyQuorum(
  assembly: Assembly,
  units: Unit[],
  dues: Due[],
  now: Date = NOW
): QuorumResult {
  const blocked = delinquentUnitIds(dues, now);
  const present = new Set<number>();
  for (const v of assembly.votes) {
    const unit = unitById(units, v.unitId);
    if (!unit || !unit.active || blocked.has(unit.id)) continue;
    present.add(unit.id);
  }
  let ppm = 0;
  for (const id of present) {
    const unit = unitById(units, id);
    if (unit) ppm += fractionPpm(unit.fraction);
  }
  const percent = round2(ppm / 10_000);
  const reached = percent >= assembly.quorumPercent;
  return {
    percent,
    requiredPercent: assembly.quorumPercent,
    reached,
    votedUnits: present.size,
    totalUnits: units.filter((u) => u.active).length,
    missingPercent: reached ? 0 : round2(assembly.quorumPercent - percent),
  };
}

export function canIssueMinutes(assembly: Assembly, units: Unit[], dues: Due[], now: Date = NOW): boolean {
  if (assembly.minutes) return false;
  return assemblyQuorum(assembly, units, dues, now).reached;
}

// =========================================================================
// Ocorrências: prazo pela prioridade
// =========================================================================

/** Alta responde em 1 dia, média em 3, baixa em 7. */
export const SLA_DAYS: Record<Priority, number> = { alta: 1, media: 3, baixa: 7 };

export function ticketDueAt(openedAt: string, priority: Priority): string {
  const d = new Date(openedAt);
  d.setDate(d.getDate() + SLA_DAYS[priority]);
  return d.toISOString();
}

/** Ocorrência resolvida ou cancelada não atrasa mais. */
export function isTicketOpen(t: Ticket): boolean {
  return t.status === 'aberta' || t.status === 'em-andamento';
}

/** Dias de atraso da ocorrência — derivados, nunca gravados. */
export function ticketLateDays(t: Ticket, now: Date = NOW): number {
  if (!isTicketOpen(t)) return 0;
  const diff = now.getTime() - new Date(t.dueAt).getTime();
  return diff <= 0 ? 0 : Math.max(1, Math.floor(diff / DAY_MS));
}

export function isTicketLate(t: Ticket, now: Date = NOW): boolean {
  return ticketLateDays(t, now) > 0;
}

/** Horas que ainda restam do prazo (negativo quando estourou). */
export function ticketHoursLeft(t: Ticket, now: Date = NOW): number {
  return Math.round((new Date(t.dueAt).getTime() - now.getTime()) / 3_600_000);
}

export function openTickets(list: Ticket[]): Ticket[] {
  return list.filter(isTicketOpen);
}

export function ticketsOfUnit(list: Ticket[], unitId: number): Ticket[] {
  return list.filter((t) => t.unitId === unitId).sort((a, b) => b.openedAt.localeCompare(a.openedAt));
}

// =========================================================================
// Prestação de contas
// =========================================================================

export interface LedgerRow {
  category: string;
  /** Chave i18n do primeiro lançamento da rubrica, para a linha de detalhe. */
  label: string;
  amount: number;
  planned: number;
  /** Realizado − previsto. Em despesa, positivo é estouro. */
  variance: number;
  variancePercent: number;
  count: number;
}

export function ledgerRows(entries: Entry[], competence: string, kind: 'receita' | 'despesa'): LedgerRow[] {
  const map = new Map<string, LedgerRow>();
  for (const e of entries) {
    if (e.competence !== competence || e.kind !== kind) continue;
    const row = map.get(e.category) ?? {
      category: e.category,
      label: e.label,
      amount: 0,
      planned: 0,
      variance: 0,
      variancePercent: 0,
      count: 0,
    };
    row.amount += e.amount;
    row.planned += e.planned;
    row.count++;
    map.set(e.category, row);
  }
  return [...map.values()]
    .map((r) => {
      const amount = round2(r.amount);
      const planned = round2(r.planned);
      const variance = round2(amount - planned);
      return {
        ...r,
        amount,
        planned,
        variance,
        variancePercent: planned > 0 ? round2((variance / planned) * 100) : 0,
      };
    })
    .sort((a, b) => b.amount - a.amount);
}

export interface LedgerSummary {
  revenue: number;
  expense: number;
  /** Receitas − despesas. */
  balance: number;
  plannedRevenue: number;
  plannedExpense: number;
  plannedBalance: number;
  /** Saldo realizado − saldo previsto. */
  variance: number;
}

export function ledgerSummary(entries: Entry[], competence: string): LedgerSummary {
  let revenue = 0;
  let expense = 0;
  let plannedRevenue = 0;
  let plannedExpense = 0;
  for (const e of entries) {
    if (e.competence !== competence) continue;
    if (e.kind === 'receita') {
      revenue += e.amount;
      plannedRevenue += e.planned;
    } else {
      expense += e.amount;
      plannedExpense += e.planned;
    }
  }
  revenue = round2(revenue);
  expense = round2(expense);
  plannedRevenue = round2(plannedRevenue);
  plannedExpense = round2(plannedExpense);
  const balance = round2(revenue - expense);
  const plannedBalance = round2(plannedRevenue - plannedExpense);
  return {
    revenue,
    expense,
    balance,
    plannedRevenue,
    plannedExpense,
    plannedBalance,
    variance: round2(balance - plannedBalance),
  };
}

/** Série receita × despesa das competências informadas (mais antiga primeiro). */
export function revenueExpenseSeries(
  entries: Entry[],
  competences: string[]
): { labels: string[]; revenue: number[]; expense: number[]; balance: number[] } {
  const labels: string[] = [];
  const revenue: number[] = [];
  const expense: number[] = [];
  const balance: number[] = [];
  for (const c of [...competences].sort()) {
    const s = ledgerSummary(entries, c);
    labels.push(c);
    revenue.push(s.revenue);
    expense.push(s.expense);
    balance.push(s.balance);
  }
  return { labels, revenue, expense, balance };
}

// =========================================================================
// Avisos
// =========================================================================

export function recentNotices(list: Notice[], limit = 6): Notice[] {
  return [...list].sort((a, b) => b.at.localeCompare(a.at)).slice(0, limit);
}

export function noticesByCategory(list: Notice[], category: string): Notice[] {
  const rows = category === 'todas' ? list : list.filter((n) => n.category === category);
  return [...rows].sort((a, b) => b.at.localeCompare(a.at));
}
