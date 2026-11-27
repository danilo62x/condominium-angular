import { NOW, competenceOf, daysAgo, daysFromNow, isoDate } from '@app/lib/clock';
import { apportion, rateableExpense, ticketDueAt } from './query';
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
  Unit,
  UnitKind,
} from './types';

// =========================================================================
// Imagens — conjuntos Unsplash curados (IDs já verificados no monorepo).
// Fachada e áreas comuns saem de `city`/`work`; avatares de `people`.
// Nenhum serviço de placeholder.
// =========================================================================

const IMG: Record<string, string[]> = {
  city: ['1477959858617-67f85cf4f1df', '1496568816309-51d7c20e3b21', '1480714378408-67cf0d13bc1b'],
  work: [
    '1497366216548-37526070297c',
    '1497366811353-6870744d04b2',
    '1542744173-8e7e53415bb0',
    '1568992687947-868a62a9f521',
    '1521737711867-e3b97375f902',
    '1504384308090-c894fdcc538d',
    '1560264280-88b68371db39',
    '1486312338219-ce68d2c6f44d',
    '1521791136064-7986c2920216',
    '1560472354-b33ff0c44a43',
    '1516321318423-f06f85e504b3',
    '1600880292203-757bb62b4baf',
  ],
  people: [
    '1500648767791-00dcc994a43e',
    '1494790108377-be9c29b29330',
    '1507003211169-0a1dd7228f2d',
    '1438761681033-6461ffad8d80',
    '1633332755192-727a05c4013d',
    '1573496359142-b8d87734a5a2',
  ],
};

function imgHash(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return h;
}

function imgCategory(seed: string): string {
  const s = seed.toLowerCase();
  if (/avatar|conselho|morador|people|person|profile|sindico|staff|team|user|zelador/.test(s)) return 'people';
  if (/coworking|escritorio|reuniao|sala|work/.test(s)) return 'work';
  return 'city';
}

function unsplash(id: string, w: number, h: number): string {
  return `https://images.unsplash.com/photo-${id}?w=${w}&h=${h}&fit=crop&q=70&auto=format`;
}

/** URL determinística por seed — fachada, áreas comuns e avisos. */
export function cdImage(seed: string, w = 960, h = 640): string {
  const ids = IMG[imgCategory(seed)];
  return unsplash(ids[imgHash('cd-' + seed) % ids.length], w, h);
}

/** Avatar determinístico por seed. */
export function avatarUrl(seed: string, size = 120): string {
  return unsplash(IMG.people[imgHash('cd-av-' + seed) % IMG.people.length], size, size);
}

// =========================================================================
// PRNG determinístico — os dados nascem iguais em toda execução.
// =========================================================================

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const rnd = mulberry32(20260823);
const int = (min: number, max: number) => min + Math.floor(rnd() * (max - min + 1));
const pick = <T,>(list: readonly T[]): T => list[Math.floor(rnd() * list.length)];
const round2 = (v: number) => Math.round(v * 100) / 100;

// =========================================================================
// Competências — três meses, sempre relativos à âncora de agora.
// =========================================================================

/** Da mais antiga para a mais nova. A última é o mês corrente. */
export const COMPETENCES: string[] = [competenceOf(-2), competenceOf(-1), competenceOf(0)];
export const CURRENT_COMPETENCE = COMPETENCES[2];
/** Última competência fechada — a que a prestação de contas usa de referência. */
export const CLOSED_COMPETENCE = COMPETENCES[1];

export const CONDO: CondoSettings = {
  name: 'Residencial Alameda dos Ipês',
  cnpj: '18.402.775/0001-06',
  address: 'Rua das Acácias, 480 — Vila Mariana',
  city: 'São Paulo, SP',
  reserveFundPercent: 10,
  finePercent: 2,
  monthlyInterestPercent: 1,
  dueDay: 10,
  managerId: 1,
};

/**
 * Vencimento da competência: dia 10 do próprio mês. Quando o dia 10 já
 * passou (a competência corrente foi emitida depois), o boleto vence no dia
 * 10 do mês seguinte — é assim que a administradora reemite, e é o que
 * garante que a demonstração sempre tenha cotas em aberto.
 */
function dueDateFor(competence: string): string {
  const [y, m] = competence.split('-').map(Number);
  let d = new Date(y, m - 1, CONDO.dueDay, 12, 0, 0, 0);
  if (d.getTime() - NOW.getTime() < 3 * 86_400_000 && competence === CURRENT_COMPETENCE) {
    d = new Date(y, m, CONDO.dueDay, 12, 0, 0, 0);
  }
  return d.toISOString();
}

// =========================================================================
// Pessoas — 70 no total: síndico, zelador, conselho, proprietários e moradores.
// =========================================================================

const PERSON_NAMES: string[] = [
  'Marcos Aurélio Ribeiro',
  'Sebastião Lopes',
  'Cláudia Mendonça',
  'Otávio Bastos',
  'Rosana Pimentel',
  'Ana Paula Figueiredo',
  'Bruno Tavares',
  'Camila Rezende',
  'Daniel Moreira',
  'Eduarda Campos',
  'Fábio Nogueira',
  'Gabriela Assunção',
  'Henrique Barros',
  'Isabela Corrêa',
  'João Vitor Peixoto',
  'Karina Duarte',
  'Leandro Vasconcelos',
  'Mariana Coelho',
  'Nelson Aragão',
  'Olívia Ferrari',
  'Paulo Sérgio Antunes',
  'Queila Monteiro',
  'Rafael Siqueira',
  'Simone Andrade',
  'Thiago Vilela',
  'Úrsula Braga',
  'Vinícius Mota',
  'Wagner Escobar',
  'Yasmin Portela',
  'Zilda Carvalho',
  'Adriana Bittencourt',
  'Bernardo Quaresma',
  'Carolina Serpa',
  'Diego Lacerda',
  'Elisa Fontoura',
  'Felipe Rangel',
  'Giovana Teixeira',
  'Hugo Salgado',
  'Ivana Rocha',
  'Júlio César Prado',
  'Larissa Amorim',
  'Marcelo Guimarães',
  'Natália Bonfim',
  'Orlando Meireles',
  'Patrícia Vasques',
  'Ricardo Sampaio',
  'Sônia Machado',
  'Tadeu Albuquerque',
  'Alice Ramalho',
  'Bruna Cavalcanti',
  'Caio Belmonte',
  'Débora Pinheiro',
  'Emerson Fialho',
  'Flávia Trindade',
  'Gustavo Menezes',
  'Helena Vidigal',
  'Igor Palhares',
  'Joana Vilaça',
  'Kléber Estrela',
  'Luana Perdigão',
  'Murilo Caetano',
  'Nádia Sobral',
  'Otávio Franco',
  'Priscila Nogueira',
  'Renan Bezerra',
  'Sabrina Toledo',
  'Tomás Vergara',
  'Verônica Lousada',
  'Wesley Andrade',
  'Yara Bicalho',
];

