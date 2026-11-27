import { Injectable, effect, signal } from '@angular/core';
import {
  ASSEMBLIES,
  BOOKINGS,
  COMMON_AREAS,
  CONDO,
  CURRENT_COMPETENCE,
  DOCUMENTS,
  DUES,
  ENTRIES,
  NOTICES,
  PEOPLE,
  TICKETS,
  UNITS,
} from '../data/mock';
import {
  apportion,
  assemblyQuorum,
  checkBooking,
  computeInterest,
  rateableExpense,
  ticketDueAt,
  unitById,
  voteEligibility,
  type BookingCheck,
  type BookingDraft,
  type VoteEligibility,
} from '../data/query';
import { NOW } from '@app/lib/clock';
import type {
  Assembly,
  Booking,
  CommonArea,
  CondoDoc,
  CondoSettings,
  Due,
  DueExtra,
  Entry,
  Notice,
  Person,
  Priority,
  Ticket,
  TicketKind,
  TicketStatus,
  Unit,
} from '../data/types';

const STORAGE_KEY = 'cd-data';

const nextId = (rows: { id: number }[]) => (rows.length ? Math.max(...rows.map((r) => r.id)) + 1 : 1);
const round2 = (v: number) => Math.round(v * 100) / 100;

export interface GenerateResult {
  ok: boolean;
  /** Quantas cotas foram emitidas. */
  created: number;
  /** Já existiam cotas nesta competência. */
  duplicated: boolean;
  expense: number;
  total: number;
}

export interface NewTicketInput {
  unitId: number;
  kind: TicketKind;
  title: string;
  description: string;
  priority: Priority;
  ownerId: number;
}

export interface VoteResult {
  ok: boolean;
  eligibility: VoteEligibility;
}

interface Snapshot {
  /** Carimbo do lote semeado; muda de mês, o estado persistido é descartado. */
  seedStamp: string;
  settings: CondoSettings;
  units: Unit[];
  people: Person[];
  dues: Due[];
  areas: CommonArea[];
  bookings: Booking[];
  assemblies: Assembly[];
  tickets: Ticket[];
  entries: Entry[];
  notices: Notice[];
  documents: CondoDoc[];
}

function seed(): Snapshot {
  return {
    seedStamp: CURRENT_COMPETENCE,
    settings: { ...CONDO },
    units: UNITS.map((u) => ({ ...u })),
    people: PEOPLE.map((p) => ({ ...p })),
    dues: DUES.map((d) => ({ ...d, extras: d.extras.map((e) => ({ ...e })) })),
    areas: COMMON_AREAS.map((a) => ({ ...a })),
    bookings: BOOKINGS.map((b) => ({ ...b })),
    assemblies: ASSEMBLIES.map((a) => ({
      ...a,
      agenda: a.agenda.map((i) => ({ ...i })),
      votes: a.votes.map((v) => ({ ...v })),
    })),
    tickets: TICKETS.map((t) => ({ ...t, log: t.log.map((l) => ({ ...l })) })),
    entries: ENTRIES.map((e) => ({ ...e })),
    notices: NOTICES.map((n) => ({ ...n })),
    documents: DOCUMENTS.map((d) => ({ ...d })),
  };
}

function loadPersisted(): Snapshot {
  const fallback = seed();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as { state?: Partial<Snapshot> } & Partial<Snapshot>;
      const s = parsed.state ?? parsed;
      // Os dados nascem relativos à âncora de agora. Se o mês virou desde a
      // última visita, o estado gravado descreve outro calendário — melhor
      // semear de novo do que mostrar uma competência que não existe mais.
      if (!s || s.seedStamp !== CURRENT_COMPETENCE) return fallback;
      return { ...fallback, ...s };
    }
  } catch {}
  return fallback;
}

@Injectable({ providedIn: 'root' })
export class CondoService {
  private initial = loadPersisted();

  readonly settings = signal<CondoSettings>(this.initial.settings);
  readonly units = signal<Unit[]>(this.initial.units);
  readonly people = signal<Person[]>(this.initial.people);
  readonly dues = signal<Due[]>(this.initial.dues);
  readonly areas = signal<CommonArea[]>(this.initial.areas);
  readonly bookings = signal<Booking[]>(this.initial.bookings);
  readonly assemblies = signal<Assembly[]>(this.initial.assemblies);
  readonly tickets = signal<Ticket[]>(this.initial.tickets);
  readonly entries = signal<Entry[]>(this.initial.entries);
  readonly notices = signal<Notice[]>(this.initial.notices);
  readonly documents = signal<CondoDoc[]>(this.initial.documents);

  constructor() {
    effect(() => {
      try {
        localStorage.setItem(
          STORAGE_KEY,
          JSON.stringify({
            seedStamp: CURRENT_COMPETENCE,
            settings: this.settings(),
            units: this.units(),
            people: this.people(),
            dues: this.dues(),
            areas: this.areas(),
            bookings: this.bookings(),
            assemblies: this.assemblies(),
            tickets: this.tickets(),
            entries: this.entries(),
            notices: this.notices(),
            documents: this.documents(),
          })
        );
      } catch {}
    });
  }

