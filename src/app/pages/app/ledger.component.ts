import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslocoModule, TranslocoService } from '@jsverse/transloco';
import { PageHeaderComponent } from '@app/components/app/page-header.component';
import { FilterSelectComponent } from '@app/components/ui/filter-select.component';
import { EmptyStateComponent } from '@app/components/ui/empty-state.component';
import { IconComponent } from '@app/components/ui/icon-base.component';
import { ApexChartComponent } from '@app/components/ui/apex-chart.component';
import { KpiCardComponent } from '@app/components/cd/kpi-card.component';
import { LedgerTableComponent } from '@app/components/cd/ledger-table.component';
import { CondoService } from '@app/core/services/condo.service';
import { FiltersService } from '@app/core/services/filters.service';
import { UiService } from '@app/core/services/ui.service';
import { COMPETENCES, CURRENT_COMPETENCE } from '@app/core/data/mock';
import { delinquency, dueStatus, duesOfCompetence, ledgerRows, ledgerSummary } from '@app/core/data/query';
import { NOW } from '@app/lib/clock';
import { formatCurrency } from '@app/lib/format';
import { competenceMonth } from '@app/lib/condo';
import { activeLang } from '@app/lib/lang';
import { usePageTitle } from '@app/core/page-title';
import { usePlural } from '@app/lib/i18n';
import type { ApexOptions } from 'apexcharts';

