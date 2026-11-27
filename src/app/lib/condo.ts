import type {
  BookingStatus,
  DueStatus,
  NoticeCategory,
  Priority,
  TicketKind,
  TicketStatus,
  UnitKind,
} from '@app/core/data/types';

type BadgeColor = 'brand' | 'success' | 'warning' | 'error' | 'gray';

export const DUE_STATUSES: DueStatus[] = ['aberta', 'paga', 'vencida', 'acordo'];
export const BOOKING_STATUSES: BookingStatus[] = ['solicitada', 'aprovada', 'recusada', 'cancelada'];
export const TICKET_STATUSES: TicketStatus[] = ['aberta', 'em-andamento', 'resolvida', 'cancelada'];
export const PRIORITIES: Priority[] = ['alta', 'media', 'baixa'];
export const TICKET_KINDS: TicketKind[] = ['manutencao', 'barulho', 'seguranca', 'limpeza', 'outro'];
export const NOTICE_CATEGORIES: NoticeCategory[] = ['manutencao', 'seguranca', 'evento', 'geral'];

export const DUE_STATUS_COLOR: Record<DueStatus, BadgeColor> = {
  aberta: 'warning',
  paga: 'success',
  vencida: 'error',
  acordo: 'brand',
};

export const BOOKING_STATUS_COLOR: Record<BookingStatus, BadgeColor> = {
  solicitada: 'warning',
  aprovada: 'success',
  recusada: 'error',
  cancelada: 'gray',
};

/** Cor de fundo do bloco da reserva no calendário. */
export const BOOKING_STATUS_CHIP: Record<BookingStatus, string> = {
  solicitada: 'bg-warning-50 text-warning-700 dark:bg-warning-500/15 dark:text-warning-500',
  aprovada: 'bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-400',
  recusada: 'bg-error-50 text-error-700 line-through dark:bg-error-500/15 dark:text-error-500',
  cancelada: 'bg-gray-100 text-gray-500 line-through dark:bg-gray-800 dark:text-gray-400',
};

export const TICKET_STATUS_COLOR: Record<TicketStatus, BadgeColor> = {
  aberta: 'warning',
  'em-andamento': 'brand',
  resolvida: 'success',
  cancelada: 'gray',
};

export const PRIORITY_COLOR: Record<Priority, BadgeColor> = {
  alta: 'error',
  media: 'warning',
  baixa: 'gray',
};

export const PRIORITY_ICON: Record<Priority, string> = {
  alta: 'alert-triangle',
  media: 'alert-circle',
  baixa: 'info',
};

export const TICKET_KIND_ICON: Record<TicketKind, string> = {
  manutencao: 'wrench',
  barulho: 'volume',
  seguranca: 'shield',
  limpeza: 'broom',
  outro: 'inbox',
};

export const UNIT_KIND_ICON: Record<UnitKind, string> = {
  apartamento: 'home',
  cobertura: 'building',
  loja: 'store',
  garagem: 'car',
};

export const NOTICE_CATEGORY_ICON: Record<NoticeCategory, string> = {
  manutencao: 'wrench',
  seguranca: 'shield',
  evento: 'party',
  geral: 'megaphone',
};

export const NOTICE_CATEGORY_COLOR: Record<NoticeCategory, BadgeColor> = {
  manutencao: 'warning',
  seguranca: 'error',
  evento: 'brand',
  geral: 'gray',
};

/** Ícone de cada área comum, pelo slug. */
export const AREA_ICON: Record<string, string> = {
  salao: 'party',
  churrasqueira: 'flame',
  quadra: 'ball',
  piscina: 'droplet',
  coworking: 'laptop',
};

export const DOC_CATEGORY_ICON: Record<string, string> = {
  convencao: 'scale',
  regimento: 'clipboard',
  ata: 'gavel',
  balancete: 'pie-chart',
};

/** Andar legível: 0 vira "Térreo", 3 vira "3º andar". */
export function floorKey(floor: number): { key: string; params: { n: number } } {
  return floor === 0 ? { key: 'ground', params: { n: 0 } } : { key: 'upper', params: { n: floor } };
}

/** Fração ideal em porcentagem com quatro casas — como sai na convenção. */
export function fractionPercent(fraction: number, digits = 4): string {
  return (fraction * 100).toFixed(digits);
}

/** Nome curto do mês da competência, no idioma ativo. */
export function competenceMonth(competence: string, lang = 'pt-BR'): string {
  const [y, m] = competence.split('-').map(Number);
  const date = new Date(y, m - 1, 1);
  const locale = lang === 'pt-BR' ? 'pt-BR' : lang === 'es' ? 'es-ES' : 'en-US';
  return new Intl.DateTimeFormat(locale, { month: 'short', year: 'numeric' }).format(date);
}

/**
 * Texto semeado chega como `#chave` e é traduzido; o que o usuário digita
 * fica exatamente como digitou.
 */
export function seededToken(text: string): string | null {
  return text.startsWith('#') ? text.slice(1) : null;
}