function slugName(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .split(/\s+/)
    .slice(0, 2)
    .join('.');
}

function phone(i: number): string {
  const a = 90000 + ((i * 3719) % 9999);
  const b = 1000 + ((i * 977) % 8999);
  return `(11) ${a}-${b}`;
}

export const PEOPLE: Person[] = PERSON_NAMES.map((name, i) => {
  const id = i + 1;
  const role =
    id === 1 ? 'sindico' : id === 2 ? 'zelador' : id <= 5 ? 'conselho' : id <= 48 ? 'proprietario' : 'morador';
  return {
    id,
    name,
    avatar: avatarUrl(`pessoa-${id}`),
    email: id === 1 ? 'sindico@portaria.com' : `${slugName(name)}@exemplo.com.br`,
    phone: phone(id),
    role,
  };
});

// =========================================================================
// Unidades — 2 blocos, 48 unidades, frações ideais fechando 100%.
//
// A fração ideal sai da área privativa: `area / areaTotal`. O arredondamento
// para 6 casas sobra alguns ppm, e o resíduo vai inteiro para a maior
// unidade — a tela de unidades mostra essa conferência.
// =========================================================================

interface UnitSpec {
  block: string;
  floor: number;
  col: number;
  kind: UnitKind;
  area: number;
}

const SPECS: UnitSpec[] = [];

// Bloco A — 7 andares de apartamentos e 1 de coberturas.
const A_APT = [88, 72, 104];
const A_COB = [148, 132, 176];
for (let floor = 1; floor <= 7; floor++) {
  for (let col = 1; col <= 3; col++) SPECS.push({ block: 'A', floor, col, kind: 'apartamento', area: A_APT[col - 1] });
}
for (let col = 1; col <= 3; col++) SPECS.push({ block: 'A', floor: 8, col, kind: 'cobertura', area: A_COB[col - 1] });

// Bloco B — térreo comercial, 6 andares de apartamentos e 1 de coberturas.
SPECS.push({ block: 'B', floor: 0, col: 1, kind: 'loja', area: 54 });
SPECS.push({ block: 'B', floor: 0, col: 2, kind: 'loja', area: 46 });
SPECS.push({ block: 'B', floor: 0, col: 3, kind: 'garagem', area: 26 });
const B_APT = [68, 95, 61];
const B_COB = [138, 122, 160];
for (let floor = 1; floor <= 6; floor++) {
  for (let col = 1; col <= 3; col++) SPECS.push({ block: 'B', floor, col, kind: 'apartamento', area: B_APT[col - 1] });
}
for (let col = 1; col <= 3; col++) SPECS.push({ block: 'B', floor: 7, col, kind: 'cobertura', area: B_COB[col - 1] });

const TOTAL_AREA = SPECS.reduce((sum, s) => sum + s.area, 0);

/** Frações em ppm inteiros — a soma é forçada a 1.000.000. */
const PPM: number[] = SPECS.map((s) => Math.round((s.area / TOTAL_AREA) * 1_000_000));
const PPM_RESIDUE = 1_000_000 - PPM.reduce((a, b) => a + b, 0);
const BIGGEST_INDEX = SPECS.reduce((best, s, i) => (s.area > SPECS[best].area ? i : best), 0);
PPM[BIGGEST_INDEX] += PPM_RESIDUE;

const PLATE_LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
function plate(i: number): string {
  const l = (n: number) => PLATE_LETTERS[n % 26];
  return `${l(i * 7)}${l(i * 3 + 5)}${l(i * 11 + 2)}${(i * 13) % 10}${l(i * 5 + 1)}${(i * 17) % 10}${(i * 23) % 10}`;
}

const CAR_MODELS = [
  'Fiat Argo',
  'VW Polo',
  'Chevrolet Onix',
  'Honda Fit',
  'Toyota Corolla',
  'Renault Kwid',
  'Jeep Renegade',
  'Hyundai HB20',
  'Nissan Kicks',
  'Peugeot 208',
];
const PET_NAMES = ['Amora', 'Bidu', 'Cacau', 'Dolly', 'Estopa', 'Frida', 'Gaia', 'Hulk', 'Íris', 'Juca', 'Kiara', 'Lupi'];
const PET_KINDS = ['cachorro', 'gato', 'passaro'];

