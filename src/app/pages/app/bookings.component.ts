import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslocoModule, TranslocoService } from '@jsverse/transloco';
import { PageHeaderComponent } from '@app/components/app/page-header.component';
import { IconComponent } from '@app/components/ui/icon-base.component';
import { EmptyStateComponent } from '@app/components/ui/empty-state.component';
import { ModalComponent } from '@app/components/ui/modal.component';
import { BookingCalendarComponent } from '@app/components/cd/booking-calendar.component';
import { BookingPillComponent } from '@app/components/cd/status-pill.component';
import { UnitTagComponent } from '@app/components/cd/unit-tag.component';
import { SeededTextComponent } from '@app/components/cd/seeded-text.component';
import { CondoService } from '@app/core/services/condo.service';
import { FiltersService } from '@app/core/services/filters.service';
import { UiService } from '@app/core/services/ui.service';
import {
  areaById,
  bookingCalendar,
  bookingsInMonth,
  bookingsOfDate,
  checkBooking,
  sortUnits,
  unitById,
  upcomingBookings,
} from '@app/core/data/query';
import { NOW, competenceOf, isoDate, startOfDay } from '@app/lib/clock';
import { formatCurrency, formatDate } from '@app/lib/format';
import { AREA_ICON, competenceMonth } from '@app/lib/condo';
import { activeLang } from '@app/lib/lang';
import { usePlural } from '@app/lib/i18n';
import { usePageTitle } from '@app/core/page-title';

