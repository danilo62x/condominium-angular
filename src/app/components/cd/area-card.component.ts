import { ChangeDetectionStrategy, Component, Input } from '@angular/core';
import { TranslocoModule } from '@jsverse/transloco';
import { IconComponent } from '@app/components/ui/icon-base.component';
import { cdImage } from '@app/core/data/mock';
import { formatCurrency } from '@app/lib/format';
import { AREA_ICON } from '@app/lib/condo';
import { activeLang } from '@app/lib/lang';
import { usePlural } from '@app/lib/i18n';
import type { CommonArea } from '@app/core/data/types';

/** Cartão de área comum — capacidade, taxa e regra de uso. */
@Component({
  selector: 'cd-area-card',
  standalone: true,
  imports: [TranslocoModule, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <article
      class="surface-card flex h-full flex-col overflow-hidden rounded-2xl border shadow-theme-sm transition hover:shadow-theme-md"
      *transloco="let t"
    >
      <div class="relative h-44 overflow-hidden">
        <img
          [src]="image()"
          [alt]="t('areas.items.' + area.slug + '.name')"
          loading="lazy"
          class="h-full w-full object-cover"
        />
        <span class="absolute top-3 left-3 flex items-center gap-1.5 rounded-full bg-white/90 px-2.5 py-1 text-xs font-medium text-gray-900 backdrop-blur dark:bg-gray-900/80 dark:text-gray-100">
          <app-icon [name]="icon()" [size]="13" />
          {{ area.feeAmount > 0 ? money() : t('areas.free') }}
        </span>
      </div>

      <div class="flex flex-1 flex-col p-5">
        <h3 class="text-base font-semibold text-heading">{{ t('areas.items.' + area.slug + '.name') }}</h3>
        <p class="mt-1.5 text-sm text-muted">{{ t('areas.items.' + area.slug + '.desc') }}</p>

        <dl class="mt-4 grid grid-cols-2 gap-3 text-xs">
          <div>
            <dt class="text-muted">{{ t('settings.areaCapacity') }}</dt>
            <dd class="mt-0.5 font-medium text-heading">{{ t(pl('areas.capacity', area.capacity), { count: area.capacity }) }}</dd>
          </div>
          <div>
            <dt class="text-muted">{{ t('settings.areaHours') }}</dt>
            <dd class="mt-0.5 font-medium text-heading">
              {{ t('areas.openHours', { open: area.openHour, close: area.closeHour }) }}
            </dd>
          </div>
        </dl>

        <ul class="mt-4 space-y-1.5 text-xs text-muted">
          <li class="flex items-start gap-2">
            <app-icon name="clock" [size]="13" class="mt-0.5 shrink-0 text-brand-500" />
            {{ t(pl('areas.minHours', area.minHours), { count: area.minHours }) }}
          </li>
          <li class="flex items-start gap-2">
            <app-icon name="calendar" [size]="13" class="mt-0.5 shrink-0 text-brand-500" />
            {{ t(pl('areas.maxPerMonth', area.maxPerMonth), { count: area.maxPerMonth }) }}
          </li>
          @for (rule of rules(); track rule) {
            <li class="flex items-start gap-2">
              <app-icon name="check" [size]="13" class="mt-0.5 shrink-0 text-success-500" />
              {{ t('areas.rules.' + rule) }}
            </li>
          }
        </ul>
      </div>
    </article>
  `,
})
export class AreaCardComponent {
  @Input({ required: true }) area!: CommonArea;
  /** Mostra a lista completa de regras, e não só as duas primeiras. */
  @Input() full = false;

  private lang = activeLang();
  protected pl = usePlural();

  protected rules() {
    return this.full ? this.area.rules : this.area.rules.slice(0, 2);
  }
  protected image() {
    return cdImage(this.area.seeds[0], 800, 480);
  }
  protected icon() {
    return AREA_ICON[this.area.slug] ?? 'calendar';
  }
  protected money() {
    return formatCurrency(this.area.feeAmount, this.lang());
  }
}