export const UNITS: Unit[] = SPECS.map((spec, i) => {
  const code = `${spec.block}-${spec.floor}${String(spec.col).padStart(2, '0')}`;
  // 43 proprietários (6..48) mais síndico e conselho; a unidade 48 fica com
  // um proprietário que já tem outra — é o caso de dois imóveis no prédio.
  let ownerId: number;
  if (i === 0) ownerId = 1;
  else if (i === 1) ownerId = 3;
  else if (i === 2) ownerId = 4;
  else if (i === 3) ownerId = 5;
  else if (i === 47) ownerId = 6;
  else ownerId = 6 + (i - 4);

  const rented = i % 7 === 3;
  const tenantId = 49 + (i % 22);
  const residentIds = rented ? [tenantId] : i % 5 === 2 ? [ownerId, 49 + ((i * 3) % 22)] : [ownerId];

  const vehicles =
    spec.kind === 'garagem'
      ? []
      : Array.from({ length: spec.kind === 'cobertura' ? 2 : i % 4 === 0 ? 0 : 1 }, (_, k) => ({
          plate: plate(i * 3 + k + 11),
          model: CAR_MODELS[(i + k) % CAR_MODELS.length],
        }));

  const pets =
    spec.kind === 'apartamento' || spec.kind === 'cobertura'
      ? Array.from({ length: i % 3 === 0 ? 1 : i % 9 === 4 ? 2 : 0 }, (_, k) => ({
          name: PET_NAMES[(i + k * 5) % PET_NAMES.length],
          kind: PET_KINDS[(i + k) % PET_KINDS.length],
        }))
      : [];

  return {
    id: i + 1,
    code,
    block: spec.block,
    floor: spec.floor,
    kind: spec.kind,
    areaM2: spec.area,
    fraction: PPM[i] / 1_000_000,
    ownerId,
    residentIds,
    vehicles,
    pets,
    active: true,
  };
});

// =========================================================================
// Áreas comuns
// =========================================================================

export const COMMON_AREAS: CommonArea[] = [
  {
    id: 1,
    slug: 'salao',
    name: 'Salão de festas',
    capacity: 60,
    feeAmount: 180,
    rules: ['cleaning', 'noise22', 'deposit', 'noSmoking'],
    minHours: 4,
    maxPerMonth: 1,
    seeds: ['salao-festas', 'salao-mesa', 'salao-varanda'],
    openHour: 10,
    closeHour: 23,
  },
  {
    id: 2,
    slug: 'churrasqueira',
    name: 'Churrasqueira',
    capacity: 20,
    feeAmount: 90,
    rules: ['cleaning', 'ownCharcoal', 'noise22'],
    minHours: 3,
    maxPerMonth: 2,
    seeds: ['churrasqueira', 'churrasqueira-varanda'],
    openHour: 10,
    closeHour: 22,
  },
  {
    id: 3,
    slug: 'quadra',
    name: 'Quadra poliesportiva',
    capacity: 16,
    feeAmount: 0,
    rules: ['sportShoes', 'noise22', 'kidsSupervised'],
    minHours: 1,
    maxPerMonth: 6,
    seeds: ['quadra-esportes', 'quadra-noite'],
    openHour: 7,
    closeHour: 22,
  },
  {
    id: 4,
    slug: 'piscina',
    name: 'Piscina',
    capacity: 30,
    feeAmount: 0,
    rules: ['medicalCert', 'kidsSupervised', 'noGlass', 'shower'],
    minHours: 2,
    maxPerMonth: 8,
    seeds: ['piscina', 'piscina-deck'],
    openHour: 8,
    closeHour: 21,
  },
  {
    id: 5,
    slug: 'coworking',
    name: 'Coworking',
    capacity: 12,
    feeAmount: 0,
    rules: ['silence', 'noFood', 'bookAhead'],
    minHours: 1,
    maxPerMonth: 10,
    seeds: ['coworking-sala', 'coworking-mesa', 'coworking-reuniao'],
    openHour: 7,
    closeHour: 22,
  },
];

// =========================================================================
// Lançamentos — despesas primeiro, porque a cota ordinária é o rateio delas.
// =========================================================================

interface Rubric {
  category: string;
  label: string;
  planned: number;
}

const EXPENSE_RUBRICS: Rubric[] = [
  { category: 'pessoal', label: 'payroll', planned: 21600 },
  { category: 'portaria', label: 'security', planned: 9800 },
  { category: 'agua', label: 'water', planned: 6900 },
  { category: 'limpeza', label: 'cleaning', planned: 5400 },
  { category: 'energia', label: 'power', planned: 4600 },
  { category: 'manutencao', label: 'upkeep', planned: 4200 },
  { category: 'elevador', label: 'elevator', planned: 3100 },
  { category: 'gas', label: 'gas', planned: 2400 },
  { category: 'administracao', label: 'management', planned: 2180 },
  { category: 'jardim', label: 'garden', planned: 1350 },
  { category: 'seguro', label: 'insurance', planned: 890 },
  { category: 'juridico', label: 'legal', planned: 750 },
];

let entryId = 1;
const EXPENSES: Entry[] = [];
for (const competence of COMPETENCES) {
  for (const r of EXPENSE_RUBRICS) {
    const factor = 0.9 + rnd() * 0.22;
    EXPENSES.push({
      id: entryId++,
      competence,
      kind: 'despesa',
      category: r.category,
      label: r.label,
      amount: round2(r.planned * factor),
      at: `${competence}-${String(int(3, 26)).padStart(2, '0')}T12:00:00.000Z`,
      planned: r.planned,
    });
  }
}

// =========================================================================
// Cotas — rateio pela fração ideal, competência a competência.
// =========================================================================

/** Obra da fachada rateada em 6 parcelas — entra como extra na cota. */
const FACADE_INSTALLMENT = 21600;

let dueId = 1;
export const DUES: Due[] = [];

/** Unidades que ficam com a cota da competência anterior vencida. */
const OVERDUE_UNITS = [7, 19, 26, 41];
/** Unidades com acordo registrado — vencidas, mas negociadas. */
const AGREEMENT_UNITS = [12, 33];
/** Unidades que pagaram a competência corrente antes do vencimento. */
const PAID_CURRENT = [1, 2, 3, 5, 8, 14, 21, 27, 34, 40, 46];
/** Unidades que pagaram com atraso a competência mais antiga. */
const PAID_LATE = [9, 18, 25, 37, 44];

