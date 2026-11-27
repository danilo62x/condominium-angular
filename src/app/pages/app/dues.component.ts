import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { TranslocoModule, TranslocoService } from '@jsverse/transloco';
import { PageHeaderComponent } from '@app/components/app/page-header.component';
import { FilterBarComponent } from '@app/components/ui/filter-bar.component';
import { FilterSelectComponent } from '@app/components/ui/filter-select.component';
import { EmptyStateComponent } from '@app/components/ui/empty-state.component';
import { IconComponent } from '@app/components/ui/icon-base.component';
import { ModalComponent } from '@app/components/ui/modal.component';
import { KpiCardComponent } from '@app/components/cd/kpi-card.component';
import { ApportionTableComponent } from '@app/components/cd/apportion-table.component';
import { InterestBreakdownComponent } from '@app/components/cd/interest-breakdown.component';
import { UnitTagComponent } from '@app/components/cd/unit-tag.component';
import { DuePillComponent } from '@app/components/cd/status-pill.component';
import { CondoService } from '@app/core/services/condo.service';
import { FiltersService } from '@app/core/services/filters.service';
import { UiService } from '@app/core/services/ui.service';
import { COMPETENCES } from '@app/core/data/mock';
import {
  apportion,
  blocksOf,
  computeInterest,
  delinquency,
  dueStatus,
  duesOfCompetence,
  ownerOf,
  rateableExpense,
  unitById,
} from '@app/core/data/query';
import { NOW } from '@app/lib/clock';
import { formatCurrency, formatDate } from '@app/lib/format';
import { competenceMonth, DUE_STATUSES } from '@app/lib/condo';
import { activeLang } from '@app/lib/lang';
import { usePageTitle } from '@app/core/page-title';
import { pluralKey, usePlural } from '@app/lib/i18n';
import type { Due, DueStatus } from '@app/core/data/types';

