import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslocoModule, TranslocoService } from '@jsverse/transloco';
import { PageHeaderComponent } from '@app/components/app/page-header.component';
import { IconComponent } from '@app/components/ui/icon-base.component';
import { BadgeComponent } from '@app/components/ui/badge.component';
import { EmptyStateComponent } from '@app/components/ui/empty-state.component';
import { QuorumMeterComponent } from '@app/components/cd/quorum-meter.component';
import { VoteTallyComponent } from '@app/components/cd/vote-tally.component';
import { CondoService } from '@app/core/services/condo.service';
import { UiService } from '@app/core/services/ui.service';
import {
  assemblyPhase,
  assemblyQuorum,
  canIssueMinutes,
  sortUnits,
  tallyItem,
  unitById,
  voteEligibility,
} from '@app/core/data/query';
import { NOW } from '@app/lib/clock';
import { formatCurrency, formatDate } from '@app/lib/format';
import { fractionPercent } from '@app/lib/condo';
import { activeLang } from '@app/lib/lang';
import { usePageTitle } from '@app/core/page-title';
import type { Assembly } from '@app/core/data/types';

type PhaseColor = 'warning' | 'brand' | 'gray';
const PHASE_COLOR: Record<string, PhaseColor> = { convocada: 'warning', 'em-votacao': 'brand', encerrada: 'gray' };