COMPETENCES.forEach((competence, ci) => {
  const expense = rateableExpense(EXPENSES, competence);
  const ap = apportion(expense, UNITS);
  const dueAt = dueDateFor(competence);
  const facade = ci >= 1;

  for (const line of ap.lines) {
    const unit = UNITS.find((u) => u.id === line.unitId)!;
    const ordinary = line.amount;
    const reserveFund = round2((ordinary * CONDO.reserveFundPercent) / 100);
    const extras: DueExtra[] = [{ label: 'gas', amount: round2(28 + rnd() * 96) }];
    if (facade) extras.push({ label: 'facadeWork', amount: round2(FACADE_INSTALLMENT * unit.fraction) });
    const total = round2(ordinary + reserveFund + extras.reduce((s, e) => s + e.amount, 0));

    let status: Due['status'] = 'aberta';
    let paidAt: string | null = null;
    let interest = 0;

    if (ci === 0) {
      // Competência mais antiga: tudo quitado, alguns com atraso cobrado.
      const late = PAID_LATE.includes(unit.id);
      const offset = late ? int(4, 14) : -int(0, 7);
      const paid = new Date(dueAt);
      paid.setDate(paid.getDate() + offset);
      paidAt = paid.toISOString();
      status = 'paga';
      if (late) {
        const fine = round2((total * CONDO.finePercent) / 100);
        const moratorium = round2((total * (CONDO.monthlyInterestPercent / 30) * offset) / 100);
        interest = round2(fine + moratorium);
      }
    } else if (ci === 1) {
      if (OVERDUE_UNITS.includes(unit.id)) {
        status = 'aberta'; // `vencida` é derivado de dueAt + paidAt
      } else if (AGREEMENT_UNITS.includes(unit.id)) {
        status = 'acordo';
      } else {
        const paid = new Date(dueAt);
        paid.setDate(paid.getDate() - int(0, 6));
        paidAt = paid.toISOString();
        status = 'paga';
      }
    } else if (PAID_CURRENT.includes(unit.id)) {
      paidAt = daysAgo(int(1, 5));
      status = 'paga';
    }

    DUES.push({
      id: dueId++,
      unitId: unit.id,
      competence,
      ordinary,
      reserveFund,
      extras,
      total,
      dueAt,
      status,
      paidAt,
      interest,
    });
  }
});

// =========================================================================
// Reservas — 40 no total, entre o mês passado e o próximo.
// =========================================================================

const BOOKING_NOTES = ['birthday', 'kidsParty', 'meeting', 'training', 'family', ''];

let bookingId = 1;
export const BOOKINGS: Booking[] = [];

function pushBooking(areaId: number, unitId: number, dayOffset: number, startHour: number, hours: number) {
  const area = COMMON_AREAS.find((a) => a.id === areaId)!;
  const d = new Date(NOW);
  d.setDate(d.getDate() + dayOffset);
  const date = isoDate(d);
  const endHour = Math.min(area.closeHour, startHour + hours);

  // Nada de reserva sobreposta nos dados: a mesma regra da tela vale aqui.
  const clash = BOOKINGS.some(
    (b) =>
      b.areaId === areaId &&
      b.date === date &&
      (b.status === 'solicitada' || b.status === 'aprovada') &&
      startHour < b.endHour &&
      endHour > b.startHour
  );
  if (clash) return;

  const past = dayOffset < 0;
  const status: Booking['status'] = past
    ? 'aprovada'
    : dayOffset < 3
      ? 'aprovada'
      : bookingId % 9 === 0
        ? 'recusada'
        : bookingId % 5 === 0
          ? 'solicitada'
          : 'aprovada';

  BOOKINGS.push({
    id: bookingId++,
    areaId,
    unitId,
    date,
    startHour,
    endHour,
    status,
    fee: area.feeAmount,
    note: pick(BOOKING_NOTES) ? `#${pick(BOOKING_NOTES)}` : '',
  });
}

const BOOKING_PLAN: [number, number, number, number, number][] = [
  [1, 5, -26, 18, 5],
  [1, 12, -19, 19, 4],
  [1, 23, -12, 18, 5],
  [1, 31, -5, 19, 4],
  [1, 8, 4, 18, 5],
  [1, 17, 11, 19, 4],
  [1, 44, 19, 18, 5],
  [1, 2, 26, 19, 4],
  [2, 3, -24, 12, 4],
  [2, 14, -17, 12, 5],
  [2, 27, -10, 18, 4],
  [2, 36, -3, 12, 4],
  [2, 9, 1, 12, 5],
  [2, 21, 6, 18, 4],
  [2, 33, 13, 12, 4],
  [2, 40, 20, 18, 4],
  [2, 11, 27, 12, 5],
  [3, 6, -20, 9, 2],
  [3, 15, -13, 17, 2],
  [3, 28, -6, 9, 2],
  [3, 37, -2, 19, 2],
  [3, 4, 2, 9, 2],
  [3, 18, 5, 17, 2],
  [3, 25, 9, 19, 2],
  [3, 43, 16, 9, 2],
  [3, 30, 23, 17, 2],
  [4, 7, -22, 10, 3],
  [4, 16, -9, 14, 3],
  [4, 29, -1, 10, 3],
  [4, 10, 3, 14, 3],
  [4, 22, 8, 10, 3],
  [4, 35, 15, 14, 3],
  [4, 47, 22, 10, 3],
  [5, 13, -15, 8, 4],
  [5, 24, -8, 13, 3],
  [5, 32, -4, 8, 4],
  [5, 19, 1, 13, 3],
  [5, 26, 7, 8, 4],
  [5, 38, 14, 13, 3],
  [5, 45, 21, 8, 4],
  [5, 20, 28, 13, 3],
];
for (const [areaId, unitId, offset, start, hours] of BOOKING_PLAN) {
  pushBooking(areaId, unitId, offset, start, hours);
}

// =========================================================================
// Assembleias — uma encerrada com ata, uma em votação e uma convocada.
// =========================================================================

