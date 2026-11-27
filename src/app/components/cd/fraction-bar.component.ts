import { ChangeDetectionStrategy, Component, Input } from '@angular/core';
import { TranslocoModule } from '@jsverse/transloco';
import { IconComponent } from '@app/components/ui/icon-base.component';
import { usePlural } from '@app/lib/i18n';

/**
 * A conferência das frações ideais. Verde só quando fecha 100% — se não
 * fechar, o rateio inteiro sai errado, e a tela precisa dizer isso.
 */
@Component({
  selector: 'cd-fraction-bar',
  standalone: true,
  imports: [TranslocoModule, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div
      *transloco="let t"
      [class]="
        'rounded-xl border p-4 ' +
        (closed
          ? 'border-success-200 bg-success-25 dark:border-success-500/30 dark:bg-success-500/10'
          : 'border-warning-200 bg-warning-25 dark:border-warning-500/30 dark:bg-warning-500/10')
      "
    >
      <div class="flex flex-wrap items-center justify-between gap-2">
        <p class="flex items-center gap-2 text-sm font-semibold text-heading">
          <app-icon
            [name]="closed ? 'check-circle' : 'alert-triangle'"
            [size]="16"
            [class]="closed ? 'text-success-600' : 'text-warning-600'"
          />
          {{ t('units.sumTitle') }}
        </p>
        <p class="font-mono text-sm font-semibold text-heading">{{ percent.toFixed(4) }}%</p>
      </div>

      <div class="mt-3 h-2 w-full overflow-hidden rounded-full bg-white/70 dark:bg-gray-900/40">
        <div
          [class]="'h-full rounded-full transition-[width] ' + (closed ? 'bg-success-500' : 'bg-warning-500')"
          [style.width.%]="width()"
        ></div>
      </div>

      <p class="mt-2 text-xs text-muted">{{ closed ? t('units.sumOk') : t('units.sumFail') }}</p>
      <p class="mt-1 text-xs text-muted">{{ t(pl('apportion.unitsCounted', units), { count: units }) }}</p>
      @if (note) {
        <p class="mt-1 text-xs text-muted">{{ note }}</p>
      }
    </div>
  `,
})
export class FractionBarComponent {
  /** Soma das frações em porcentagem. */
  @Input({ required: true }) percent = 0;
  @Input({ required: true }) closed = false;
  @Input({ required: true }) units = 0;
  /** Texto extra quando o recorte da tela não é o condomínio inteiro. */
  @Input() note?: string;

  protected pl = usePlural();

  protected width() {
    return Math.min(100, Math.max(0, this.percent));
  }
}
