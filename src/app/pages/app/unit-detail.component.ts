import { ChangeDetectionStrategy, Component, Input, computed, effect, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoModule, TranslocoService } from '@jsverse/transloco';
import { PageHeaderComponent } from '@app/components/app/page-header.component';
import { TabsComponent, type TabItem } from '@app/components/ui/tabs.component';
import { AvatarComponent } from '@app/components/ui/avatar.component';
import { EmptyStateComponent } from '@app/components/ui/empty-state.component';
import { IconComponent } from '@app/components/ui/icon-base.component';
import type { Crumb } from '@app/components/ui/breadcrumb.component';
import { BookingPillComponent, DuePillComponent, PriorityPillComponent, TicketPillComponent } from '@app/components/cd/status-pill.component';
import { SeededTextComponent } from '@app/components/cd/seeded-text.component';
import { CondoService } from '@app/core/services/condo.service';
import {
  areaById,
  bookingsOfUnit,
  delinquency,
  dueStatus,
  duesOfUnit,
  ownerOf,
  residentsOf,
  ticketLateDays,
  ticketsOfUnit,
  unitById,
} from '@app/core/data/query';
import { NOW } from '@app/lib/clock';
import { formatCurrency, formatDate } from '@app/lib/format';
import { competenceMonth, floorKey, fractionPercent } from '@app/lib/condo';
import { activeLang } from '@app/lib/lang';
import { setLiteralTitle } from '@app/core/page-title';
import { usePlural } from '@app/lib/i18n';