/**
 * Escolhe unidades até a soma das frações chegar perto do alvo em ppm.
 * É assim que a assembleia em votação nasce logo abaixo do quórum: dois ou
 * três votos na tela fecham a conta e liberam a ata.
 */
function unitsUntil(targetPpm: number, skip: number[] = []): number[] {
  const ids: number[] = [];
  let acc = 0;
  for (const u of UNITS) {
    if (skip.includes(u.id)) continue;
    const ppm = Math.round(u.fraction * 1_000_000);
    if (acc + ppm > targetPpm) continue;
    ids.push(u.id);
    acc += ppm;
    if (acc >= targetPpm - 3000) break;
  }
  return ids;
}

const BLOCKED_FROM_VOTE = [...OVERDUE_UNITS];

const ASSEMBLY_1_VOTERS = unitsUntil(632_000, BLOCKED_FROM_VOTE);
// Fica em ~48% contra um quórum de 50%: falta pouco, e a tela mostra quanto.
const ASSEMBLY_2_VOTERS = unitsUntil(482_000, BLOCKED_FROM_VOTE);

export const ASSEMBLIES: Assembly[] = [
  {
    id: 1,
    code: 'AGO-2026-01',
    title: 'Assembleia geral ordinária — prestação de contas e orçamento',
    kind: 'ordinaria',
    calledAt: daysAgo(64, 9),
    happensAt: daysAgo(44, 19),
    quorumPercent: 50,
    agenda: [
      {
        id: 1,
        title: 'accounts',
        description:
          'Apreciação das contas do exercício anterior, com o parecer do conselho fiscal e o balancete consolidado.',
        options: ['approve', 'reject', 'abstain'],
      },
      {
        id: 2,
        title: 'budget',
        description:
          'Aprovação da previsão orçamentária e do valor da cota ordinária para os próximos doze meses.',
        options: ['approve', 'reject', 'abstain'],
      },
      {
        id: 3,
        title: 'council',
        description: 'Eleição dos três membros do conselho fiscal para o mandato de um ano.',
        options: ['chapaA', 'chapaB', 'abstain'],
      },
    ],
    votes: [],
    minutes:
      'Aos quarenta e quatro dias antes desta data, em segunda convocação, reuniram-se os condôminos do Residencial Alameda dos Ipês. Verificado o quórum pela soma das frações ideais presentes, o síndico abriu os trabalhos. As contas do exercício foram aprovadas, bem como a previsão orçamentária apresentada. Foi eleito o conselho fiscal para o mandato de um ano. Nada mais havendo a tratar, lavrou-se a presente ata.',
  },
  {
    id: 2,
    code: 'AGE-2026-02',
    title: 'Assembleia geral extraordinária — obra da fachada e portaria remota',
    kind: 'extraordinaria',
    calledAt: daysAgo(21, 9),
    happensAt: daysAgo(2, 19),
    quorumPercent: 50,
    agenda: [
      {
        id: 1,
        title: 'facade',
        description:
          'Contratação da empresa vencedora da concorrência para a recuperação da fachada, em seis parcelas rateadas pela fração ideal.',
        options: ['approve', 'reject', 'abstain'],
      },
      {
        id: 2,
        title: 'remoteConcierge',
        description:
          'Substituição da portaria presencial noturna por portaria remota com clausura e monitoramento em tempo real.',
        options: ['approve', 'reject', 'abstain'],
      },
      {
        id: 3,
        title: 'petRules',
        description: 'Revisão do capítulo do regimento interno que trata da circulação de animais nas áreas comuns.',
        options: ['approve', 'reject', 'abstain'],
      },
    ],
    votes: [],
    minutes: null,
  },
  {
    id: 3,
    code: 'AGE-2026-03',
    title: 'Assembleia geral extraordinária — reforma do playground',
    kind: 'extraordinaria',
    calledAt: daysAgo(3, 9),
    happensAt: daysFromNow(18, 19),
    quorumPercent: 33.34,
    agenda: [
      {
        id: 1,
        title: 'playground',
        description:
          'Uso do saldo do fundo de reserva na troca do piso e dos brinquedos do playground, conforme três orçamentos anexos.',
        options: ['approve', 'reject', 'abstain'],
      },
      {
        id: 2,
        title: 'shadeSail',
        description: 'Instalação de cobertura de sombreamento sobre a área do playground e a piscina infantil.',
        options: ['approve', 'reject', 'abstain'],
      },
    ],
    votes: [],
    minutes: null,
  },
];

function seedVotes(assembly: Assembly, voters: number[], daysBack: number) {
  for (const item of assembly.agenda) {
    voters.forEach((unitId, i) => {
      const r = (i * 7 + item.id * 3) % 10;
      const option = r < 7 ? item.options[0] : r < 9 ? item.options[1] : item.options[2];
      assembly.votes.push({
        itemId: item.id,
        unitId,
        option,
        at: daysAgo(daysBack - (i % 3), 20),
      });
    });
  }
}

seedVotes(ASSEMBLIES[0], ASSEMBLY_1_VOTERS, 44);
seedVotes(ASSEMBLIES[1], ASSEMBLY_2_VOTERS, 2);

// Um voto registrado antes de a unidade ficar inadimplente: a apuração
// descarta e a tela diz quantos votos caíram por esse motivo.
ASSEMBLIES[1].votes.push({
  itemId: 1,
  unitId: OVERDUE_UNITS[0],
  option: 'approve',
  at: daysAgo(2, 21),
});

// =========================================================================
// Ocorrências — 30 chamados, com prazo derivado da prioridade.
// =========================================================================

interface TicketSeed {
  unitId: number;
  kind: Ticket['kind'];
  title: string;
  description: string;
  priority: Priority;
  status: Ticket['status'];
  daysAgo: number;
  /**
   * Abertura em horas, para os chamados que ainda estão dentro do prazo.
   * Uma ocorrência de prioridade alta tem um dia de prazo: em dias inteiros
   * ela nasceria sempre atrasada, e o pátio de exemplo ficaria vermelho.
   */
  hoursAgo?: number;
  ownerId: number;
}

