import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoModule, TranslocoService } from '@jsverse/transloco';
import { PageHeaderComponent } from '@app/components/app/page-header.component';
import { IconComponent } from '@app/components/ui/icon-base.component';
import { EmptyStateComponent } from '@app/components/ui/empty-state.component';
import { ApexChartComponent } from '@app/components/ui/apex-chart.component';
import { KpiCardComponent } from '@app/components/cd/kpi-card.component';
import { FractionBarComponent } from '@app/components/cd/fraction-bar.component';
import { UnitTagComponent } from '@app/components/cd/unit-tag.component';
import { DuePillComponent, PriorityPillComponent, TicketPillComponent } from '@app/components/cd/status-pill.component';
import { CondoService } from '@app/core/services/condo.service';
import { FiltersService } from '@app/core/services/filters.service';
import { CLOSED_COMPETENCE, COMPETENCES } from '@app/core/data/mock';
import {
  delinquency,
  dueSoon,
  dueStatus,
  fractionSumPercent,
  fractionsClosed,
  isTicketLate,
  ledgerSummary,
  openTickets,
  overdueDues,
  revenueExpenseSeries,
  ticketLateDays,
  unitById,
  upcomingBookings,
} from '@app/core/data/query';
import { NOW } from '@app/lib/clock';
import { formatCurrency, formatDate } from '@app/lib/format';
import { competenceMonth } from '@app/lib/condo';
import { activeLang } from '@app/lib/lang';
import { usePageTitle } from '@app/core/page-title';
import { usePlural } from '@app/lib/i18n';
import type { Due, Ticket } from '@app/core/data/types';
import type { ApexOptions } from 'apexcharts';