  // -------------------------------------------------------------------
  // Unidades
  // -------------------------------------------------------------------
  updateUnit(id: number, patch: Partial<Unit>) {
    this.units.update((list) => list.map((u) => (u.id === id ? { ...u, ...patch } : u)));
  }

  // -------------------------------------------------------------------
  // Cotas
  // -------------------------------------------------------------------

  /** Gera a cota da competência rateando a despesa pela fração ideal. */
  generateDues(competence: string): GenerateResult {
    const dues = this.dues();
    const entries = this.entries();
    const units = this.units();
    const settings = this.settings();
    const expense = rateableExpense(entries, competence);
    const existing = dues.filter((d) => d.competence === competence);
    if (existing.length > 0) {
      const total = round2(existing.reduce((s, d) => s + d.total, 0));
      return { ok: false, created: 0, duplicated: true, expense, total };
    }

    const ap = apportion(expense, units);
    const dueAt = new Date(
      Number(competence.slice(0, 4)),
      Number(competence.slice(5, 7)) - 1,
      settings.dueDay,
      12
    ).toISOString();

    let id = nextId(dues);
    const created: Due[] = ap.lines.map((line) => {
      const ordinary = line.amount;
      const reserveFund = round2((ordinary * settings.reserveFundPercent) / 100);
      const extras: DueExtra[] = [];
      const total = round2(ordinary + reserveFund);
      return {
        id: id++,
        unitId: line.unitId,
        competence,
        ordinary,
        reserveFund,
        extras,
        total,
        dueAt,
        status: 'aberta' as const,
        paidAt: null,
        interest: 0,
      };
    });

    this.dues.set([...dues, ...created]);
    return {
      ok: true,
      created: created.length,
      duplicated: false,
      expense,
      total: round2(created.reduce((s, d) => s + d.total, 0)),
    };
  }

  /** Baixa do pagamento: grava a data e os juros efetivamente cobrados. */
  payDue(dueId: number): Due | undefined {
    const dues = this.dues();
    const settings = this.settings();
    const due = dues.find((d) => d.id === dueId);
    if (!due || due.paidAt) return undefined;
    // Os juros só viram fato agora, na baixa. Até aqui eram cálculo.
    const charge = computeInterest(due, settings, NOW);
    const paid: Due = {
      ...due,
      paidAt: NOW.toISOString(),
      status: 'paga',
      interest: round2(charge.fine + charge.interest),
    };
    this.dues.set(dues.map((d) => (d.id === dueId ? paid : d)));
    return paid;
  }

  /** Desfaz a baixa (erro de conciliação). */
  reopenDue(dueId: number) {
    this.dues.update((dues) =>
      dues.map((d) => (d.id === dueId ? { ...d, paidAt: null, status: 'aberta' as const, interest: 0 } : d))
    );
  }

  /** Registra acordo — a cota deixa de contar como vencida. */
  setAgreement(dueId: number, on: boolean) {
    this.dues.update((dues) =>
      dues.map((d) => (d.id === dueId && !d.paidAt ? { ...d, status: on ? ('acordo' as const) : ('aberta' as const) } : d))
    );
  }

  // -------------------------------------------------------------------
  // Reservas
  // -------------------------------------------------------------------

  /** Cria a reserva se a regra deixar; devolve o mesmo relatório da tela. */
  requestBooking(draft: BookingDraft & { note?: string }): BookingCheck & { booking?: Booking } {
    const bookings = this.bookings();
    const areas = this.areas();
    const units = this.units();
    const area = areas.find((a) => a.id === draft.areaId);
    const check = checkBooking(draft, area, bookings, units, NOW);
    if (!check.ok || !area) return check;

    const booking: Booking = {
      id: nextId(bookings),
      areaId: draft.areaId,
      unitId: draft.unitId,
      date: draft.date,
      startHour: draft.startHour,
      endHour: draft.endHour,
      status: 'solicitada',
      fee: area.feeAmount,
      note: draft.note ?? '',
    };
    this.bookings.set([...bookings, booking]);
    return { ...check, booking };
  }

  /** Reconfere o conflito na aprovação — a agenda pode ter mudado. */
  approveBooking(id: number): BookingCheck {
    const bookings = this.bookings();
    const areas = this.areas();
    const units = this.units();
    const booking = bookings.find((b) => b.id === id);
    if (!booking) return { ok: false, issue: 'notFound' };
    const area = areas.find((a) => a.id === booking.areaId);
    // Reconferência: entre o pedido e a aprovação outra reserva pode ter
    // entrado na mesma faixa.
    const check = checkBooking(
      { ...booking, id: booking.id },
      area,
      bookings.filter((b) => b.id !== id),
      units,
      NOW
    );
    if (!check.ok) return check;
    this.bookings.set(bookings.map((b) => (b.id === id ? { ...b, status: 'aprovada' as const } : b)));
    return check;
  }