const TICKET_SEEDS: TicketSeed[] = [
  { unitId: 5, kind: 'manutencao', title: 'Infiltração no teto do banheiro social', description: 'Mancha de umidade aumentando desde a última chuva forte; parece vir da prumada da unidade de cima.', priority: 'alta', status: 'em-andamento', daysAgo: 3, ownerId: 2 },
  { unitId: 12, kind: 'barulho', title: 'Obra fora do horário permitido', description: 'Furadeira depois das 22h por três noites seguidas no andar de cima.', priority: 'media', status: 'resolvida', daysAgo: 18, ownerId: 1 },
  { unitId: 19, kind: 'seguranca', title: 'Portão da garagem não fecha por completo', description: 'O portão trava a dez centímetros do fim do curso e fica aberto até alguém empurrar.', priority: 'alta', status: 'resolvida', daysAgo: 22, ownerId: 2 },
  { unitId: 27, kind: 'limpeza', title: 'Lixeira do subsolo transbordando', description: 'A coleta não passou na segunda e o cheiro tomou o corredor do estacionamento.', priority: 'media', status: 'resolvida', daysAgo: 14, ownerId: 2 },
  { unitId: 33, kind: 'manutencao', title: 'Lâmpada queimada na escada de emergência', description: 'Dois lances sem iluminação entre o 4º e o 6º andar do bloco B.', priority: 'baixa', status: 'aberta', daysAgo: 4, ownerId: 2 },
  { unitId: 41, kind: 'manutencao', title: 'Elevador social parando fora do nível', description: 'Desnível de uns três centímetros na parada do térreo; já tropeçaram duas vezes.', priority: 'alta', status: 'em-andamento', daysAgo: 2, ownerId: 1 },
  { unitId: 8, kind: 'barulho', title: 'Festa no salão além do horário', description: 'Som alto até depois da uma da manhã no sábado.', priority: 'media', status: 'resolvida', daysAgo: 26, ownerId: 1 },
  { unitId: 15, kind: 'seguranca', title: 'Interfone da unidade sem áudio', description: 'A imagem aparece, mas não sai som nos dois sentidos.', priority: 'media', status: 'em-andamento', daysAgo: 1, hoursAgo: 20, ownerId: 2 },
  { unitId: 22, kind: 'limpeza', title: 'Área da piscina com folhas acumuladas', description: 'O deck ficou escorregadio depois do vendaval de terça.', priority: 'baixa', status: 'resolvida', daysAgo: 11, ownerId: 2 },
  { unitId: 30, kind: 'manutencao', title: 'Vazamento no registro da coluna de água fria', description: 'Gotejamento constante no shaft do 3º andar, com marca no forro.', priority: 'alta', status: 'aberta', daysAgo: 4, ownerId: 2 },
  { unitId: 37, kind: 'outro', title: 'Vaga de visitante ocupada por morador', description: 'O mesmo carro passa a noite na vaga rotativa há uma semana.', priority: 'baixa', status: 'em-andamento', daysAgo: 5, ownerId: 1 },
  { unitId: 44, kind: 'manutencao', title: 'Bomba do reservatório com ruído anormal', description: 'Barulho metálico ao ligar, principalmente de manhã cedo.', priority: 'alta', status: 'resolvida', daysAgo: 30, ownerId: 2 },
  { unitId: 3, kind: 'seguranca', title: 'Câmera do hall de entrada desalinhada', description: 'A câmera aponta para o teto desde a limpeza da última semana.', priority: 'media', status: 'aberta', daysAgo: 2, hoursAgo: 30, ownerId: 2 },
  { unitId: 10, kind: 'limpeza', title: 'Corredor do 2º andar sem limpeza há dias', description: 'Poeira e marcas de sapato acumuladas desde a última sexta.', priority: 'baixa', status: 'aberta', daysAgo: 3, ownerId: 2 },
  { unitId: 18, kind: 'barulho', title: 'Cachorro latindo à noite', description: 'Latidos entre meia-noite e três da manhã, aparentemente sozinho no apartamento.', priority: 'media', status: 'em-andamento', daysAgo: 7, ownerId: 1 },
  { unitId: 25, kind: 'manutencao', title: 'Torneira do salão de festas pingando', description: 'Pinga desde o último evento; a bucha parece gasta.', priority: 'baixa', status: 'resolvida', daysAgo: 16, ownerId: 2 },
  { unitId: 32, kind: 'outro', title: 'Encomenda entregue na unidade errada', description: 'A portaria registrou a entrega no B-402 e o pacote era do B-302.', priority: 'media', status: 'resolvida', daysAgo: 20, ownerId: 1 },
  { unitId: 39, kind: 'seguranca', title: 'Porta corta-fogo escorada aberta', description: 'A porta do 5º andar segue escorada com um extintor.', priority: 'alta', status: 'resolvida', daysAgo: 24, ownerId: 2 },
  { unitId: 46, kind: 'manutencao', title: 'Piso do playground soltando', description: 'Duas placas de piso emborrachado descolaram nas beiradas.', priority: 'media', status: 'aberta', daysAgo: 2, ownerId: 2 },
  { unitId: 2, kind: 'limpeza', title: 'Caixa de gordura com odor forte', description: 'Cheiro chegando ao hall de serviço do bloco A no fim da tarde.', priority: 'media', status: 'em-andamento', daysAgo: 1, hoursAgo: 10, ownerId: 2 },
  { unitId: 9, kind: 'manutencao', title: 'Automatizador do portão social falhando', description: 'Precisa de duas ou três tentativas no controle para abrir.', priority: 'media', status: 'aberta', daysAgo: 5, ownerId: 2 },
  { unitId: 16, kind: 'barulho', title: 'Skate na garagem à noite', description: 'Adolescentes usando a rampa do subsolo depois das 22h.', priority: 'baixa', status: 'resolvida', daysAgo: 28, ownerId: 1 },
  { unitId: 23, kind: 'seguranca', title: 'Cancela quebrando o braço', description: 'O braço da cancela de saída bateu no capô de um carro na terça.', priority: 'alta', status: 'em-andamento', daysAgo: 1, hoursAgo: 6, ownerId: 2 },
  { unitId: 29, kind: 'outro', title: 'Solicitação de segunda via de boleto', description: 'O morador não recebeu o boleto por e-mail nesta competência.', priority: 'baixa', status: 'resolvida', daysAgo: 13, ownerId: 1 },
  { unitId: 36, kind: 'manutencao', title: 'Grelha do ralo da churrasqueira solta', description: 'A grelha se desloca ao pisar e já causou um tropeço.', priority: 'media', status: 'aberta', daysAgo: 2, ownerId: 2 },
  { unitId: 42, kind: 'limpeza', title: 'Vidros da fachada do hall manchados', description: 'Marcas de chuva e poeira desde antes da última assembleia.', priority: 'baixa', status: 'em-andamento', daysAgo: 15, ownerId: 2 },
  { unitId: 47, kind: 'seguranca', title: 'Luz de emergência da escada apagada', description: 'A luminária autônoma do 7º andar não acende no teste.', priority: 'alta', status: 'aberta', daysAgo: 1, hoursAgo: 14, ownerId: 2 },
  { unitId: 6, kind: 'manutencao', title: 'Rachadura no muro do jardim', description: 'Trinca vertical de uns quarenta centímetros perto do portão de serviço.', priority: 'media', status: 'aberta', daysAgo: 1, ownerId: 2 },
  { unitId: 13, kind: 'outro', title: 'Pedido de vaga extra para visitante', description: 'Solicitação de reserva de vaga rotativa para uma mudança no sábado.', priority: 'baixa', status: 'cancelada', daysAgo: 19, ownerId: 1 },
  { unitId: 20, kind: 'barulho', title: 'Mudança fora do horário combinado', description: 'Caminhão descarregando às 7h de domingo, com o elevador de serviço travado.', priority: 'media', status: 'resolvida', daysAgo: 21, ownerId: 1 },
];

