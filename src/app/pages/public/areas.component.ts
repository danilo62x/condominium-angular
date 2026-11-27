import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoModule } from '@jsverse/transloco';
import { IconComponent } from '@app/components/ui/icon-base.component';
import { CondoService } from '@app/core/services/condo.service';
import { cdImage } from '@app/core/data/mock';
import { blockingBookings } from '@app/core/data/query';
import { NOW, isoDate } from '@app/lib/clock';
import { formatCurrency } from '@app/lib/format';
import { AREA_ICON } from '@app/lib/condo';
import { activeLang } from '@app/lib/lang';
import { usePageTitle } from '@app/core/page-title';
import { usePlural } from '@app/lib/i18n';
import type { CommonArea } from '@app/core/data/types';

/** Sete dias a partir de hoje, resolvidos numa passada só. */
function nextDays(count: number): { date: string; label: number }[] {
  const out: { date: string; label: number }[] = [];
  for (let i = 0; i < count; i++) {
    const d = new Date(NOW);
    d.setDate(d.getDate() + i);
    out.push({ date: isoDate(d), label: d.getDate() });
  }
  return out;
}

@Component({
  selector: 'app-areas-page',
  standalone: true,
  imports: [RouterLink, TranslocoModule, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16" *transloco="let t">
      <header class="max-w-2xl">
        <h1 class="text-title-sm font-bold text-heading sm:text-title-md">{{ t('areas.title') }}</h1>
        <p class="mt-3 text-sm text-muted sm:text-base">{{ t('areas.subtitle') }}</p>
      </header>

      <div class="mt-10 space-y-8">
        @for (area of condo.areas(); track area.id) {
          <article class="surface-card overflow-hidden rounded-2xl border shadow-theme-sm lg:flex">
            <div class="lg:w-2/5">
              <img
                [src]="image(area)"
                [alt]="t('areas.items.' + area.slug + '.name')"
                loading="lazy"
                class="h-56 w-full object-cover lg:h-full"
              />
            </div>

            <div class="flex-1 p-6">
              <div class="flex flex-wrap items-center gap-3">
                <span class="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-500 dark:bg-brand-500/15">
                  <app-icon [name]="icon(area)" [size]="20" />
                </span>
                <h2 class="text-lg font-semibold text-heading">{{ t('areas.items.' + area.slug + '.name') }}</h2>
                <span class="ml-auto rounded-full bg-gray-100 px-3 py-1 text-sm font-semibold text-heading dark:bg-gray-800">
                  {{ area.feeAmount > 0 ? money(area.feeAmount) : t('areas.free') }}
                </span>
              </div>

              <p class="mt-3 text-sm text-muted">{{ t('areas.items.' + area.slug + '.desc') }}</p>

              <dl class="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-4">
                <div class="min-w-0 rounded-xl bg-gray-50 p-3 dark:bg-gray-800/60">
                  <dt class="text-xs text-muted">{{ t('settings.areaCapacity') }}</dt>
                  <dd class="mt-1 text-xs font-medium text-heading">{{ t(pl('areas.capacity', area.capacity), { count: area.capacity }) }}</dd>
                </div>
                <div class="min-w-0 rounded-xl bg-gray-50 p-3 dark:bg-gray-800/60">
                  <dt class="text-xs text-muted">{{ t('areas.fee') }}</dt>
                  <dd class="mt-1 text-xs font-medium text-heading">
                    {{ area.feeAmount > 0 ? money(area.feeAmount) : t('areas.free') }}
                  </dd>
                </div>
                <div class="min-w-0 rounded-xl bg-gray-50 p-3 dark:bg-gray-800/60">
                  <dt class="text-xs text-muted">{{ t('settings.areaMinHours') }}</dt>
                  <dd class="mt-1 text-xs font-medium text-heading">{{ t(pl('areas.minHours', area.minHours), { count: area.minHours }) }}</dd>
                </div>
                <div class="min-w-0 rounded-xl bg-gray-50 p-3 dark:bg-gray-800/60">
                  <dt class="text-xs text-muted">{{ t('settings.areaMaxPerMonth') }}</dt>
                  <dd class="mt-1 text-xs font-medium text-heading">{{ t(pl('areas.maxPerMonth', area.maxPerMonth), { count: area.maxPerMonth }) }}</dd>
                </div>
              </dl>

              <div class="mt-5">
                <h3 class="text-xs font-semibold tracking-wider text-muted uppercase">{{ t('areas.rulesTitle') }}</h3>
                <ul class="mt-2 grid gap-1.5 sm:grid-cols-2">
                  @for (rule of area.rules; track rule) {
                    <li class="flex items-start gap-2 text-xs text-body">
                      <app-icon name="check" [size]="13" class="mt-0.5 shrink-0 text-success-500" />
                      {{ t('areas.rules.' + rule) }}
                    </li>
                  }
                </ul>
                <p class="mt-2 text-xs text-muted">{{ t('areas.openHours', { open: area.openHour, close: area.closeHour }) }}</p>
              </div>

              <div class="mt-5">
                <h3 class="text-xs font-semibold tracking-wider text-muted uppercase">{{ t('areas.availabilityTitle') }}</h3>
                <div class="mt-2 -mx-1 overflow-x-auto pb-1">
                  <div class="flex min-w-max gap-2 px-1">
                    @for (day of days; track day.date) {
                      <span
                        [class]="
                          'flex w-16 shrink-0 flex-col items-center rounded-xl border px-2 py-2 text-center ' +
                          (isBusy(area, day.date)
                            ? 'border-warning-200 bg-warning-50 dark:border-warning-500/30 dark:bg-warning-500/10'
                            : 'border-success-200 bg-success-50 dark:border-success-500/30 dark:bg-success-500/10')
                        "
                      >
                        <span class="text-sm font-semibold text-heading">{{ day.label }}</span>
                        <span
                          [class]="
                            'mt-0.5 text-[10px] font-medium ' +
                            (isBusy(area, day.date)
                              ? 'text-warning-700 dark:text-warning-500'
                              : 'text-success-700 dark:text-success-500')
                          "
                        >
                          {{ isBusy(area, day.date) ? t('areas.availabilityBusy') : t('areas.availabilityFree') }}
                        </span>
                      </span>
                    }
                  </div>
                </div>
              </div>

              <a
                routerLink="/contato"
                class="mt-6 inline-flex h-11 items-center gap-2 rounded-xl bg-brand-500 px-5 text-sm font-semibold text-white transition hover:bg-brand-600"
              >
                <app-icon name="calendar" [size]="16" />
                {{ t('areas.bookCta') }}
              </a>
            </div>
          </article>
        }
      </div>
    </div>
  `,
})
export class AreasPageComponent {
  protected condo = inject(CondoService);
  private lang = activeLang();
  protected readonly days = nextDays(7);
  protected pl = usePlural();

  constructor() {
    usePageTitle('areas.title');
  }

  private busyDates(area: CommonArea) {
    return new Set(blockingBookings(this.condo.bookings()).filter((b) => b.areaId === area.id).map((b) => b.date));
  }

  protected isBusy(area: CommonArea, date: string) {
    return this.busyDates(area).has(date);
  }

  protected image(area: CommonArea) {
    return cdImage(area.seeds[0], 900, 640);
  }
  protected icon(area: CommonArea) {
    return AREA_ICON[area.slug] ?? 'calendar';
  }
  protected money(v: number) {
    return formatCurrency(v, this.lang());
  }
}
