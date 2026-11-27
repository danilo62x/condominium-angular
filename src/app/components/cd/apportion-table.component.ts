import { ChangeDetectionStrategy, Component, Input, signal } from '@angular/core';
import { TranslocoModule } from '@jsverse/transloco';
import { IconComponent } from '@app/components/ui/icon-base.component';
import { formatCurrency } from '@app/lib/format';
import { fractionPercent } from '@app/lib/condo';
import { activeLang } from '@app/lib/lang';
import { usePlural } from '@app/lib/i18n';
import type { Apportionment } from '@app/core/data/query';

/**
 * A memória do rateio, linha a linha: fração da unidade, `despesa × fração`
 * e o valor arredondado. No pé, a conferência — a soma das cotas ordinárias
 * tem de bater exatamente com a despesa rateável do mês, e o resíduo de
 * arredondamento aparece nomeado, não escondido.
 */
@Component({
  selector: 'cd-apportion-table',
  standalone: true,
  imports: [TranslocoModule, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="surface-card rounded-2xl border shadow-theme-sm" *transloco="let t">
      <header class="border-b border-themed px-5 py-4">
        <h3 class="flex items-center gap-2 text-base font-semibold text-heading">
          <app-icon name="calculator" [size]="18" class="text-brand-500" />
          {{ t('apportion.title') }}
        </h3>
        <p class="mt-1 text-sm text-muted">{{ t('apportion.subtitle', { competence }) }}</p>
      </header>

      <div class="flex flex-wrap items-end justify-between gap-3 border-b border-themed px-5 py-4">
        <div>
          <p class="text-xs text-muted">{{ t('apportion.expense') }}</p>
          <p class="mt-1 text-title-sm font-bold text-heading">{{ money(apportionment.expense) }}</p>
        </div>
        <p class="text-xs text-muted">{{ t(pl('apportion.expenseHint', entryCount), { count: entryCount }) }}</p>
      </div>

      <div class="overflow-x-auto">
        <table class="w-full min-w-[520px] text-left text-sm">
          <thead>
            <tr class="border-b border-themed">
              <th class="px-5 py-2.5 font-medium text-muted">{{ t('apportion.colUnit') }}</th>
              <th class="px-5 py-2.5 text-right font-medium text-muted">{{ t('apportion.colFraction') }}</th>
              <th class="px-5 py-2.5 text-right font-medium text-muted">{{ t('apportion.colRaw') }}</th>
              <th class="px-5 py-2.5 text-right font-medium text-muted">{{ t('apportion.colAmount') }}</th>
            </tr>
          </thead>
          <tbody>
            @for (line of visibleLines(); track line.unitId) {
              <tr class="border-b border-themed last:border-0">
                <td class="px-5 py-2.5 font-medium text-heading">{{ line.code }}</td>
                <td class="px-5 py-2.5 text-right font-mono text-xs text-muted">
                  {{ fractionPercent(line.fraction) }}%
                </td>
                <td class="px-5 py-2.5 text-right font-mono text-xs text-muted">
                  {{ money(round4(line.raw)) }}
                </td>
                <td class="px-5 py-2.5 text-right font-mono font-medium text-heading">
                  {{ money(line.amount) }}
                  @if (line.adjustment !== 0) {
                    <span class="ml-1 text-[11px] font-normal text-brand-500">
                      ({{ line.adjustment > 0 ? '+' : '' }}{{ money(line.adjustment) }})
                    </span>
                  }
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>

      @if (apportionment.lines.length > preview) {
        <div class="border-t border-themed px-5 py-3">
          <button
            type="button"
            (click)="expanded.set(!expanded())"
            class="focus-ring inline-flex items-center gap-1.5 rounded-lg text-sm font-medium text-brand-600 dark:text-brand-400"
          >
            <app-icon [name]="expanded() ? 'chevron-down' : 'chevron-right'" [size]="14" />
            {{
              expanded()
                ? t('apportion.showLess')
                : t(pl('apportion.showAll', apportionment.lines.length), { count: apportionment.lines.length })
            }}
          </button>
        </div>
      }

      <footer class="space-y-2 border-t border-themed px-5 py-4">
        <div class="flex items-center justify-between gap-3 text-sm">
          <span class="text-body">{{ t('apportion.sum') }}</span>
          <span class="font-mono font-semibold text-heading">{{ money(apportionment.total) }}</span>
        </div>
        <div class="flex items-center justify-between gap-3 text-sm">
          <span class="text-body">{{ t('apportion.difference') }}</span>
          <span [class]="'font-mono font-semibold ' + (apportionment.closed ? 'text-success-600' : 'text-error-500')">
            {{ money(apportionment.difference) }}
          </span>
        </div>
        @if (apportionment.residue !== 0) {
          <div class="flex items-center justify-between gap-3 text-xs">
            <span class="text-muted">{{ t('apportion.residue') }}</span>
            <span class="font-mono text-muted">{{ money(apportionment.residue) }}</span>
          </div>
        }

        <div
          [class]="
            'mt-3 flex items-start gap-2 rounded-lg px-3 py-2.5 text-xs ' +
            (apportionment.closed
              ? 'bg-success-50 text-success-700 dark:bg-success-500/15 dark:text-success-500'
              : 'bg-error-50 text-error-700 dark:bg-error-500/15 dark:text-error-500')
          "
        >
          <app-icon
            [name]="apportionment.closed ? 'check-circle' : 'alert-triangle'"
            [size]="15"
            class="mt-0.5 shrink-0"
          />
          <span>{{ apportionment.closed ? t('apportion.closed') : t('apportion.notClosed') }}</span>
        </div>

        @if (apportionment.residue !== 0) {
          <p class="text-xs text-muted">{{ t('apportion.residueNote', { code: adjustedCode() }) }}</p>
        }
        <p class="text-xs text-muted">{{ t('apportion.reserveFundNote', { percent: reserveFundPercent }) }}</p>
      </footer>
    </div>
  `,
})
export class ApportionTableComponent {
  @Input({ required: true }) apportionment!: Apportionment;
  @Input({ required: true }) competence = '';
  /** Quantos lançamentos de despesa entraram na base. */
  @Input({ required: true }) entryCount = 0;
  @Input({ required: true }) reserveFundPercent = 0;
  /** Quantas linhas mostrar antes de expandir. */
  @Input() preview = 8;

  private lang = activeLang();
  protected pl = usePlural();
  protected expanded = signal(false);
  protected fractionPercent = fractionPercent;

  protected visibleLines() {
    return this.expanded() ? this.apportionment.lines : this.apportionment.lines.slice(0, this.preview);
  }

  protected adjustedCode() {
    return this.apportionment.lines.find((l) => l.unitId === this.apportionment.adjustedUnitId)?.code ?? '—';
  }

  protected round4(v: number) {
    return Math.round(v * 10000) / 10000;
  }

  protected money(v: number) {
    return formatCurrency(v, this.lang());
  }
}
