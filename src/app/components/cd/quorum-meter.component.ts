import { ChangeDetectionStrategy, Component, Input } from '@angular/core';
import { TranslocoModule } from '@jsverse/transloco';
import { IconComponent } from '@app/components/ui/icon-base.component';
import { usePlural } from '@app/lib/i18n';
import type { QuorumResult } from '@app/core/data/query';

/**
 * O quórum é a soma das frações que votaram contra o mínimo da convenção.
 * A marca do exigido fica desenhada na barra: dá para ver de longe se a ata
 * pode ou não ser lavrada.
 */
@Component({
  selector: 'cd-quorum-meter',
  standalone: true,
  imports: [TranslocoModule, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="surface-card rounded-2xl border p-5 shadow-theme-sm" *transloco="let t">
      <div class="flex flex-wrap items-baseline justify-between gap-2">
        <h4 class="flex items-center gap-2 text-sm font-semibold text-heading">
          <app-icon name="scale" [size]="16" class="text-brand-500" />
          {{ t('assemblies.quorumTitle') }}
        </h4>
        <span class="font-mono text-title-sm font-bold text-heading">{{ quorum.percent.toFixed(2) }}%</span>
      </div>

      <div class="relative mt-4 h-3 w-full overflow-hidden rounded-full bg-gray-100 dark:bg-gray-800">
        <div
          [class]="'h-full rounded-full transition-[width] ' + (quorum.reached ? 'bg-success-500' : 'bg-warning-500')"
          [style.width.%]="width()"
        ></div>
        <span
          class="absolute top-0 h-full w-0.5 bg-gray-500 dark:bg-gray-300"
          [style.left.%]="mark()"
          aria-hidden="true"
        ></span>
      </div>

      <p class="mt-2 text-xs text-muted">{{ t('assemblies.quorumRequired', { percent: quorum.requiredPercent }) }}</p>

      <p
        [class]="
          'mt-3 flex items-start gap-2 rounded-lg px-3 py-2.5 text-xs ' +
          (quorum.reached
            ? 'bg-success-50 text-success-700 dark:bg-success-500/15 dark:text-success-500'
            : 'bg-warning-50 text-warning-700 dark:bg-warning-500/15 dark:text-warning-500')
        "
      >
        <app-icon [name]="quorum.reached ? 'check-circle' : 'alert-triangle'" [size]="14" class="mt-0.5 shrink-0" />
        {{
          quorum.reached
            ? t('assemblies.quorumReached', { percent: quorum.percent.toFixed(2) })
            : t('assemblies.quorumMissing', { percent: quorum.missingPercent.toFixed(2) })
        }}
      </p>

      <p class="mt-2 text-xs text-muted">
        {{ t(pl('assemblies.quorumUnits', quorum.votedUnits), { count: quorum.votedUnits }) }} / {{ quorum.totalUnits }}
      </p>
    </div>
  `,
})
export class QuorumMeterComponent {
  @Input({ required: true }) quorum!: QuorumResult;
  protected pl = usePlural();

  protected width() {
    return Math.min(100, Math.max(0, this.quorum.percent));
  }
  protected mark() {
    return Math.min(100, Math.max(0, this.quorum.requiredPercent));
  }
}