  rejectBooking(id: number) {
    this.bookings.update((list) => list.map((b) => (b.id === id ? { ...b, status: 'recusada' as const } : b)));
  }

  cancelBooking(id: number) {
    this.bookings.update((list) => list.map((b) => (b.id === id ? { ...b, status: 'cancelada' as const } : b)));
  }

  // -------------------------------------------------------------------
  // Assembleias
  // -------------------------------------------------------------------

  castVote(assemblyId: number, itemId: number, unitId: number, option: string): VoteResult {
    const assemblies = this.assemblies();
    const units = this.units();
    const dues = this.dues();
    const assembly = assemblies.find((a) => a.id === assemblyId);
    const unit = unitById(units, unitId);
    if (!assembly || !unit) {
      return { ok: false, eligibility: { allowed: false, reason: 'inactive' } };
    }
    const eligibility = voteEligibility(unit, assembly, itemId, dues, NOW);
    if (!eligibility.allowed) return { ok: false, eligibility };

    const updated: Assembly = {
      ...assembly,
      votes: [...assembly.votes, { itemId, unitId, option, at: NOW.toISOString() }],
    };
    this.assemblies.set(assemblies.map((a) => (a.id === assemblyId ? updated : a)));
    return { ok: true, eligibility };
  }

  /** Lavra a ata; só sai com o quórum atingido. */
  issueMinutes(assemblyId: number, text: string): boolean {
    const assemblies = this.assemblies();
    const units = this.units();
    const dues = this.dues();
    const assembly = assemblies.find((a) => a.id === assemblyId);
    if (!assembly || assembly.minutes) return false;
    if (!assemblyQuorum(assembly, units, dues, NOW).reached) return false;
    this.assemblies.set(assemblies.map((a) => (a.id === assemblyId ? { ...a, minutes: text } : a)));
    return true;
  }

  // -------------------------------------------------------------------
  // Ocorrências
  // -------------------------------------------------------------------

  openTicket(input: NewTicketInput): Ticket {
    const tickets = this.tickets();
    const units = this.units();
    const openedAt = NOW.toISOString();
    const unit = unitById(units, input.unitId);
    const ticket: Ticket = {
      id: nextId(tickets),
      unitId: input.unitId,
      openedById: unit?.residentIds[0] ?? 1,
      kind: input.kind,
      title: input.title,
      description: input.description,
      priority: input.priority,
      status: 'aberta',
      openedAt,
      // O prazo nasce da prioridade, nunca é digitado.
      dueAt: ticketDueAt(openedAt, input.priority),
      ownerId: input.ownerId,
      log: [{ at: openedAt, byId: unit?.residentIds[0] ?? 1, text: '#received' }],
    };
    this.tickets.set([ticket, ...tickets]);
    return ticket;
  }

  moveTicket(id: number, status: TicketStatus, byId = 1) {
    const token =
      status === 'em-andamento'
        ? '#assigned'
        : status === 'resolvida'
          ? '#closed'
          : status === 'cancelada'
            ? '#cancelled'
            : '#received';
    this.tickets.update((list) =>
      list.map((t) =>
        t.id === id ? { ...t, status, log: [...t.log, { at: NOW.toISOString(), byId, text: token }] } : t
      )
    );
  }

  assignTicket(id: number, ownerId: number) {
    this.tickets.update((list) =>
      list.map((t) =>
        t.id === id
          ? { ...t, ownerId, log: [...t.log, { at: NOW.toISOString(), byId: ownerId, text: '#assigned' }] }
          : t
      )
    );
  }

  addTicketNote(id: number, byId: number, text: string) {
    this.tickets.update((list) =>
      list.map((t) => (t.id === id ? { ...t, log: [...t.log, { at: NOW.toISOString(), byId, text }] } : t))
    );
  }

  // -------------------------------------------------------------------
  // Lançamentos e configurações
  // -------------------------------------------------------------------

  addEntry(entry: Omit<Entry, 'id'>): Entry {
    const entries = this.entries();
    const row: Entry = { ...entry, id: nextId(entries) };
    this.entries.set([...entries, row]);
    return row;
  }

  updateSettings(patch: Partial<CondoSettings>) {
    this.settings.update((s) => ({ ...s, ...patch }));
  }

  resetDemo() {
    const fresh = seed();
    this.settings.set(fresh.settings);
    this.units.set(fresh.units);
    this.people.set(fresh.people);
    this.dues.set(fresh.dues);
    this.areas.set(fresh.areas);
    this.bookings.set(fresh.bookings);
    this.assemblies.set(fresh.assemblies);
    this.tickets.set(fresh.tickets);
    this.entries.set(fresh.entries);
    this.notices.set(fresh.notices);
    this.documents.set(fresh.documents);
  }
}