@Component({
  selector: 'app-ledger-page',
  standalone: true,
  imports: [
    FormsModule,
    TranslocoModule,
    PageHeaderComponent,
    FilterSelectComponent,
    EmptyStateComponent,
    IconComponent,
    ApexChartComponent,
    KpiCardComponent,
    LedgerTableComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div *transloco="let t">
      <app-page-header [title]="t('ledger.title')" [subtitle]="t('ledger.subtitle')">
        <div class="flex flex-wrap items-center gap-3">
          <app-filter-select [value]="filters.competence()" (valueChange)="filters.setCompetence($event)" [label]="t('ledger.competence')">
            @for (c of competences; track c) {
              <option [value]="c">{{ monthLabel(c) }}</option>
            }
          </app-filter-select>
          <button
            type="button"
            (click)="onDownload()"
            class="focus-ring inline-flex h-10 items-center gap-2 rounded-lg border border-themed px-4 text-sm font-medium text-body transition hover:bg-gray-50 dark:hover:bg-gray-800"
          >
            <app-icon name="download" [size]="16" />
            {{ t('ledger.downloadCta') }}
          </button>
        </div>
      </app-page-header>

      @if (inProgress()) {
        <p class="mb-5 flex items-start gap-2 rounded-xl border border-warning-200 bg-warning-25 px-4 py-3 text-sm text-warning-700 dark:border-warning-500/30 dark:bg-warning-500/10 dark:text-warning-500">
          <app-icon name="info" [size]="16" class="mt-0.5 shrink-0" />
          <span>
            {{ t('ledger.inProgress') }} {{ t(pl('dues.count', openDues()), { count: openDues() }) }} ·
            {{ money(arrears().open + arrears().overdue + arrears().agreement) }}
          </span>
        </p>
      }

      @if (!hasEntries()) {
        <div class="surface-card rounded-2xl border">
          <app-empty-state icon="pie-chart" [title]="t('ledger.empty')" [description]="t('ledger.emptyDesc')" />
        </div>
      } @else {
        <div class="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
          <cd-kpi-card [title]="t('ledger.revenue')" [value]="money(summary().revenue)" icon="trending-up" accent="success" />
          <cd-kpi-card [title]="t('ledger.expense')" [value]="money(summary().expense)" icon="trending-down" accent="error" />
          <cd-kpi-card
            [title]="t('ledger.balance')"
            [value]="money(summary().balance)"
            [hint]="t('ledger.balanceHint')"
            icon="wallet"
            [accent]="summary().balance >= 0 ? 'success' : 'error'"
          />
          <cd-kpi-card
            [title]="t('ledger.variance')"
            [value]="money(summary().variance)"
            [hint]="t('ledger.varianceHint')"
            icon="percent"
            [accent]="summary().variance >= 0 ? 'brand' : 'warning'"
          />
        </div>

        <div class="mt-5 grid gap-5 xl:grid-cols-3">
          <div class="space-y-5 xl:col-span-2">
            <cd-ledger-table [title]="t('ledger.revenueTitle')" [rows]="revenueRows()" kind="receita" />
            <cd-ledger-table [title]="t('ledger.expenseTitle')" [rows]="expenseRows()" kind="despesa" />
          </div>

          <div class="space-y-5">
            <div class="surface-card rounded-2xl border p-5 shadow-theme-sm">
              <h2 class="text-base font-semibold text-heading">{{ t('ledger.chartTitle') }}</h2>
              <p class="mt-0.5 text-sm text-muted">{{ t('ledger.chartSubtitle') }}</p>
              <div class="mt-4">
                <app-apex-chart type="donut" [series]="donutSeries()" [options]="donutOptions()" [height]="340" />
              </div>
            </div>

            <div class="surface-card rounded-2xl border p-5 shadow-theme-sm">
              <h2 class="text-base font-semibold text-heading">{{ t('ledger.statementTitle') }}</h2>
              <p class="mt-0.5 text-sm text-muted">{{ t('ledger.statementSubtitle', { competence: monthLabel(filters.competence()) }) }}</p>
              <dl class="mt-4 divide-y divide-themed">
                @for (row of statementRows(t); track row.label) {
                  <div class="flex items-center justify-between gap-3 py-3">
                    <dt [class]="'text-sm ' + (row.strong ? 'font-semibold text-heading' : 'text-body')">{{ row.label }}</dt>
                    <dd class="text-right">
                      <span [class]="'block font-mono text-sm ' + (row.strong ? 'font-bold text-heading' : 'font-medium text-heading')">
                        {{ money(row.value) }}
                      </span>
                      <span class="block text-[11px] text-muted">{{ t('ledger.planned') }}: {{ money(row.planned) }}</span>
                    </dd>
                  </div>
                }
              </dl>
              <p class="mt-3 text-xs text-muted">
                {{ t('dues.delinquency') }}: <span class="font-medium text-heading">{{ arrears().rate.toFixed(1) }}%</span>
              </p>
            </div>
          </div>
        </div>
      }
    </div>
  `,
})
export class LedgerPageComponent {
  protected condo = inject(CondoService);
  protected filters = inject(FiltersService);
  private ui = inject(UiService);
  private transloco = inject(TranslocoService);
  private lang = activeLang();

  protected readonly competences = COMPETENCES;
  protected pl = usePlural();

  constructor() {
    usePageTitle('ledger.title');
  }

  protected readonly summary = computed(() => ledgerSummary(this.condo.entries(), this.filters.competence()));
  protected readonly revenueRows = computed(() => ledgerRows(this.condo.entries(), this.filters.competence(), 'receita'));
  protected readonly expenseRows = computed(() => ledgerRows(this.condo.entries(), this.filters.competence(), 'despesa'));
  protected readonly arrears = computed(() => delinquency(this.condo.dues(), { competence: this.filters.competence() }, NOW));
  protected readonly openDues = computed(
    () => duesOfCompetence(this.condo.dues(), this.filters.competence()).filter((d) => dueStatus(d, NOW) !== 'paga').length
  );

  protected readonly donutSeries = computed(() => this.expenseRows().map((r) => r.amount));
  protected readonly donutOptions = computed<ApexOptions>(() => {
    this.lang();
    return {
      labels: this.expenseRows().map((r) => this.transloco.translate('ledger.categories.' + r.category)),
      legend: { position: 'bottom' },
      dataLabels: { enabled: false },
      tooltip: { y: { formatter: (v: number) => this.money(v) } },
      colors: ['#465fff', '#12b76a', '#f79009', '#f04438', '#0ba5ec', '#7592ff', '#32d583', '#fdb022', '#f97066', '#9cb9ff', '#6ce9a6', '#fec84b'],
      plotOptions: { pie: { donut: { size: '62%' } } },
    };
  });

  protected readonly hasEntries = computed(() => this.revenueRows().length > 0 || this.expenseRows().length > 0);
  protected readonly inProgress = computed(() => this.filters.competence() === CURRENT_COMPETENCE);

  protected statementRows(t: (key: string) => string) {
    const s = this.summary();
    return [
      { label: t('ledger.revenue'), value: s.revenue, planned: s.plannedRevenue, strong: false },
      { label: t('ledger.expense'), value: -s.expense, planned: -s.plannedExpense, strong: false },
      { label: t('ledger.balance'), value: s.balance, planned: s.plannedBalance, strong: true },
    ];
  }

  protected onDownload() {
    this.ui.notifySuccess(this.transloco.translate('ledger.downloaded', { competence: this.monthLabel(this.filters.competence()) }));
  }

  protected monthLabel(c: string) {
    return competenceMonth(c, this.lang());
  }
  protected money(v: number) {
    return formatCurrency(v, this.lang());
  }
}
