import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output } from '@angular/core';
import { TranslocoModule } from '@jsverse/transloco';
import { IconComponent } from '@app/components/ui/icon-base.component';
import { AREA_ICON, BOOKING_STATUS_CHIP } from '@app/lib/condo';
import { activeLang } from '@app/lib/lang';
import type { CalendarCell } from '@app/core/data/query';
import type { BookingStatus, CommonArea, Unit } from '@app/core/data/types';

const WEEKDAY_KEYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
const STATUS_LEGEND: BookingStatus[] = ['aprovada', 'solicitada', 'recusada', 'cancelada'];

/**
 * Grade do mês. No celular a grade rola dentro do próprio contêiner em vez
 * de esticar a página — sete colunas de 44px não cabem em 360px de tela.
 */
@Component({
  selector: 'cd-booking-calendar',
  standalone: true,
  imports: [TranslocoModule, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="surface-card overflow-hidden rounded-2xl border shadow-theme-sm" *transloco="let t">
      <div class="overflow-x-auto">
        <div class="min-w-[640px]">
          <div class="grid grid-cols-7 border-b border-themed">
            @for (label of weekdays(); track label) {
              <div class="px-2 py-2.5 text-center text-xs font-medium text-muted capitalize">{{ label }}</div>
            }
          </div>

          <div class="grid grid-cols-7">
            @for (cell of cells; track cell.date) {
              <button
                type="button"
                (click)="onSelect.emit(cell.date)"
                [class]="
                  'flex min-h-[104px] flex-col gap-1 border-r border-b border-themed p-1.5 text-left transition last:border-r-0 ' +
                  (cell.date === selected ? 'bg-brand-50 dark:bg-brand-500/10' : 'hover:bg-gray-50 dark:hover:bg-white/5') +
                  ' ' + (cell.inMonth ? '' : 'opacity-45')
                "
              >
                <span
                  [class]="
                    'inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-medium ' +
                    (cell.isToday ? 'bg-brand-500 text-white' : cell.isPast ? 'text-muted' : 'text-heading')
                  "
                >
                  {{ cell.day }}
                </span>

                <span class="flex min-w-0 flex-col gap-1">
                  @for (b of cell.bookings.slice(0, 3); track b.id) {
                    <span
                      [class]="'flex min-w-0 items-center gap-1 rounded px-1 py-0.5 text-[10px] leading-tight ' + chip(b.status)"
                      [title]="areaName(b.areaId) + ' ' + codeOf(b.unitId) + ' ' + b.startHour + '-' + b.endHour"
                    >
                      <app-icon [name]="areaIcon(b.areaId)" [size]="10" />
                      <span class="truncate">{{ b.startHour }}-{{ b.endHour }} {{ codeOf(b.unitId) }}</span>
                    </span>
                  }
                  @if (cell.bookings.length > 3) {
                    <span class="px-1 text-[10px] text-muted">+{{ cell.bookings.length - 3 }}</span>
                  }
                </span>
              </button>
            }
          </div>
        </div>
      </div>

      <div class="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-themed px-4 py-3">
        <span class="text-xs font-medium text-muted">{{ t('bookings.legendTitle') }}</span>
        @for (status of statuses; track status) {
          <span class="flex items-center gap-1.5 text-xs text-muted">
            <span [class]="'h-3 w-3 rounded ' + firstClass(status)"></span>
            {{ t('bookingStatus.' + status) }}
          </span>
        }
      </div>
    </div>
  `,
})
export class BookingCalendarComponent {
  @Input({ required: true }) cells: CalendarCell[] = [];
  @Input({ required: true }) areas: CommonArea[] = [];
  @Input({ required: true }) units: Unit[] = [];
  @Input({ required: true }) selected = '';
  @Output() onSelect = new EventEmitter<string>();

  private lang = activeLang();
  protected readonly statuses = STATUS_LEGEND;

  protected weekdays() {
    const lang = this.lang();
    const locale = lang === 'pt-BR' ? 'pt-BR' : lang === 'es' ? 'es-ES' : 'en-US';
    const fmt = new Intl.DateTimeFormat(locale, { weekday: 'short' });
    return WEEKDAY_KEYS.map((_, i) => fmt.format(new Date(2024, 8, 1 + i)));
  }

  protected areaOf(id: number) {
    return this.areas.find((a) => a.id === id);
  }
  protected areaName(id: number) {
    return this.areaOf(id)?.name ?? '';
  }
  protected areaIcon(id: number) {
    return AREA_ICON[this.areaOf(id)?.slug ?? ''] ?? 'calendar';
  }
  protected codeOf(id: number) {
    return this.units.find((u) => u.id === id)?.code ?? '—';
  }
  protected chip(status: BookingStatus) {
    return BOOKING_STATUS_CHIP[status];
  }
  protected firstClass(status: BookingStatus) {
    return BOOKING_STATUS_CHIP[status].split(' ')[0];
  }
}
