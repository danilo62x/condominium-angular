import { Injectable, effect, signal } from '@angular/core';
import { CLOSED_COMPETENCE, CURRENT_COMPETENCE } from '../data/mock';

const STORAGE_KEY = 'cd-filters';

interface Persisted {
  competence: string;
  block: string;
  areaId: number | 'todas';
}

const INITIAL: Persisted = {
  // A última competência fechada: é ela que tem cota paga, vencida e
  // acordo ao mesmo tempo, e é o balancete que já fechou.
  competence: CLOSED_COMPETENCE,
  block: 'todos',
  areaId: 'todas',
};

function load(): Persisted {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as { state?: Partial<Persisted> } & Partial<Persisted>;
      const s = parsed.state ?? parsed;
      // A competência gravada pode ser de um mês que já saiu da janela de
      // três meses; nesse caso volta para a corrente.
      return { ...INITIAL, ...s, competence: s.competence ?? CURRENT_COMPETENCE };
    }
  } catch {}
  return { ...INITIAL };
}

/**
 * Recortes compartilhados entre as telas da administração: a competência
 * (cotas, prestação de contas, calendário) e o bloco (unidades, cotas,
 * ocorrências). Ficam num serviço à parte para a escolha do síndico
 * atravessar a navegação sem virar parâmetro de rota.
 */
@Injectable({ providedIn: 'root' })
export class FiltersService {
  private initial = load();

  /** Competência `YYYY-MM` em foco. */
  readonly competence = signal(this.initial.competence);
  /** `todos` ou o identificador do bloco. */
  readonly block = signal(this.initial.block);
  /** `todas` ou o id da área comum, no calendário de reservas. */
  readonly areaId = signal<number | 'todas'>(this.initial.areaId);

  constructor() {
    effect(() => {
      try {
        localStorage.setItem(
          STORAGE_KEY,
          JSON.stringify({ competence: this.competence(), block: this.block(), areaId: this.areaId() })
        );
      } catch {}
    });
  }

  setCompetence(competence: string) {
    this.competence.set(competence);
  }
  setBlock(block: string) {
    this.block.set(block);
  }
  setAreaId(areaId: number | 'todas') {
    this.areaId.set(areaId);
  }
  reset() {
    this.competence.set(INITIAL.competence);
    this.block.set(INITIAL.block);
    this.areaId.set(INITIAL.areaId);
  }
}