function shiftCompetence(competence: string, months: number): string {
  const [y, m] = competence.split('-').map(Number);
  const d = new Date(y, m - 1 + months, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

interface Draft {
  areaId: number;
  unitId: number;
  date: string;
  startHour: number;
  endHour: number;
  note: string;
}

@Component({
  selector: 'app-bookings-page',
  standalone: true,
  imports: [
    FormsModule,
    TranslocoModule,
    PageHeaderComponent,
    IconComponent,
    EmptyStateComponent,
    ModalComponent,
    BookingCalendarComponent,
    BookingPillComponent,
    UnitTagComponent,
    SeededTextComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div *transloco="let t">
      <app-page-header [title]="t('bookings.title')" [subtitle]="t('bookings.subtitle')">
        <button
          type="button"
          (click)="formOpen.set(true)"
          class="focus-ring inline-flex h-10 items-center gap-2 rounded-lg bg-brand-500 px-4 text-sm font-medium text-white transition hover:bg-brand-600"
        >
          <app-icon name="plus" [size]="16" />
          {{ t('bookings.newCta') }}
        </button>
      </app-page-header>

      <div class="surface-card mb-5 flex flex-col gap-3 rounded-xl border p-4 lg:flex-row lg:items-center">
        <label class="flex items-center gap-2 text-sm text-muted">
          <span class="whitespace-nowrap">{{ t('bookings.filterArea') }}</span>
          <select
            [ngModel]="filters.areaId()"
            (ngModelChange)="filters.setAreaId($event === 'todas' ? 'todas' : toNumber($event))"
            class="focus-ring rounded-lg border border-themed bg-transparent px-3 py-2 text-sm text-body"
          >
            <option value="todas">{{ t('bookings.allAreas') }}</option>
            @for (a of condo.areas(); track a.id) {
              <option [value]="a.id">{{ t('areas.items.' + a.slug + '.name') }}</option>
            }
          </select>
        </label>

        <div class="flex items-center gap-2 lg:ml-auto">
          <button
            type="button"
            (click)="shiftMonth(-1)"
            [attr.aria-label]="t('bookings.monthPrev')"
            class="focus-ring flex h-10 w-10 items-center justify-center rounded-lg border border-themed text-muted transition hover:text-heading"
          >
            <app-icon name="chevron-left" [size]="16" />
          </button>
          <span class="min-w-[120px] text-center text-sm font-medium text-heading first-letter:uppercase">{{ monthLabel() }}</span>
          <button
            type="button"
            (click)="shiftMonth(1)"
            [attr.aria-label]="t('bookings.monthNext')"
            class="focus-ring flex h-10 w-10 items-center justify-center rounded-lg border border-themed text-muted transition hover:text-heading"
          >
            <app-icon name="chevron-right" [size]="16" />
          </button>
        </div>
      </div>

      <div class="grid gap-5 xl:grid-cols-3">
        <div class="xl:col-span-2">
          @if (monthBookingCount() === 0) {
            <div class="surface-card rounded-2xl border">
              <app-empty-state icon="calendar" [title]="t('bookings.empty')" [description]="t('bookings.emptyDesc')" [hasAction]="true">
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
            <cd-booking-calendar
              [cells]="cells()"
              [areas]="condo.areas()"
              [units]="condo.units()"
              [selected]="selected()"
              (onSelect)="selected.set($event)"
            />
          }
        </div>

        <div class="space-y-5">
          <section class="surface-card rounded-2xl border shadow-theme-sm">
            <header class="border-b border-themed px-5 py-4">
              <h2 class="text-base font-semibold text-heading">{{ t('bookings.dayTitle', { date: date(selected()) }) }}</h2>
            </header>

            @if (dayBookings().length === 0) {
              <app-empty-state icon="calendar" [title]="t('bookings.dayEmpty')" [description]="t('bookings.dayEmptyDesc')" />
            } @else {
              <ul class="divide-y divide-themed">
                @for (booking of dayBookings(); track booking.id) {
                  <li class="px-5 py-4">
                    <div class="flex items-start justify-between gap-3">
                      <div class="min-w-0">
                        <p class="flex items-center gap-2 text-sm font-medium text-heading">
                          <app-icon [name]="areaIcon(booking.areaId)" [size]="15" class="text-brand-500" />
                          {{ areaName(booking.areaId, t) }}
                        </p>
                        <p class="mt-1 text-xs text-muted">
                          {{ t('bookings.hours', { start: booking.startHour, end: booking.endHour }) }} ·
                          {{ t(pl('bookings.duration', booking.endHour - booking.startHour), { count: booking.endHour - booking.startHour }) }}
                        </p>
                        @if (booking.note) {
                          <p class="mt-0.5 text-xs text-muted">
                            <cd-seeded-text [text]="booking.note" scope="bookings.notes" fallback="" />
                          </p>
                        }
                      </div>
                      <cd-booking-pill [status]="booking.status" />
                    </div>

                    <div class="mt-3 flex flex-wrap items-center justify-between gap-2">
                      <cd-unit-tag [unit]="unitOf(booking.unitId)" [link]="true" />
                      <span class="font-mono text-sm text-heading">{{ booking.fee > 0 ? money(booking.fee) : t('bookings.free') }}</span>
                    </div>

                    @if (booking.status === 'solicitada' || booking.status === 'aprovada') {
                      <div class="mt-3 flex flex-wrap gap-2">
                        @if (booking.status === 'solicitada') {
                          <button
                            type="button"
                            (click)="onApprove(booking.id)"
                            class="focus-ring inline-flex items-center gap-1.5 rounded-lg bg-success-500 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-success-600"
                          >
                            <app-icon name="check" [size]="13" />
                            {{ t('bookings.approve') }}
                          </button>
                          <button
                            type="button"
                            (click)="onReject(booking.id)"
                            class="focus-ring inline-flex items-center gap-1.5 rounded-lg border border-themed px-3 py-1.5 text-xs font-medium text-body transition hover:bg-gray-50 dark:hover:bg-gray-800"
                          >
                            <app-icon name="x" [size]="13" />
                            {{ t('bookings.reject') }}
                          </button>
                        }
                        <button
                          type="button"
                          (click)="onCancel(booking.id)"
                          class="focus-ring inline-flex items-center gap-1.5 rounded-lg border border-themed px-3 py-1.5 text-xs font-medium text-error-600 transition hover:bg-error-50 dark:hover:bg-error-500/10"
                        >
                          <app-icon name="trash" [size]="13" />
                          {{ t('bookings.cancel') }}
                        </button>
                      </div>
                    }
                  </li>
                }
              </ul>
            }
          </section>

          <section class="surface-card rounded-2xl border shadow-theme-sm">
            <header class="border-b border-themed px-5 py-4">
              <h2 class="text-base font-semibold text-heading">{{ t('bookings.weekTitle') }}</h2>
            </header>
            @if (week().length === 0) {
              <p class="px-5 py-6 text-sm text-muted">{{ t('bookings.weekEmpty') }}</p>
            } @else {
              <ul class="divide-y divide-themed">
                @for (booking of week().slice(0, 8); track booking.id) {
                  <li class="flex items-center justify-between gap-3 px-5 py-2.5">
                    <span class="min-w-0">
                      <span class="block truncate text-sm text-body">{{ areaName(booking.areaId, t) }}</span>
                      <span class="block text-xs text-muted">
                        {{ date(booking.date) }} · {{ t('bookings.hours', { start: booking.startHour, end: booking.endHour }) }}
                      </span>
                    </span>
                    <span class="shrink-0 text-xs font-medium text-heading">{{ unitOf(booking.unitId)?.code }}</span>
                  </li>
                }
              </ul>
            }
          </section>
        </div>
      </div>

      <!-- Nova reserva -->
      <app-modal
        [open]="formOpen()"
        [title]="t('bookings.newTitle')"
        [subtitle]="t('bookings.newSubtitle')"
        size="lg"
        [hasFooter]="true"
        (closed)="formOpen.set(false)"
      >
        <div class="grid gap-4 sm:grid-cols-2">
          <label class="space-y-1.5">
            <span class="block text-sm font-medium text-heading">{{ t('bookings.area') }}</span>
            <select
              [ngModel]="draft().areaId"
              (ngModelChange)="patchDraft({ areaId: toNumber($event) })"
              class="focus-ring w-full rounded-lg border border-themed bg-transparent px-3.5 py-2.5 text-sm text-body"
            >
              @for (a of condo.areas(); track a.id) {
                <option [value]="a.id">{{ t('areas.items.' + a.slug + '.name') }}</option>
              }
            </select>
          </label>

          <label class="space-y-1.5">
            <span class="block text-sm font-medium text-heading">{{ t('bookings.unit') }}</span>
            <select
              [ngModel]="draft().unitId"
              (ngModelChange)="patchDraft({ unitId: toNumber($event) })"
              class="focus-ring w-full rounded-lg border border-themed bg-transparent px-3.5 py-2.5 text-sm text-body"
            >
              @for (u of sortedUnits(); track u.id) {
                <option [value]="u.id">{{ u.code }}</option>
              }
            </select>
          </label>

          <label class="space-y-1.5">
            <span class="block text-sm font-medium text-heading">{{ t('bookings.date') }}</span>
            <input
              type="date"
              [ngModel]="draft().date"
              (ngModelChange)="patchDraft({ date: $event })"
              class="focus-ring w-full rounded-lg border border-themed bg-transparent px-3.5 py-2.5 text-sm text-body"
            />
          </label>

          <div class="grid grid-cols-2 gap-3">
            <label class="space-y-1.5">
              <span class="block text-sm font-medium text-heading">{{ t('bookings.start') }}</span>
              <select
                [ngModel]="draft().startHour"
                (ngModelChange)="patchDraft({ startHour: toNumber($event) })"
                class="focus-ring w-full rounded-lg border border-themed bg-transparent px-3.5 py-2.5 text-sm text-body"
              >
                @for (h of hours; track h) {
                  <option [value]="h">{{ pad(h) }}{{ t('common.hoursShort') }}</option>
                }
              </select>
            </label>
            <label class="space-y-1.5">
              <span class="block text-sm font-medium text-heading">{{ t('bookings.end') }}</span>
              <select
                [ngModel]="draft().endHour"
                (ngModelChange)="patchDraft({ endHour: toNumber($event) })"
                class="focus-ring w-full rounded-lg border border-themed bg-transparent px-3.5 py-2.5 text-sm text-body"
              >
                @for (h of hours; track h) {
                  <option [value]="h">{{ pad(h) }}{{ t('common.hoursShort') }}</option>
                }
              </select>
            </label>
          </div>

          <label class="space-y-1.5 sm:col-span-2">
            <span class="block text-sm font-medium text-heading">{{ t('bookings.note') }}</span>
            <input
              [ngModel]="draft().note"
              (ngModelChange)="patchDraft({ note: $event })"
              [placeholder]="t('bookings.notePlaceholder')"
              class="focus-ring w-full rounded-lg border border-themed bg-transparent px-3.5 py-2.5 text-sm text-body placeholder:text-muted"
            />
          </label>
        </div>

        @if (draftArea(); as area) {
          <div class="mt-5 rounded-xl border border-themed p-4">
            <h4 class="text-xs font-semibold tracking-wider text-muted uppercase">{{ t('bookings.ruleTitle') }}</h4>
            <ul class="mt-2 space-y-1 text-xs text-muted">
              <li>{{ t('areas.openHours', { open: area.openHour, close: area.closeHour }) }}</li>
              <li>{{ t(pl('areas.minHours', area.minHours), { count: area.minHours }) }}</li>
              <li>{{ t(pl('areas.maxPerMonth', area.maxPerMonth), { count: area.maxPerMonth }) }}</li>
              <li>{{ t(pl('bookings.usedThisMonth', usedInMonth()), { count: usedInMonth() }) }}</li>
              <li>{{ t('bookings.fee') }}: {{ area.feeAmount > 0 ? money(area.feeAmount) : t('bookings.free') }}</li>
            </ul>
          </div>
        }

        <div
          [class]="
            'mt-4 flex items-start gap-2 rounded-lg px-3 py-2.5 text-xs ' +
            (check().ok
              ? 'bg-success-50 text-success-700 dark:bg-success-500/15 dark:text-success-500'
              : 'bg-error-50 text-error-700 dark:bg-error-500/15 dark:text-error-500')
          "
        >
          <app-icon [name]="check().ok ? 'check-circle' : 'alert-triangle'" [size]="15" class="mt-0.5 shrink-0" />
          <span>
            {{
              check().ok
                ? t(pl('bookings.duration', durationOf()), { count: durationOf() })
                : t(issueKey(), check().params ?? {})
            }}
          </span>
        </div>

        <ng-container modalFooter>
          <button
            type="button"
            (click)="formOpen.set(false)"
            class="focus-ring rounded-lg border border-themed px-4 py-2 text-sm font-medium text-body transition hover:bg-gray-50 dark:hover:bg-gray-800"
          >
            {{ t('common.cancel') }}
          </button>
          <button
            type="button"
            [disabled]="!check().ok"
            (click)="submitDraft()"
            class="focus-ring rounded-lg bg-brand-500 px-4 py-2 text-sm font-medium text-white transition hover:bg-brand-600 disabled:opacity-50"
          >
            {{ t('bookings.submit') }}
          </button>
        </ng-container>
      </app-modal>
    </div>
  `,
})
export class BookingsPageComponent {
  protected condo = inject(CondoService);
  protected filters = inject(FiltersService);
  private ui = inject(UiService);
  private transloco = inject(TranslocoService);
  private lang = activeLang();

  protected readonly hours = Array.from({ length: 17 }, (_, i) => i + 7);
  protected pl = usePlural();
  /** Issues cujo texto tem forma plural (`_one`/`_other`); os demais não. */
  private readonly PLURAL_ISSUES = new Set(['minHours', 'maxPerMonth']);

  protected month = signal(competenceOf(0));
  protected selected = signal(isoDate(startOfDay(NOW)));
  protected formOpen = signal(false);

  protected readonly sortedUnits = computed(() => sortUnits(this.condo.units()));

  protected draft = signal<Draft>({
    areaId: 1,
    unitId: 1,
    date: isoDate(startOfDay(NOW)),
    startHour: 18,
    endHour: 22,
    note: '',
  });

  constructor() {
    usePageTitle('bookings.title');
    const first = this.sortedUnits()[0];
    if (first) this.draft.update((d) => ({ ...d, unitId: first.id }));
  }

  protected readonly cells = computed(() => bookingCalendar(this.condo.bookings(), this.month(), this.filters.areaId(), NOW));
  protected readonly monthBookingCount = computed(() =>
    this.cells()
      .filter((c) => c.inMonth)
      .reduce((sum, c) => sum + c.bookings.length, 0)
  );

  protected readonly dayBookings = computed(() => {
    const list = bookingsOfDate(this.condo.bookings(), this.selected());
    const areaId = this.filters.areaId();
    return areaId === 'todas' ? list : list.filter((b) => b.areaId === areaId);
  });

  protected readonly week = computed(() => upcomingBookings(this.condo.bookings(), 7, NOW));

  protected readonly draftArea = computed(() => areaById(this.condo.areas(), this.draft().areaId));
  protected readonly check = computed(() =>
    checkBooking(this.draft(), this.draftArea(), this.condo.bookings(), this.condo.units(), NOW)
  );
  protected readonly usedInMonth = computed(
    () => bookingsInMonth(this.condo.bookings(), this.draft().unitId, this.draft().areaId, this.draft().date).length
  );

  protected patchDraft(patch: Partial<Draft>) {
    this.draft.update((d) => ({ ...d, ...patch }));
  }

  protected toNumber(v: string) {
    return Number(v);
  }

  /** Chave de `bookings.issues.*` — com sufixo de plural só para os dois casos que o têm. */
  private issueKeyOf(issue: string | undefined, params: Record<string, string | number> | undefined) {
    const base = 'bookings.issues.' + issue;
    if (issue && this.PLURAL_ISSUES.has(issue) && typeof params?.['count'] === 'number') {
      return this.pl(base, params['count'] as number);
    }
    return base;
  }

  protected issueKey() {
    const c = this.check();
    return this.issueKeyOf(c.issue, c.params);
  }

  protected durationOf() {
    const d = this.draft();
    return Math.max(0, d.endHour - d.startHour);
  }

  protected submitDraft() {
    const result = this.condo.requestBooking(this.draft());
    if (!result.ok) {
      this.ui.notifyError(this.transloco.translate(this.issueKeyOf(result.issue, result.params), result.params ?? {}));
      return;
    }
    const unit = unitById(this.condo.units(), this.draft().unitId);
    this.ui.notifySuccess(this.transloco.translate('bookings.created', { code: unit?.code ?? '' }));
    this.formOpen.set(false);
    this.selected.set(this.draft().date);
    this.month.set(this.draft().date.slice(0, 7));
  }

  protected onApprove(id: number) {
    const result = this.condo.approveBooking(id);
    if (!result.ok) this.ui.notifyError(this.transloco.translate(this.issueKeyOf(result.issue, result.params), result.params ?? {}));
    else this.ui.notifySuccess(this.transloco.translate('bookings.approved'));
  }
  protected onReject(id: number) {
    this.condo.rejectBooking(id);
    this.ui.notifySuccess(this.transloco.translate('bookings.rejected'));
  }
  protected onCancel(id: number) {
    this.condo.cancelBooking(id);
    this.ui.notifySuccess(this.transloco.translate('bookings.cancelled'));
  }

  protected shiftMonth(delta: number) {
    this.month.update((m) => shiftCompetence(m, delta));
  }

  protected clearFilters() {
    this.filters.setAreaId('todas');
    this.month.set(competenceOf(0));
  }

  protected unitOf(id: number) {
    return unitById(this.condo.units(), id);
  }
  protected areaIcon(id: number) {
    const area = areaById(this.condo.areas(), id);
    return AREA_ICON[area?.slug ?? ''] ?? 'calendar';
  }
  protected areaName(id: number, t: (key: string) => string) {
    const area = areaById(this.condo.areas(), id);
    return area ? t('areas.items.' + area.slug + '.name') : '—';
  }
  protected monthLabel() {
    return competenceMonth(this.month(), this.lang());
  }
  protected money(v: number) {
    return formatCurrency(v, this.lang());
  }
  protected date(iso: string) {
    return formatDate(iso, this.lang());
  }
  protected pad(h: number) {
    return String(h).padStart(2, '0');
  }
}