@Component({
  selector: 'app-dues-page',
  standalone: true,
  imports: [
    TranslocoModule,
    PageHeaderComponent,
    FilterBarComponent,
    FilterSelectComponent,
    EmptyStateComponent,
    IconComponent,
    ModalComponent,
    KpiCardComponent,
    ApportionTableComponent,
    InterestBreakdownComponent,
    UnitTagComponent,
    DuePillComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div *transloco="let t">
      <app-page-header [title]="t('dues.title')" [subtitle]="t('dues.subtitle')">
        <button
          type="button"
          (click)="onGenerate()"
          class="focus-ring inline-flex h-10 items-center gap-2 rounded-lg bg-brand-500 px-4 text-sm font-medium text-white transition hover:bg-brand-600"
        >
          <app-icon name="calculator" [size]="16" />
          {{ t('dues.generateCta') }}
        </button>
      </app-page-header>

      <div class="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        <cd-kpi-card [title]="t('dues.issued')" [value]="money(arrears().issued)" icon="receipt" accent="brand" />
        <cd-kpi-card [title]="t('dues.collected')" [value]="money(arrears().paid)" icon="banknote" accent="success" />
        <cd-kpi-card [title]="t('dues.overdueValue')" [value]="money(arrears().overdue)" icon="alert-triangle" accent="error" />
        <cd-kpi-card
          [title]="t('dues.delinquency')"
          [value]="arrears().rate.toFixed(1) + '%'"
          [hint]="t('dues.delinquencyHint')"
          icon="percent"
          [accent]="arrears().rate > 5 ? 'error' : 'success'"
        />
      </div>

      <div class="mt-5">
        <app-filter-bar [search]="term()" (searchChange)="term.set($event)" [searchPlaceholder]="t('dues.searchPlaceholder')">
          <app-filter-select [value]="filters.competence()" (valueChange)="filters.setCompetence($event)" [label]="t('dues.competence')">
            @for (c of competences; track c) {
              <option [value]="c">{{ monthLabel(c) }}</option>
            }
          </app-filter-select>
          <app-filter-select [value]="filters.block()" (valueChange)="filters.setBlock($event)" [label]="t('units.filterBlock')">
            <option value="todos">{{ t('units.allBlocks') }}</option>
            @for (b of blocks(); track b) {
              <option [value]="b">{{ t('common.block') }} {{ b }}</option>
            }
          </app-filter-select>
          <app-filter-select [value]="status()" (valueChange)="status.set($any($event))" [label]="t('dues.filterStatus')">
            <option value="todas">{{ t('common.allF') }}</option>
            @for (s of dueStatuses; track s) {
              <option [value]="s">{{ t('dueStatus.' + s) }}</option>
            }
          </app-filter-select>
        </app-filter-bar>
      </div>

      <div class="grid gap-5 xl:grid-cols-5">
        <div class="xl:col-span-2">
          <cd-apportion-table
            [apportionment]="ap()"
            [competence]="monthLabel(filters.competence())"
            [entryCount]="expenseCount()"
            [reserveFundPercent]="condo.settings().reserveFundPercent"
          />
        </div>

        <div class="xl:col-span-3">
          @if (rows().length === 0) {
            <div class="surface-card rounded-2xl border">
              <app-empty-state icon="receipt" [title]="t('dues.empty')" [description]="t('dues.emptyDesc')" [hasAction]="true">
                <button
                  type="button"
                  (click)="clearFilters()"
                  class="focus-ring rounded-lg bg-brand-500 px-4 py-2 text-sm font-medium text-white transition hover:bg-brand-600"
                >
                  {{ t('common.clearFilters') }}
                </button>
              </app-empty-state>
            </div>
          } @else {
            <div class="surface-card overflow-hidden rounded-2xl border shadow-theme-sm">
              <div class="overflow-x-auto">
                <table class="w-full min-w-[720px] text-left text-sm">
                  <thead>
                    <tr class="border-b border-themed">
                      <th class="px-5 py-3 font-medium text-muted">{{ t('common.unit') }}</th>
                      <th class="px-5 py-3 text-right font-medium text-muted">{{ t('dues.ordinary') }}</th>
                      <th class="px-5 py-3 text-right font-medium text-muted">{{ t('common.total') }}</th>
                      <th class="px-5 py-3 font-medium text-muted">{{ t('dues.dueAt') }}</th>
                      <th class="px-5 py-3 font-medium text-muted">{{ t('common.status') }}</th>
                      <th class="px-5 py-3 text-right font-medium text-muted">{{ t('common.actions') }}</th>
                    </tr>
                  </thead>
                  <tbody>
                    @for (due of rows(); track due.id) {
                      <tr class="border-b border-themed last:border-0 hover:bg-gray-50 dark:hover:bg-white/5">
                        <td class="px-5 py-3"><cd-unit-tag [unit]="unitOf(due.unitId)" [link]="true" /></td>
                        <td class="px-5 py-3 text-right font-mono text-muted">{{ money(due.ordinary) }}</td>
                        <td class="px-5 py-3 text-right font-mono font-medium text-heading">{{ money(due.total) }}</td>
                        <td class="px-5 py-3 text-muted">{{ date(due.dueAt) }}</td>
                        <td class="px-5 py-3"><cd-due-pill [status]="statusOf(due)" /></td>
                        <td class="px-5 py-3">
                          <div class="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              (click)="slip.set(due)"
                              [title]="t('dues.secondCopy')"
                              class="focus-ring flex h-8 w-8 items-center justify-center rounded-lg border border-themed text-muted transition hover:text-heading"
                            >
                              <app-icon name="printer" [size]="15" />
                            </button>
                            @if (statusOf(due) === 'paga') {
                              <button
                                type="button"
                                (click)="onReopen(due)"
                                [title]="t('dues.reopen')"
                                class="focus-ring flex h-8 w-8 items-center justify-center rounded-lg border border-themed text-muted transition hover:text-heading"
                              >
                                <app-icon name="refresh-cw" [size]="15" />
                              </button>
                            } @else {
                              <button
                                type="button"
                                (click)="onPay(due)"
                                [title]="t('dues.pay')"
                                class="focus-ring flex h-8 w-8 items-center justify-center rounded-lg border border-success-200 text-success-600 transition hover:bg-success-50 dark:border-success-500/30 dark:hover:bg-success-500/10"
                              >
                                <app-icon name="check" [size]="15" />
                              </button>
                              <button
                                type="button"
                                (click)="onAgreement(due)"
                                [title]="statusOf(due) === 'acordo' ? t('dues.agreementOff') : t('dues.agreement')"
                                [class]="
                                  'focus-ring flex h-8 w-8 items-center justify-center rounded-lg border transition ' +
                                  (statusOf(due) === 'acordo'
                                    ? 'border-brand-300 text-brand-600 dark:border-brand-500/40 dark:text-brand-400'
                                    : 'border-themed text-muted hover:text-heading')
                                "
                              >
                                <app-icon name="scale" [size]="15" />
                              </button>
                            }
                          </div>
                        </td>
                      </tr>
                    }
                  </tbody>
                </table>
              </div>

              <div class="flex flex-wrap items-center justify-between gap-3 border-t border-themed px-5 py-3 text-sm text-muted">
                <span>{{ t(pl('dues.count', rows().length), { count: rows().length }) }}</span>
                <span class="font-mono text-heading">{{ money(rowsTotal()) }}</span>
              </div>
            </div>
          }
        </div>
      </div>

      <!-- Segunda via -->
      <app-modal
        [open]="slip() !== null"
        [title]="t('dues.secondCopyTitle', { code: slipUnit()?.code ?? '' })"
        [subtitle]="slip() ? t('dues.secondCopySubtitle', { competence: monthLabel(slip()!.competence), date: date(slip()!.dueAt) }) : ''"
        size="lg"
        [hasFooter]="true"
        (closed)="slip.set(null)"
      >
        @if (slip(); as slip) {
          <div class="grid gap-6 md:grid-cols-2">
            <div>
              <h4 class="text-sm font-semibold text-heading">{{ t('dues.composition') }}</h4>
              <ul class="mt-3 divide-y divide-themed rounded-xl border border-themed">
                <li class="flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs">
                  <span class="text-body">{{ t('dues.ordinary') }}</span>
                  <span class="font-mono text-heading">{{ money(slip.ordinary) }}</span>
                </li>
                <li class="flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs">
                  <span class="text-body">{{ t('dues.reserveFund') }}</span>
                  <span class="font-mono text-heading">{{ money(slip.reserveFund) }}</span>
                </li>
                @for (extra of slip.extras; track extra.label) {
                  <li class="flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs">
                    <span class="text-body">{{ t('dues.extrasLabels.' + extra.label) }}</span>
                    <span class="font-mono text-heading">{{ money(extra.amount) }}</span>
                  </li>
                }
                <li class="flex items-center justify-between gap-3 bg-gray-50 px-3.5 py-2.5 text-xs dark:bg-gray-800/60">
                  <span class="font-semibold text-heading">{{ t('common.total') }}</span>
                  <span class="font-mono font-bold text-heading">{{ money(slip.total) }}</span>
                </li>
                @if (slip.paidAt) {
                  <li class="flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs">
                    <span class="text-body">{{ t('dues.paidAt') }}</span>
                    <span class="text-success-600">{{ date(slip.paidAt) }}</span>
                  </li>
                }
              </ul>
              <p class="mt-3 text-xs text-muted">{{ t('dues.printHint') }}</p>
            </div>

            <cd-interest-breakdown [charge]="slipCharge()!" [chargedOnPay]="slip.paidAt ? slip.interest : undefined" />
          </div>
        }

        <ng-container modalFooter>
          <button
            type="button"
            (click)="slip.set(null)"
            class="focus-ring rounded-lg border border-themed px-4 py-2 text-sm font-medium text-body transition hover:bg-gray-50 dark:hover:bg-gray-800"
          >
            {{ t('common.close') }}
          </button>
          @if (slip() && statusOf(slip()!) !== 'paga') {
            <button
              type="button"
              (click)="onPaySlip()"
              class="focus-ring rounded-lg bg-brand-500 px-4 py-2 text-sm font-medium text-white transition hover:bg-brand-600"
            >
              {{ t('dues.pay') }}
            </button>
          }
        </ng-container>
      </app-modal>
    </div>
  `,
})
export class DuesPageComponent {
  protected condo = inject(CondoService);
  protected filters = inject(FiltersService);
  private ui = inject(UiService);
  private transloco = inject(TranslocoService);
  private lang = activeLang();

  protected readonly competences = COMPETENCES;
  protected pl = usePlural();
  protected readonly dueStatuses = DUE_STATUSES;

  protected term = signal('');
  protected status = signal<'todas' | DueStatus>('todas');
  protected slip = signal<Due | null>(null);

  constructor() {
    usePageTitle('dues.title');
  }

  protected readonly blocks = computed(() => blocksOf(this.condo.units()));

  protected readonly expense = computed(() => rateableExpense(this.condo.entries(), this.filters.competence()));
  protected readonly expenseCount = computed(
    () => this.condo.entries().filter((e) => e.competence === this.filters.competence() && e.kind === 'despesa').length
  );
  protected readonly ap = computed(() => apportion(this.expense(), this.condo.units()));
  protected readonly arrears = computed(() => delinquency(this.condo.dues(), { competence: this.filters.competence() }, NOW));

  protected readonly rows = computed(() => {
    const q = this.term().trim().toLowerCase();
    const block = this.filters.block();
    const status = this.status();
    const units = this.condo.units();
    const people = this.condo.people();
    return duesOfCompetence(this.condo.dues(), this.filters.competence())
      .filter((due) => {
        const unit = unitById(units, due.unitId);
        if (!unit) return false;
        if (block !== 'todos' && unit.block !== block) return false;
        if (status !== 'todas' && dueStatus(due, NOW) !== status) return false;
        if (!q) return true;
        const owner = ownerOf(unit, people)?.name.toLowerCase() ?? '';
        return unit.code.toLowerCase().includes(q) || owner.includes(q);
      })
      .sort((a, b) => (unitById(units, a.unitId)?.code ?? '').localeCompare(unitById(units, b.unitId)?.code ?? ''));
  });

  protected readonly rowsTotal = computed(() => this.rows().reduce((sum, d) => sum + d.total, 0));

  protected readonly slipUnit = computed(() => {
    const slip = this.slip();
    return slip ? unitById(this.condo.units(), slip.unitId) : undefined;
  });
  protected readonly slipCharge = computed(() => {
    const slip = this.slip();
    return slip ? computeInterest(slip, this.condo.settings(), NOW) : null;
  });

  protected unitOf(id: number) {
    return unitById(this.condo.units(), id);
  }
  protected statusOf(due: Due) {
    return dueStatus(due, NOW);
  }
  protected monthLabel(c: string) {
    return competenceMonth(c, this.lang());
  }
  protected money(v: number) {
    return formatCurrency(v, this.lang());
  }
  protected date(iso: string) {
    return formatDate(iso, this.lang());
  }

  protected clearFilters() {
    this.term.set('');
    this.status.set('todas');
    this.filters.setBlock('todos');
  }

  protected onGenerate() {
    const result = this.condo.generateDues(this.filters.competence());
    if (result.duplicated) this.ui.notifyWarning(this.transloco.translate('dues.generateDuplicated'));
    else {
      this.ui.notifySuccess(
        this.transloco.translate(pluralKey('dues.generateDone', result.created, this.lang()), { count: result.created })
      );
    }
  }

  protected onPay(due: Due) {
    const unit = this.unitOf(due.unitId);
    this.condo.payDue(due.id);
    this.ui.notifySuccess(this.transloco.translate('dues.paid', { code: unit?.code ?? '' }));
  }

  protected onPaySlip() {
    const slip = this.slip();
    if (!slip) return;
    this.onPay(slip);
    this.slip.set(null);
  }

  protected onReopen(due: Due) {
    this.condo.reopenDue(due.id);
    this.ui.notifySuccess(this.transloco.translate('dues.reopened'));
  }

  protected onAgreement(due: Due) {
    this.condo.setAgreement(due.id, this.statusOf(due) !== 'acordo');
    this.ui.notifySuccess(this.transloco.translate('dues.agreementDone'));
  }
}