@Component({
  selector: 'app-dashboard-page',
  standalone: true,
  imports: [
    RouterLink,
    TranslocoModule,
    PageHeaderComponent,
    IconComponent,
    EmptyStateComponent,
    ApexChartComponent,
    KpiCardComponent,
    FractionBarComponent,
    UnitTagComponent,
    DuePillComponent,
    PriorityPillComponent,
    TicketPillComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div *transloco="let t">
      <app-page-header
        [title]="t('dashboard.title')"
        [subtitle]="t('dashboard.subtitle', { competence: monthLabel(filters.competence()) })"
        [hasAction]="false"
      />

      <div class="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        <cd-kpi-card
          [title]="t('dashboard.kpiDelinquency')"
          [value]="arrears().rate.toFixed(1) + '%'"
          [hint]="t('dashboard.kpiDelinquencyHint', { competence: monthLabel(filters.competence()) })"
          icon="percent"
          [accent]="arrears().rate > 5 ? 'error' : 'success'"
        />
        <cd-kpi-card
          [title]="t('dashboard.kpiBalance', { competence: monthLabel(closedCompetence) })"
          [value]="money(closedBalance().balance)"
          [hint]="t('dashboard.kpiBalanceHint')"
          icon="wallet"
          [accent]="closedBalance().balance >= 0 ? 'success' : 'error'"
        />
        <cd-kpi-card
          [title]="t('dashboard.kpiBookings')"
          [value]="week().length"
          [hint]="t('dashboard.kpiBookingsHint')"
          icon="calendar"
          accent="brand"
        />
        <cd-kpi-card
          [title]="t('dashboard.kpiTickets')"
          [value]="openList().length"
          [hint]="t(pl('dashboard.kpiTicketsHint', lateList().length), { count: lateList().length })"
          icon="wrench"
          [accent]="lateList().length > 0 ? 'warning' : 'info'"
        />
      </div>

      <div class="mt-5 grid gap-5 xl:grid-cols-3">
        <div class="surface-card rounded-2xl border p-5 shadow-theme-sm xl:col-span-2">
          <div class="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 class="text-base font-semibold text-heading">{{ t('dashboard.chartTitle') }}</h2>
              <p class="mt-0.5 text-sm text-muted">{{ t('dashboard.chartSubtitle') }}</p>
            </div>
            <a routerLink="/app/prestacao" class="inline-flex items-center gap-1.5 text-sm font-medium text-brand-600 dark:text-brand-400">
              {{ t('appNav.ledger') }}
              <app-icon name="arrow-right" [size]="15" />
            </a>
          </div>
          <div class="mt-4">
            <app-apex-chart type="bar" [series]="chartSeries()" [options]="chartOptions()" [height]="320" />
          </div>
        </div>

        <div class="space-y-5">
          <cd-fraction-bar [percent]="fractionPercent()" [closed]="fractionsAreClosed()" [units]="condo.units().length" />

          <div class="surface-card rounded-2xl border p-5 shadow-theme-sm">
            <h2 class="text-base font-semibold text-heading">{{ t('dashboard.overdueTitle') }}</h2>
            @if (overdue().length === 0) {
              <p class="mt-3 text-sm text-muted">{{ t('dashboard.overdueEmpty') }}</p>
            } @else {
              <ul class="mt-3 divide-y divide-themed">
                @for (due of overdue(); track due.id) {
                  <li class="flex items-center justify-between gap-3 py-2.5">
                    <cd-unit-tag [unit]="unitOf(due.unitId)" [link]="true" />
                    <span class="text-right">
                      <span class="block font-mono text-sm font-medium text-error-500">{{ money(due.total) }}</span>
                      <span class="block text-xs text-muted">{{ date(due.dueAt) }}</span>
                    </span>
                  </li>
                }
              </ul>
            }
            <a routerLink="/app/cotas" class="mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-brand-600 dark:text-brand-400">
              {{ t('dashboard.seeDues') }}
              <app-icon name="arrow-right" [size]="15" />
            </a>
          </div>
        </div>
      </div>

      <div class="mt-5 grid gap-5 lg:grid-cols-2">
        <section class="surface-card rounded-2xl border shadow-theme-sm">
          <header class="flex flex-col gap-1 border-b border-themed px-5 py-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 class="text-base font-semibold text-heading">{{ t('dashboard.dueSoonTitle') }}</h2>
              <p class="mt-0.5 text-sm text-muted">{{ t('dashboard.dueSoonSubtitle') }}</p>
            </div>
          </header>

          @if (soon().length === 0) {
            <app-empty-state icon="receipt" [title]="t('dashboard.dueSoonEmpty')" [description]="t('dashboard.dueSoonEmptyDesc')" />
          } @else {
            <ul class="divide-y divide-themed">
              @for (due of soon(); track due.id) {
                <li class="flex items-center justify-between gap-3 px-5 py-3">
                  <cd-unit-tag [unit]="unitOf(due.unitId)" [detailed]="true" [link]="true" />
                  <div class="flex shrink-0 items-center gap-3">
                    <span class="text-right">
                      <span class="block font-mono text-sm font-medium text-heading">{{ money(due.total) }}</span>
                      <span class="block text-xs text-muted">{{ date(due.dueAt) }}</span>
                    </span>
                    <cd-due-pill [status]="dueStatusOf(due)" />
                  </div>
                </li>
              }
            </ul>
          }
        </section>

        <section class="surface-card rounded-2xl border shadow-theme-sm">
          <header class="flex flex-col gap-1 border-b border-themed px-5 py-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 class="text-base font-semibold text-heading">{{ t('dashboard.ticketsTitle') }}</h2>
              <p class="mt-0.5 text-sm text-muted">{{ t('dashboard.ticketsSubtitle') }}</p>
            </div>
            <a routerLink="/app/ocorrencias" class="inline-flex items-center gap-1.5 text-sm font-medium text-brand-600 dark:text-brand-400">
              {{ t('dashboard.seeTickets') }}
              <app-icon name="arrow-right" [size]="15" />
            </a>
          </header>

          @if (latestTickets().length === 0) {
            <app-empty-state icon="wrench" [title]="t('dashboard.ticketsEmpty')" [description]="t('dashboard.ticketsEmptyDesc')" />
          } @else {
            <ul class="divide-y divide-themed">
              @for (ticket of latestTickets(); track ticket.id) {
                <li class="px-5 py-3">
                  <div class="flex items-start justify-between gap-3">
                    <div class="min-w-0">
                      <p class="truncate text-sm font-medium text-heading">{{ ticket.title }}</p>
                      <p class="mt-0.5 text-xs text-muted">
                        {{ unitOf(ticket.unitId)?.code }} · {{ t('ticketKind.' + ticket.kind) }}
                      </p>
                    </div>
                    <div class="flex shrink-0 flex-col items-end gap-1.5">
                      <cd-ticket-pill [status]="ticket.status" />
                      <cd-priority-pill [priority]="ticket.priority" />
                    </div>
                  </div>
                  <p [class]="'mt-1.5 text-xs ' + (lateDays(ticket) > 0 ? 'text-error-500' : 'text-muted')">
                    {{
                      lateDays(ticket) > 0
                        ? t(pl('tickets.lateBy', lateDays(ticket)), { count: lateDays(ticket) })
                        : t('tickets.dueAt', { date: date(ticket.dueAt) })
                    }}
                  </p>
                </li>
              }
            </ul>
          }
        </section>
      </div>
    </div>
  `,
})
export class DashboardPageComponent {
  protected condo = inject(CondoService);
  protected filters = inject(FiltersService);
  private transloco = inject(TranslocoService);
  private lang = activeLang();

  protected readonly closedCompetence = CLOSED_COMPETENCE;
  protected pl = usePlural();

  constructor() {
    usePageTitle('dashboard.title');
  }

  protected readonly arrears = computed(() => delinquency(this.condo.dues(), { competence: this.filters.competence() }, NOW));
  protected readonly closedBalance = computed(() => ledgerSummary(this.condo.entries(), CLOSED_COMPETENCE));
  protected readonly week = computed(() => upcomingBookings(this.condo.bookings(), 7, NOW));
  protected readonly openList = computed(() => openTickets(this.condo.tickets()));
  protected readonly lateList = computed(() => this.openList().filter((ticket) => isTicketLate(ticket, NOW)));
  protected readonly soon = computed(() => dueSoon(this.condo.dues(), 60, NOW).slice(0, 6));
  protected readonly overdue = computed(() => overdueDues(this.condo.dues(), NOW).slice(0, 6));
  protected readonly latestTickets = computed(() =>
    [...this.openList()].sort((a, b) => b.openedAt.localeCompare(a.openedAt)).slice(0, 6)
  );

  protected readonly fractionPercent = computed(() => fractionSumPercent(this.condo.units()));
  protected readonly fractionsAreClosed = computed(() => fractionsClosed(this.condo.units()));

  protected readonly chartSeries = computed(() => {
    this.lang();
    const series = revenueExpenseSeries(this.condo.entries(), COMPETENCES);
    return [
      { name: this.transloco.translate('dashboard.seriesRevenue'), data: series.revenue },
      { name: this.transloco.translate('dashboard.seriesExpense'), data: series.expense },
      { name: this.transloco.translate('dashboard.seriesBalance'), data: series.balance },
    ];
  });

  protected readonly chartOptions = computed<ApexOptions>(() => {
    const lang = this.lang();
    const series = revenueExpenseSeries(this.condo.entries(), COMPETENCES);
    return {
      chart: { type: 'bar', stacked: false },
      xaxis: { categories: series.labels.map((c) => competenceMonth(c, lang)) },
      yaxis: { labels: { formatter: (v: number) => formatCurrency(v, lang) } },
      plotOptions: { bar: { columnWidth: '45%', borderRadius: 4 } },
      colors: ['#12b76a', '#f04438', '#465fff'],
      legend: { show: true, position: 'top', horizontalAlign: 'right' },
      tooltip: { y: { formatter: (v: number) => formatCurrency(v, lang) } },
    };
  });

  protected unitOf(id: number) {
    return unitById(this.condo.units(), id);
  }
  protected dueStatusOf(due: Due) {
    return dueStatus(due, NOW);
  }
  protected lateDays(ticket: Ticket) {
    return ticketLateDays(ticket, NOW);
  }
  protected monthLabel(competence: string) {
    return competenceMonth(competence, this.lang());
  }
  protected money(v: number) {
    return formatCurrency(v, this.lang());
  }
  protected date(iso: string) {
    return formatDate(iso, this.lang());
  }
}