const LOG_TOKENS = ['received', 'assigned', 'visited', 'quoted', 'scheduled', 'fixed', 'closed', 'waiting'];

export const TICKETS: Ticket[] = TICKET_SEEDS.map((seed, i) => {
  const openedAt =
    seed.hoursAgo != null
      ? new Date(NOW.getTime() - seed.hoursAgo * 3_600_000).toISOString()
      : daysAgo(seed.daysAgo, 9 + (i % 8));
  const openedMs = new Date(openedAt).getTime();
  const openedById = UNITS[seed.unitId - 1].residentIds[0];
  const log = [{ at: openedAt, byId: openedById, text: '#received' }];
  // O histórico nunca pode passar da âncora de agora: um andamento com data
  // no futuro é o tipo de detalhe que denuncia dado de mentira.
  const stamp = (hours: number) => new Date(Math.min(NOW.getTime(), openedMs + hours * 3_600_000)).toISOString();
  const steps = seed.status === 'aberta' ? 0 : seed.status === 'em-andamento' ? 1 : 2;
  for (let s = 0; s < steps; s++) {
    log.push({ at: stamp((s + 1) * 10), byId: seed.ownerId, text: `#${LOG_TOKENS[(i + s + 1) % LOG_TOKENS.length]}` });
  }
  if (seed.status === 'resolvida') {
    log.push({ at: stamp(34), byId: seed.ownerId, text: '#closed' });
  }
  return {
    id: i + 1,
    unitId: seed.unitId,
    openedById,
    kind: seed.kind,
    title: seed.title,
    description: seed.description,
    priority: seed.priority,
    status: seed.status,
    openedAt,
    dueAt: ticketDueAt(openedAt, seed.priority),
    ownerId: seed.ownerId,
    log,
  };
});

// =========================================================================
// Receitas — dependem das cotas pagas e das reservas do mês.
// =========================================================================

const REVENUES: Entry[] = [];
for (const competence of COMPETENCES) {
  const dues = DUES.filter((d) => d.competence === competence);
  const issued = round2(dues.reduce((s, d) => s + d.total, 0));
  const collected = round2(dues.filter((d) => d.paidAt).reduce((s, d) => s + d.total, 0));
  const interest = round2(dues.reduce((s, d) => s + d.interest, 0));
  const bookingFees = round2(
    BOOKINGS.filter((b) => b.status === 'aprovada' && b.date.slice(0, 7) === competence).reduce(
      (s, b) => s + b.fee,
      0
    )
  );
  const fund = round2(dues.reduce((s, d) => s + d.reserveFund, 0));

  REVENUES.push({
    id: entryId++,
    competence,
    kind: 'receita',
    category: 'cotas',
    label: 'quotas',
    amount: collected,
    at: `${competence}-15T12:00:00.000Z`,
    planned: issued,
  });
  REVENUES.push({
    id: entryId++,
    competence,
    kind: 'receita',
    category: 'reservas',
    label: 'bookingFees',
    amount: bookingFees,
    at: `${competence}-20T12:00:00.000Z`,
    planned: 540,
  });
  REVENUES.push({
    id: entryId++,
    competence,
    kind: 'receita',
    category: 'multas',
    label: 'penalties',
    amount: round2(interest + 120 * rnd()),
    at: `${competence}-22T12:00:00.000Z`,
    planned: 260,
  });
  REVENUES.push({
    id: entryId++,
    competence,
    kind: 'receita',
    category: 'rendimento',
    label: 'fundYield',
    amount: round2(fund * (0.008 + rnd() * 0.006) + 310),
    at: `${competence}-28T12:00:00.000Z`,
    planned: 420,
  });
}

export const ENTRIES: Entry[] = [...EXPENSES, ...REVENUES];

