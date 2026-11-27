// =========================================================================
// Domínio do condomínio.
//
// Regra que atravessa o arquivo inteiro: nada que possa ser derivado fica
// gravado. `vencida` sai de `dueAt` + `paidAt`, os juros saem dos dias de
// atraso, o atraso da ocorrência sai da prioridade, o quórum sai da soma das
// frações que votaram. O que está gravado é fato consumado (o pagamento
// aconteceu, o voto foi registrado).
// =========================================================================

export type DueStatus = 'aberta' | 'paga' | 'vencida' | 'acordo';
export type BookingStatus = 'solicitada' | 'aprovada' | 'recusada' | 'cancelada';
export type TicketStatus = 'aberta' | 'em-andamento' | 'resolvida' | 'cancelada';
export type Priority = 'baixa' | 'media' | 'alta';
export type UnitKind = 'apartamento' | 'cobertura' | 'loja' | 'garagem';
export type PersonRole = 'proprietario' | 'morador' | 'sindico' | 'zelador' | 'conselho';
export type TicketKind = 'manutencao' | 'barulho' | 'seguranca' | 'limpeza' | 'outro';
export type AssemblyKind = 'ordinaria' | 'extraordinaria';
export type EntryKind = 'receita' | 'despesa';
export type NoticeCategory = 'manutencao' | 'seguranca' | 'evento' | 'geral';

export interface Vehicle {
  plate: string;
  model: string;
}

export interface Pet {
  name: string;
  /** Chave i18n em `pet.*`. */
  kind: string;
}

export interface Unit {
  id: number;
  /** Código visível: `A-101`, `B-002`. */
  code: string;
  /** Identificador do bloco: `A` ou `B`. */
  block: string;
  /** 0 = térreo. */
  floor: number;
  kind: UnitKind;
  areaM2: number;
  /**
   * Fração ideal em decimal (0.021345 = 2,1345%). A soma das 48 unidades
   * fecha exatamente 100% — `fractionSum()` confere isso em ppm inteiros.
   */
  fraction: number;
  ownerId: number;
  residentIds: number[];
  vehicles: Vehicle[];
  pets: Pet[];
  active: boolean;
}

export interface Person {
  id: number;
  name: string;
  avatar: string;
  email: string;
  phone: string;
  role: PersonRole;
}

export interface DueExtra {
  /** Chave i18n em `dues.extras.*`. */
  label: string;
  amount: number;
}

export interface Due {
  id: number;
  unitId: number;
  /** Competência `YYYY-MM`. */
  competence: string;
  /** Rateio pela fração ideal sobre a despesa rateável do mês. */
  ordinary: number;
  reserveFund: number;
  extras: DueExtra[];
  /** `ordinary + reserveFund + soma(extras)`, gravado para a segunda via. */
  total: number;
  dueAt: string;
  /**
   * Situação administrativa gravada: `aberta`, `paga` ou `acordo`. O estado
   * `vencida` NÃO é gravado — sai de `dueStatus()`, que compara `dueAt` com
   * a âncora de agora. Ler este campo direto na tela é bug.
   */
  status: DueStatus;
  paidAt: string | null;
  /**
   * Juros e multa efetivamente cobrados **na baixa** (fato consumado). Fica
   * 0 enquanto a cota está em aberto: o que a tela mostra de uma cota
   * vencida vem sempre de `computeInterest()`.
   */
  interest: number;
}

export interface CommonArea {
  id: number;
  slug: string;
  /** Chave i18n em `areas.items.<slug>.name`. */
  name: string;
  capacity: number;
  feeAmount: number;
  /** Chaves i18n em `areas.rules.*`. */
  rules: string[];
  /** Duração mínima da reserva, em horas. */
  minHours: number;
  /** Teto de reservas por unidade dentro do mês. */
  maxPerMonth: number;
  /** Sementes das fotos (helper de imagem por seed). */
  seeds: string[];
  /** Horário em que a área abre e fecha (hora cheia). */
  openHour: number;
  closeHour: number;
}

export interface Booking {
  id: number;
  areaId: number;
  unitId: number;
  /** `YYYY-MM-DD`. */
  date: string;
  startHour: number;
  endHour: number;
  status: BookingStatus;
  fee: number;
  /** Texto livre ou `#chave` traduzida em `bookings.notes.*`. */
  note: string;
}

export interface AgendaItem {
  id: number;
  /** Chave i18n em `assemblies.agenda.*.title`. */
  title: string;
  description: string;
  /** Chaves i18n em `assemblies.options.*`. */
  options: string[];
}

export interface Vote {
  itemId: number;
  unitId: number;
  option: string;
  at: string;
}

export interface Assembly {
  id: number;
  code: string;
  title: string;
  kind: AssemblyKind;
  calledAt: string;
  happensAt: string;
  /** Quórum exigido, em porcentagem da soma das frações ideais. */
  quorumPercent: number;
  agenda: AgendaItem[];
  votes: Vote[];
  /** Ata gravada; `null` enquanto não foi lavrada. */
  minutes: string | null;
}

export interface TicketLog {
  at: string;
  byId: number;
  /** Texto livre ou `#chave` traduzida em `tickets.log.*`. */
  text: string;
}

export interface Ticket {
  id: number;
  unitId: number;
  openedById: number;
  kind: TicketKind;
  title: string;
  description: string;
  priority: Priority;
  status: TicketStatus;
  openedAt: string;
  /** `openedAt + SLA_DAYS[priority]` — gerado pela mesma regra da tela. */
  dueAt: string;
  ownerId: number;
  log: TicketLog[];
}

export interface Entry {
  id: number;
  competence: string;
  kind: EntryKind;
  /** Rubrica: chave i18n em `ledger.categories.*`. */
  category: string;
  /** Chave i18n em `ledger.labels.*`. */
  label: string;
  amount: number;
  at: string;
  /** Previsto no orçamento aprovado, para o comparativo. */
  planned: number;
}

export interface Notice {
  id: number;
  title: string;
  body: string;
  category: NoticeCategory;
  at: string;
  /** Nome do anexo, ou `null`. */
  attachment: string | null;
}

export interface CondoDoc {
  id: number;
  /** Chave i18n em `documents.items.*`. */
  slug: string;
  category: 'convencao' | 'regimento' | 'ata' | 'balancete';
  at: string;
  pages: number;
  sizeKb: number;
}

/** Uma linha da memória de um cálculo (rateio, juros, quórum). */
export interface CalcLine {
  /** Chave i18n do texto da linha. */
  key: string;
  params?: Record<string, string | number>;
  amount: number;
  /** Linha de conferência (soma/diferença), destacada na tela. */
  check?: boolean;
}

/** Ponto de uma série de gráfico. */
export interface SeriesPoint {
  label: string;
  value: number;
}

/** Parâmetros financeiros do condomínio — editáveis em Configurações. */
export interface CondoSettings {
  name: string;
  cnpj: string;
  address: string;
  city: string;
  /** Percentual do fundo de reserva sobre a cota ordinária. */
  reserveFundPercent: number;
  /** Multa fixa sobre o valor da cota vencida, em porcentagem. */
  finePercent: number;
  /** Juros de mora ao mês, em porcentagem (aplicados pro rata die). */
  monthlyInterestPercent: number;
  /** Dia de vencimento da cota. */
  dueDay: number;
  managerId: number;
}