@Component({
  selector: 'app-unit-detail-page',
  standalone: true,
  imports: [
    RouterLink,
    TranslocoModule,
    PageHeaderComponent,
    TabsComponent,
    AvatarComponent,
    EmptyStateComponent,
    IconComponent,
    BookingPillComponent,
    DuePillComponent,
    PriorityPillComponent,
    TicketPillComponent,
    SeededTextComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ng-container *transloco="let t">
      @if (unit(); as unit) {
        <app-page-header
          [title]="unit.code"
          [subtitle]="t('unitDetail.subtitle', { kind: t('unitKind.' + unit.kind), area: unit.areaM2, fraction: fractionPercent(unit.fraction) })"
          [crumbs]="crumbs(t, unit)"
        >
          <a
            routerLink="/app/unidades"
            class="focus-ring inline-flex h-10 items-center gap-2 rounded-lg border border-themed px-4 text-sm font-medium text-body transition hover:bg-gray-50 dark:hover:bg-gray-800"
          >
            <app-icon name="chevron-left" [size]="16" />
            {{ t('unitDetail.back') }}
          </a>
        </app-page-header>

        <app-tabs [tabs]="tabs(t)" [value]="tab()" (onChange)="tab.set($event)">
          @switch (tab()) {
            @case (0) {
              <div class="grid gap-5 lg:grid-cols-2">
                <div class="surface-card rounded-2xl border p-5 shadow-theme-sm">
                  <h3 class="text-sm font-semibold tracking-wider text-muted uppercase">{{ t('unitDetail.ownerTitle') }}</h3>
                  @if (owner(); as owner) {
                    <div class="mt-4 flex items-center gap-3">
                      <app-avatar [src]="owner.avatar" [name]="owner.name" size="lg" />
                      <div class="min-w-0">
                        <p class="font-medium text-heading">{{ owner.name }}</p>
                        <p class="text-xs text-muted">{{ t('personRole.' + owner.role) }}</p>
                        <p class="mt-1 truncate text-xs text-muted">{{ owner.email }}</p>
                        <p class="text-xs text-muted">{{ owner.phone }}</p>
                      </div>
                    </div>
                  } @else {
                    <p class="mt-3 text-sm text-muted">{{ t('common.none') }}</p>
                  }
                </div>

                <div class="surface-card rounded-2xl border p-5 shadow-theme-sm">
                  <h3 class="text-sm font-semibold tracking-wider text-muted uppercase">{{ t('unitDetail.residentsTitle') }}</h3>
                  @if (residents().length === 0) {
                    <p class="mt-3 text-sm text-muted">{{ t('unitDetail.residentsEmpty') }}</p>
                  } @else {
                    <ul class="mt-4 space-y-3">
                      @for (person of residents(); track person.id) {
                        <li class="flex items-center gap-3">
                          <app-avatar [src]="person.avatar" [name]="person.name" size="sm" />
                          <div class="min-w-0">
                            <p class="text-sm font-medium text-heading">{{ person.name }}</p>
                            <p class="truncate text-xs text-muted">{{ t('personRole.' + person.role) }} · {{ person.phone }}</p>
                          </div>
                        </li>
                      }
                    </ul>
                  }
                </div>

                <div class="surface-card rounded-2xl border p-5 shadow-theme-sm">
                  <h3 class="text-sm font-semibold tracking-wider text-muted uppercase">{{ t('unitDetail.vehiclesTitle') }}</h3>
                  @if (unit.vehicles.length === 0) {
                    <p class="mt-3 text-sm text-muted">{{ t('unitDetail.vehiclesEmpty') }}</p>
                  } @else {
                    <div class="mt-4 flex items-center justify-between gap-3 text-xs text-muted">
                      <span>{{ t('unitDetail.model') }}</span>
                      <span>{{ t('unitDetail.plate') }}</span>
                    </div>
                    <ul class="mt-2 space-y-2">
                      @for (v of unit.vehicles; track v.plate) {
                        <li class="flex items-center justify-between gap-3 text-sm">
                          <span class="flex items-center gap-2 text-body">
                            <app-icon name="car" [size]="16" class="text-muted" />
                            {{ v.model }}
                          </span>
                          <span class="rounded-lg border border-themed px-2 py-0.5 font-mono text-xs text-heading">{{ v.plate }}</span>
                        </li>
                      }
                    </ul>
                  }
                </div>

                <div class="surface-card rounded-2xl border p-5 shadow-theme-sm">
                  <h3 class="text-sm font-semibold tracking-wider text-muted uppercase">{{ t('unitDetail.petsTitle') }}</h3>
                  @if (unit.pets.length === 0) {
                    <p class="mt-3 text-sm text-muted">{{ t('unitDetail.petsEmpty') }}</p>
                  } @else {
                    <ul class="mt-4 space-y-2">
                      @for (p of unit.pets; track p.name) {
                        <li class="flex items-center gap-2 text-sm text-body">
                          <app-icon name="paw" [size]="16" class="text-muted" />
                          {{ p.name }}
                          <span class="text-xs text-muted">{{ t('pet.' + p.kind) }}</span>
                        </li>
                      }
                    </ul>
                  }
                </div>
              </div>
            }

            @case (1) {
              <div class="space-y-5">
                <div class="surface-card rounded-2xl border p-5 shadow-theme-sm">
                  <h3 class="text-sm font-semibold text-heading">{{ t('unitDetail.delinquencyTitle') }}</h3>
                  @if (arrears().overdue > 0) {
                    <p class="mt-2 text-title-sm font-bold text-error-500">{{ arrears().rate.toFixed(1) }}%</p>
                    <p class="mt-1 text-sm text-muted">{{ t('unitDetail.delinquencyRate', { rate: arrears().rate.toFixed(1) }) }}</p>
                  } @else {
                    <p class="mt-2 text-sm text-muted">{{ t('unitDetail.delinquencyNone') }}</p>
                  }
                  <dl class="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
                    @for (item of arrearsItems(t); track item.label) {
                      <div class="rounded-xl bg-gray-50 p-3 dark:bg-gray-800/60">
                        <dt class="text-xs text-muted">{{ item.label }}</dt>
                        <dd class="mt-1 font-mono text-sm font-medium text-heading">{{ money(item.value) }}</dd>
                      </div>
                    }
                  </dl>
                </div>

                @if (unitDues().length === 0) {
                  <div class="surface-card rounded-2xl border">
                    <app-empty-state icon="receipt" [title]="t('unitDetail.duesEmpty')" />
                  </div>
                } @else {
                  <div class="surface-card overflow-hidden rounded-2xl border shadow-theme-sm">
                    <div class="overflow-x-auto">
                      <table class="w-full min-w-[560px] text-left text-sm">
                        <thead>
                          <tr class="border-b border-themed">
                            <th class="px-5 py-3 font-medium text-muted">{{ t('dues.competence') }}</th>
                            <th class="px-5 py-3 text-right font-medium text-muted">{{ t('dues.ordinary') }}</th>
                            <th class="px-5 py-3 text-right font-medium text-muted">{{ t('dues.reserveFund') }}</th>
                            <th class="px-5 py-3 text-right font-medium text-muted">{{ t('common.total') }}</th>
                            <th class="px-5 py-3 font-medium text-muted">{{ t('dues.dueAt') }}</th>
                            <th class="px-5 py-3 font-medium text-muted">{{ t('common.status') }}</th>
                          </tr>
                        </thead>
                        <tbody>
                          @for (due of unitDues(); track due.id) {
                            <tr class="border-b border-themed last:border-0">
                              <td class="px-5 py-3 font-medium text-heading">{{ monthLabel(due.competence) }}</td>
                              <td class="px-5 py-3 text-right font-mono text-muted">{{ money(due.ordinary) }}</td>
                              <td class="px-5 py-3 text-right font-mono text-muted">{{ money(due.reserveFund) }}</td>
                              <td class="px-5 py-3 text-right font-mono font-medium text-heading">{{ money(due.total) }}</td>
                              <td class="px-5 py-3 text-muted">{{ date(due.dueAt) }}</td>
                              <td class="px-5 py-3"><cd-due-pill [status]="dueStatus(due, NOW)" /></td>
                            </tr>
                          }
                        </tbody>
                      </table>
                    </div>
                  </div>
                }
              </div>
            }

            @case (2) {
              @if (unitBookings().length === 0) {
                <div class="surface-card rounded-2xl border">
                  <app-empty-state icon="calendar" [title]="t('unitDetail.bookingsEmpty')" [description]="t('unitDetail.bookingsEmptyDesc')" />
                </div>
              } @else {
                <ul class="surface-card divide-y divide-themed rounded-2xl border shadow-theme-sm">
                  @for (booking of unitBookings(); track booking.id) {
                    <li class="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
                      <div class="min-w-0">
                        <p class="text-sm font-medium text-heading">{{ areaName(booking.areaId, t) }}</p>
                        <p class="mt-0.5 text-xs text-muted">
                          {{ date(booking.date) }} · {{ t('bookings.hours', { start: booking.startHour, end: booking.endHour }) }}
                        </p>
                        @if (booking.note) {
                          <p class="mt-0.5 text-xs text-muted">
                            <cd-seeded-text [text]="booking.note" scope="bookings.notes" fallback="" />
                          </p>
                        }
                      </div>
                      <div class="flex items-center gap-3">
                        <span class="font-mono text-sm text-heading">{{ booking.fee > 0 ? money(booking.fee) : t('bookings.free') }}</span>
                        <cd-booking-pill [status]="booking.status" />
                      </div>
                    </li>
                  }
                </ul>
              }
            }

            @case (3) {
              @if (unitTickets().length === 0) {
                <div class="surface-card rounded-2xl border">
                  <app-empty-state icon="wrench" [title]="t('unitDetail.ticketsEmpty')" [description]="t('unitDetail.ticketsEmptyDesc')" />
                </div>
              } @else {
                <ul class="surface-card divide-y divide-themed rounded-2xl border shadow-theme-sm">
                  @for (ticket of unitTickets(); track ticket.id) {
                    <li class="px-5 py-3">
                      <div class="flex flex-wrap items-start justify-between gap-3">
                        <div class="min-w-0">
                          <p class="text-sm font-medium text-heading">{{ ticket.title }}</p>
                          <p class="mt-0.5 text-xs text-muted">{{ t('ticketKind.' + ticket.kind) }} · {{ date(ticket.openedAt) }}</p>
                        </div>
                        <div class="flex items-center gap-2">
                          <cd-priority-pill [priority]="ticket.priority" />
                          <cd-ticket-pill [status]="ticket.status" />
                        </div>
                      </div>
                      <p [class]="'mt-1.5 text-xs ' + (ticketLateDays(ticket, NOW) > 0 ? 'text-error-500' : 'text-muted')">
                        {{
                          ticketLateDays(ticket, NOW) > 0
                            ? t(pl('tickets.lateBy', ticketLateDays(ticket, NOW)), { count: ticketLateDays(ticket, NOW) })
                            : t('tickets.dueAt', { date: date(ticket.dueAt) })
                        }}
                      </p>
                    </li>
                  }
                </ul>
              }
            }
          }
        </app-tabs>
      } @else {
        <app-page-header [title]="t('unitDetail.notFound')" [hasAction]="false" />
        <div class="surface-card rounded-2xl border">
          <app-empty-state icon="building" [title]="t('unitDetail.notFound')" [description]="t('unitDetail.notFoundDesc')" [hasAction]="true">
            <a
              routerLink="/app/unidades"
              class="focus-ring inline-flex rounded-lg bg-brand-500 px-4 py-2 text-sm font-medium text-white transition hover:bg-brand-600"
            >
              {{ t('unitDetail.back') }}
            </a>
          </app-empty-state>
        </div>
      }
    </ng-container>
  `,
})
export class UnitDetailPageComponent {
  protected condo = inject(CondoService);
  private transloco = inject(TranslocoService);
  private lang = activeLang();

  protected readonly NOW = NOW;
  protected fractionPercent = fractionPercent;
  protected pl = usePlural();
  protected dueStatus = dueStatus;
  protected ticketLateDays = ticketLateDays;

  /** Vem do `withComponentInputBinding()` do router. */
  @Input() set id(v: string) {
    this._id.set(Number(v));
  }
  private _id = signal(0);

  protected readonly tab = signal(0);
  protected readonly unit = computed(() => unitById(this.condo.units(), this._id()));

  constructor() {
    effect(() => {
      const unit = this.unit();
      this.lang();
      setLiteralTitle(unit ? unit.code : this.transloco.translate('unitDetail.notFound'));
    });
  }

  protected readonly owner = computed(() => ownerOf(this.unit(), this.condo.people()));
  protected readonly residents = computed(() => residentsOf(this.unit(), this.condo.people()));
  protected readonly unitDues = computed(() => {
    const unit = this.unit();
    return unit ? duesOfUnit(this.condo.dues(), unit.id) : [];
  });
  protected readonly unitBookings = computed(() => {
    const unit = this.unit();
    return unit ? bookingsOfUnit(this.condo.bookings(), unit.id) : [];
  });
  protected readonly unitTickets = computed(() => {
    const unit = this.unit();
    return unit ? ticketsOfUnit(this.condo.tickets(), unit.id) : [];
  });
  protected readonly arrears = computed(() => {
    const unit = this.unit();
    return unit
      ? delinquency(this.condo.dues(), { unitId: unit.id }, NOW)
      : { issued: 0, paid: 0, open: 0, overdue: 0, agreement: 0, rate: 0, overdueCount: 0, count: 0 };
  });

  protected arrearsItems(t: (key: string) => string) {
    const a = this.arrears();
    return [
      { label: t('dues.issued'), value: a.issued },
      { label: t('dues.collected'), value: a.paid },
      { label: t('dues.openValue'), value: a.open },
      { label: t('dues.overdueValue'), value: a.overdue },
      { label: t('dues.agreementValue'), value: a.agreement },
    ];
  }

  protected tabs(t: (key: string) => string): TabItem[] {
    return [
      { label: t('unitDetail.tabProfile'), icon: 'user' },
      { label: t('unitDetail.tabDues'), icon: 'receipt' },
      { label: t('unitDetail.tabBookings'), icon: 'calendar' },
      { label: t('unitDetail.tabTickets'), icon: 'wrench' },
    ];
  }

  protected crumbs(
    t: (key: string, params?: Record<string, unknown>) => string,
    unit: { block: string; floor: number; code: string }
  ): Crumb[] {
    const floor = floorKey(unit.floor);
    return [
      { label: t('appNav.units'), href: '/app/unidades' },
      { label: t('common.block') + ' ' + unit.block },
      { label: t('floor.' + floor.key, floor.params) },
      { label: unit.code },
    ];
  }

  protected areaName(areaId: number, t: (key: string) => string) {
    const area = areaById(this.condo.areas(), areaId);
    return area ? t('areas.items.' + area.slug + '.name') : '—';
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