@Component({
  selector: 'app-assemblies-page',
  standalone: true,
  imports: [FormsModule, TranslocoModule, PageHeaderComponent, IconComponent, BadgeComponent, EmptyStateComponent, QuorumMeterComponent, VoteTallyComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div *transloco="let t">
      <app-page-header [title]="t('assemblies.title')" [subtitle]="t('assemblies.subtitle')" [hasAction]="false" />

      @if (assembly(); as assembly) {
        <div class="grid gap-5 xl:grid-cols-4">
          <!-- Convocações -->
          <aside class="xl:col-span-1">
            <h2 class="mb-3 text-sm font-semibold tracking-wider text-muted uppercase">{{ t('assemblies.listTitle') }}</h2>
            <ul class="space-y-3">
              @for (row of condo.assemblies(); track row.id) {
                <li>
                  <button
                    type="button"
                    (click)="selectedId.set(row.id)"
                    [class]="
                      'focus-ring w-full rounded-2xl border p-4 text-left transition ' +
                      (row.id === assembly.id
                        ? 'border-brand-500 bg-brand-25 dark:bg-brand-500/10'
                        : 'surface-card hover:border-brand-300')
                    "
                  >
                    <div class="flex flex-wrap items-center gap-2">
                      <app-badge [color]="phaseColor(row)" [dot]="true">{{ t('assemblyPhase.' + phaseOf(row)) }}</app-badge>
                      <span class="font-mono text-xs text-muted">{{ row.code }}</span>
                    </div>
                    <p class="mt-2 text-sm font-medium text-heading">{{ row.title }}</p>
                    <p class="mt-1 text-xs text-muted">{{ t('assemblies.happensAt', { date: date(row.happensAt) }) }}</p>
                  </button>
                </li>
              }
            </ul>
          </aside>

          <!-- Assembleia selecionada -->
          <div class="space-y-5 xl:col-span-3">
            <section class="surface-card rounded-2xl border p-5 shadow-theme-sm">
              <div class="flex flex-wrap items-center gap-2">
                <app-badge [color]="phaseColor(assembly)" [dot]="true">{{ t('assemblyPhase.' + phase()) }}</app-badge>
                <app-badge color="gray">{{ t('assemblyKind.' + assembly.kind) }}</app-badge>
                <span class="font-mono text-xs text-muted">{{ assembly.code }}</span>
              </div>
              <h2 class="mt-3 text-lg font-semibold text-heading">{{ assembly.title }}</h2>
              <ul class="mt-3 grid gap-2 text-sm text-muted sm:grid-cols-3">
                <li class="flex items-center gap-2">
                  <app-icon name="megaphone" [size]="15" class="shrink-0 text-brand-500" />
                  {{ t('assemblies.calledAt', { date: date(assembly.calledAt) }) }}
                </li>
                <li class="flex items-center gap-2">
                  <app-icon name="calendar" [size]="15" class="shrink-0 text-brand-500" />
                  {{ t('assemblies.happensAt', { date: date(assembly.happensAt) }) }}
                </li>
                <li class="flex items-center gap-2">
                  <app-icon name="scale" [size]="15" class="shrink-0 text-brand-500" />
                  {{ t('assemblies.quorumRequired', { percent: assembly.quorumPercent }) }}
                </li>
              </ul>
            </section>

            <div class="grid gap-5 lg:grid-cols-3">
              <div class="lg:col-span-1">
                <cd-quorum-meter [quorum]="quorum()!" />
              </div>

              <!-- Voto -->
              <div class="surface-card rounded-2xl border p-5 shadow-theme-sm lg:col-span-2">
                <h3 class="text-sm font-semibold text-heading">{{ t('assemblies.voteTitle') }}</h3>

                <label class="mt-4 block space-y-1.5">
                  <span class="block text-sm font-medium text-heading">{{ t('assemblies.voteUnit') }}</span>
                  <select
                    [ngModel]="voterId()"
                    (ngModelChange)="setVoter($event)"
                    class="focus-ring w-full rounded-lg border border-themed bg-transparent px-3.5 py-2.5 text-sm text-body sm:max-w-xs"
                  >
                    @for (u of sortedUnits(); track u.id) {
                      <option [value]="u.id">{{ u.code }}</option>
                    }
                  </select>
                </label>

                @if (voter(); as voter) {
                  <p class="mt-2 text-xs text-muted">{{ t('assemblies.voteWeight', { percent: fractionPercent(voter.fraction) }) }}</p>

                  @if (!firstItemEligibility().allowed) {
                    <p class="mt-3 flex items-start gap-2 rounded-lg bg-error-50 px-3 py-2.5 text-xs text-error-700 dark:bg-error-500/15 dark:text-error-500">
                      <app-icon name="user-x" [size]="15" class="mt-0.5 shrink-0" />
                      {{ t('assemblies.blocked.' + firstItemEligibility().reason, { value: money(firstItemEligibility().overdue ?? 0) }) }}
                    </p>
                  }
                }
              </div>
            </div>

            <!-- Pauta -->
            <section>
              <h3 class="mb-3 text-sm font-semibold tracking-wider text-muted uppercase">{{ t('assemblies.agendaTitle') }}</h3>

              <div class="space-y-5">
                @for (item of assembly.agenda; track item.id; let index = $index) {
                  <article class="surface-card rounded-2xl border p-5 shadow-theme-sm">
                    <div class="flex flex-wrap items-center gap-2">
                      <span class="rounded-full bg-gray-100 px-2.5 py-1 text-xs font-medium text-gray-600 dark:bg-gray-800 dark:text-gray-300">
                        {{ t('assemblies.agendaItem', { n: index + 1 }) }}
                      </span>
                      <h4 class="text-base font-semibold text-heading">{{ t('assemblies.agenda.' + item.title) }}</h4>
                    </div>
                    <p class="mt-2 text-sm text-muted">{{ item.description }}</p>

                    <div class="mt-5 grid gap-5 lg:grid-cols-2">
                      <cd-vote-tally [tally]="tallyOf(item.id)" />

                      <div>
                        <h5 class="text-sm font-semibold text-heading">{{ t('assemblies.voteOption') }}</h5>
                        <div class="mt-3 flex flex-wrap gap-2">
                          @for (option of item.options; track option) {
                            <button
                              type="button"
                              [disabled]="!eligibilityOf(item.id).allowed"
                              (click)="selectOption(item.id, option)"
                              [class]="
                                'focus-ring rounded-lg border px-3.5 py-2 text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-50 ' +
                                (choice()[item.id] === option
                                  ? 'border-brand-500 bg-brand-500 text-white'
                                  : 'border-themed text-body hover:bg-gray-50 dark:hover:bg-gray-800')
                              "
                            >
                              {{ t('assemblies.options.' + option) }}
                            </button>
                          }
                        </div>

                        <button
                          type="button"
                          [disabled]="!eligibilityOf(item.id).allowed || !choice()[item.id]"
                          (click)="onVote(item.id)"
                          class="focus-ring mt-4 inline-flex h-10 items-center gap-2 rounded-lg bg-brand-500 px-4 text-sm font-medium text-white transition hover:bg-brand-600 disabled:opacity-50"
                        >
                          <app-icon name="vote" [size]="16" />
                          {{ t('assemblies.voteCta') }}
                        </button>

                        @if (!eligibilityOf(item.id).allowed) {
                          <p class="mt-3 text-xs text-muted">
                            {{ t('assemblies.blocked.' + eligibilityOf(item.id).reason, { value: money(eligibilityOf(item.id).overdue ?? 0) }) }}
                          </p>
                        }
                      </div>
                    </div>
                  </article>
                }
              </div>
            </section>

            <!-- Ata -->
            <section class="surface-card rounded-2xl border p-5 shadow-theme-sm">
              <div class="flex flex-wrap items-center justify-between gap-3">
                <h3 class="flex items-center gap-2 text-sm font-semibold text-heading">
                  <app-icon name="gavel" [size]="16" class="text-brand-500" />
                  {{ t('assemblies.minutesTitle') }}
                </h3>
                @if (!assembly.minutes) {
                  <button
                    type="button"
                    (click)="onIssueMinutes()"
                    [disabled]="!canIssue()"
                    class="focus-ring inline-flex h-10 items-center gap-2 rounded-lg bg-brand-500 px-4 text-sm font-medium text-white transition hover:bg-brand-600 disabled:opacity-50"
                  >
                    <app-icon name="file-text" [size]="16" />
                    {{ t('assemblies.minutesIssue') }}
                  </button>
                }
              </div>

              @if (assembly.minutes; as minutes) {
                <p class="mt-4 text-sm leading-relaxed text-body">{{ minutes }}</p>
              } @else {
                <p class="mt-4 text-sm text-muted">{{ t('assemblies.minutesEmpty') }}</p>
                @if (!canIssue()) {
                  <p class="mt-3 flex items-start gap-2 rounded-lg bg-warning-50 px-3 py-2.5 text-xs text-warning-700 dark:bg-warning-500/15 dark:text-warning-500">
                    <app-icon name="alert-triangle" [size]="15" class="mt-0.5 shrink-0" />
                    {{ t('assemblies.minutesBlocked') }}
                  </p>
                }
              }
            </section>
          </div>
        </div>
      } @else {
        <div class="surface-card rounded-2xl border">
          <app-empty-state icon="gavel" [title]="t('assemblies.empty')" [description]="t('assemblies.emptyDesc')" />
        </div>
      }
    </div>
  `,
})
export class AssembliesPageComponent {
  protected condo = inject(CondoService);
  private ui = inject(UiService);
  private transloco = inject(TranslocoService);
  private lang = activeLang();

  protected fractionPercent = fractionPercent;

  protected readonly sortedUnits = computed(() => sortUnits(this.condo.units()));
  private readonly openAssembly = computed(
    () => this.condo.assemblies().find((a) => assemblyPhase(a, NOW) === 'em-votacao') ?? this.condo.assemblies()[0]
  );

  protected selectedId = signal(0);
  protected voterId = signal(0);
  protected choice = signal<Record<number, string>>({});

  constructor() {
    usePageTitle('assemblies.title');
    this.selectedId.set(this.openAssembly()?.id ?? 0);
    this.voterId.set(this.sortedUnits()[0]?.id ?? 0);
  }

  protected readonly assembly = computed<Assembly | undefined>(
    () => this.condo.assemblies().find((a) => a.id === this.selectedId()) ?? this.openAssembly()
  );
  protected readonly phase = computed(() => (this.assembly() ? assemblyPhase(this.assembly()!, NOW) : 'convocada'));
  protected readonly quorum = computed(() =>
    this.assembly() ? assemblyQuorum(this.assembly()!, this.condo.units(), this.condo.dues(), NOW) : null
  );
  protected readonly voter = computed(() => unitById(this.condo.units(), this.voterId()));
  protected readonly canIssue = computed(() =>
    this.assembly() ? canIssueMinutes(this.assembly()!, this.condo.units(), this.condo.dues(), NOW) : false
  );

  protected readonly firstItemEligibility = computed(() => {
    const voter = this.voter();
    const assembly = this.assembly();
    if (!voter || !assembly) return { allowed: false as const, reason: 'inactive' as const };
    return voteEligibility(voter, assembly, assembly.agenda[0].id, this.condo.dues(), NOW);
  });

  protected phaseOf(a: Assembly) {
    return assemblyPhase(a, NOW);
  }
  protected phaseColor(a: Assembly): PhaseColor {
    return PHASE_COLOR[assemblyPhase(a, NOW)];
  }

  protected tallyOf(itemId: number) {
    return tallyItem(this.assembly()!, itemId, this.condo.units(), this.condo.dues(), NOW);
  }

  protected setVoter(value: string) {
    this.voterId.set(Number(value));
  }

  protected selectOption(itemId: number, option: string) {
    this.choice.update((c) => ({ ...c, [itemId]: option }));
  }

  protected eligibilityOf(itemId: number) {
    const voter = this.voter();
    const assembly = this.assembly();
    if (!voter || !assembly) return { allowed: false as const, reason: 'inactive' as const };
    return voteEligibility(voter, assembly, itemId, this.condo.dues(), NOW);
  }

  protected onVote(itemId: number) {
    const voter = this.voter();
    const assembly = this.assembly();
    const option = this.choice()[itemId];
    if (!voter || !assembly || !option) return;
    const result = this.condo.castVote(assembly.id, itemId, voter.id, option);
    if (!result.ok) {
      const reason = result.eligibility.reason ?? 'closed';
      this.ui.notifyError(
        this.transloco.translate('assemblies.blocked.' + reason, { value: this.money(result.eligibility.overdue ?? 0) })
      );
      return;
    }
    this.ui.notifySuccess(this.transloco.translate('assemblies.voted', { code: voter.code }));
  }

  protected onIssueMinutes() {
    const assembly = this.assembly();
    const quorum = this.quorum();
    if (!assembly || !quorum) return;
    const text = this.transloco.translate('assemblies.minutesGenerated', {
      code: assembly.code,
      percent: quorum.percent.toFixed(2),
    });
    if (this.condo.issueMinutes(assembly.id, text)) this.ui.notifySuccess(this.transloco.translate('assemblies.minutesDone'));
    else this.ui.notifyError(this.transloco.translate('assemblies.minutesBlocked'));
  }

  protected money(v: number) {
    return formatCurrency(v, this.lang());
  }
  protected date(iso: string) {
    return formatDate(iso, this.lang());
  }
}