// =========================================================================
// Avisos
// =========================================================================

export const NOTICES: Notice[] = [
  {
    id: 1,
    title: 'Limpeza dos reservatórios na quinta-feira',
    body: 'A água será interrompida das 8h às 14h para a limpeza semestral dos reservatórios. Guarde água para o consumo do período e evite ligar a máquina de lavar nesse intervalo.',
    category: 'manutencao',
    at: daysAgo(2, 9),
    attachment: 'cronograma-limpeza-reservatorios.pdf',
  },
  {
    id: 2,
    title: 'Nova portaria remota entra em operação no período noturno',
    body: 'A partir do dia 1º, o acesso entre 22h e 6h passa a ser feito por clausura com identificação remota. Cadastre a biometria com o zelador antes da virada.',
    category: 'seguranca',
    at: daysAgo(4, 14),
    attachment: null,
  },
  {
    id: 3,
    title: 'Festa junina do condomínio no salão e na quadra',
    body: 'Confirmação de presença com o conselho até o dia 20. Cada unidade pode levar dois convidados, e a quadra ficará reservada das 16h às 22h.',
    category: 'evento',
    at: daysAgo(6, 11),
    attachment: 'convite-festa-junina.pdf',
  },
  {
    id: 4,
    title: 'Obra da fachada começa pelo bloco A',
    body: 'A montagem do balancim ocupa duas vagas do estacionamento descoberto por seis semanas. As unidades afetadas foram avisadas individualmente.',
    category: 'manutencao',
    at: daysAgo(9, 10),
    attachment: 'cronograma-fachada.pdf',
  },
  {
    id: 5,
    title: 'Troca das fechaduras do salão e da churrasqueira',
    body: 'As chaves antigas deixam de funcionar no dia 15. A retirada da nova chave é feita na portaria mediante assinatura do responsável pela unidade.',
    category: 'seguranca',
    at: daysAgo(12, 16),
    attachment: null,
  },
  {
    id: 6,
    title: 'Coleta seletiva passa a ser às terças e sextas',
    body: 'O contêiner azul sai do subsolo às 7h nesses dias. Recicláveis molhados contaminam o lote inteiro, então escorra antes de descartar.',
    category: 'geral',
    at: daysAgo(15, 8),
    attachment: null,
  },
  {
    id: 7,
    title: 'Manutenção preventiva dos elevadores',
    body: 'Cada elevador ficará parado por meio período. O cronograma detalhado está afixado nos halls e anexado a este comunicado.',
    category: 'manutencao',
    at: daysAgo(18, 9),
    attachment: 'preventiva-elevadores.pdf',
  },
  {
    id: 8,
    title: 'Aula aberta de ginástica na quadra aos sábados',
    body: 'Turma das 9h às 10h, com vagas limitadas por ordem de inscrição na portaria. A atividade é gratuita para moradores.',
    category: 'evento',
    at: daysAgo(21, 15),
    attachment: null,
  },
  {
    id: 9,
    title: 'Regras de circulação de animais nas áreas comuns',
    body: 'Cães devem circular com guia curta e focinheira quando exigido pelo porte. O elevador de serviço é o caminho recomendado nos horários de pico.',
    category: 'geral',
    at: daysAgo(25, 13),
    attachment: 'regimento-animais.pdf',
  },
  {
    id: 10,
    title: 'Simulado de evacuação com a brigada',
    body: 'O alarme será acionado às 10h. A participação é voluntária, mas recomendada para quem nunca fez o percurso até o ponto de encontro.',
    category: 'seguranca',
    at: daysAgo(29, 10),
    attachment: null,
  },
  {
    id: 11,
    title: 'Piscina fechada para tratamento de água',
    body: 'Fechada por 48 horas para correção de pH e troca do elemento filtrante. A área do deck segue liberada para uso.',
    category: 'manutencao',
    at: daysAgo(33, 12),
    attachment: null,
  },
  {
    id: 12,
    title: 'Prestação de contas do trimestre disponível',
    body: 'O balancete consolidado está na área de documentos e ficará afixado no hall por trinta dias. Dúvidas podem ser encaminhadas ao conselho fiscal.',
    category: 'geral',
    at: daysAgo(37, 17),
    attachment: 'balancete-trimestral.pdf',
  },
];

// =========================================================================
// Documentos abertos para leitura
// =========================================================================

export const DOCUMENTS: CondoDoc[] = [
  { id: 1, slug: 'convencao', category: 'convencao', at: daysAgo(1180, 10), pages: 34, sizeKb: 812 },
  { id: 2, slug: 'regimento', category: 'regimento', at: daysAgo(410, 10), pages: 22, sizeKb: 546 },
  { id: 3, slug: 'ataOrdinaria', category: 'ata', at: daysAgo(44, 21), pages: 6, sizeKb: 214 },
  { id: 4, slug: 'ataAnterior', category: 'ata', at: daysAgo(409, 21), pages: 8, sizeKb: 268 },
  { id: 5, slug: 'balanceteAtual', category: 'balancete', at: daysAgo(20, 11), pages: 12, sizeKb: 388 },
  { id: 6, slug: 'balanceteAnterior', category: 'balancete', at: daysAgo(50, 11), pages: 12, sizeKb: 376 },
  { id: 7, slug: 'orcamento', category: 'balancete', at: daysAgo(60, 11), pages: 9, sizeKb: 296 },
  { id: 8, slug: 'laudoFachada', category: 'balancete', at: daysAgo(88, 11), pages: 18, sizeKb: 1240 },
];

// =========================================================================
// Conteúdo do site público
// =========================================================================

/** Números que o site mostra no herói — todos derivados dos dados. */
export const HOME_SEEDS = {
  hero: 'fachada-predio',
  about: 'hall-entrada',
};

export const HOW_STEPS = ['request', 'check', 'approve'] as const;
export const CONTACT_CHANNELS = ['office', 'concierge', 'emergency'] as const;
