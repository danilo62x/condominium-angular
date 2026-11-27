import { ChangeDetectionStrategy, Component, Input } from '@angular/core';
import { TranslocoModule, TranslocoService } from '@jsverse/transloco';
import { inject } from '@angular/core';
import { IconComponent } from '@app/components/ui/icon-base.component';
import { formatCurrency } from '@app/lib/format';
import { activeLang } from '@app/lib/lang';
import { pluralKey, usePlural } from '@app/lib/i18n';
import type { InterestResult } from '@app/core/data/query';
import type { CalcLine } from '@app/core/data/types';

/**
 * A memória de multa e juros de uma cota vencida — uma linha por parcela,
 * não só o total. O valor é calculado na hora da consulta: o campo
 * `interest` da cota só guarda o que foi efetivamente cobrado na baixa.
 */
@Component({
  selector: 'cd-interest-breakdown',
  standalone: true,
  imports: [TranslocoModule, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-3" *transloco="let t">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <h4 class="flex items-center gap-2 text-sm font-semibold text-heading">
          <app-icon name="calculator" [size]="16" class="text-brand-500" />
          {{ t('interest.title') }}
        </h4>
        @if (charge.days > 0) {
          <span class="rounded-full bg-error-50 px-2.5 py-1 text-xs font-medium text-error-600 dark:bg-error-500/15 dark:text-error-500">
            {{ t(pl('interest.lateBy', charge.days), { count: charge.days }) }}
          </span>
        }
      </div>

      @if (charge.days === 0) {
        <div class="flex items-start gap-2 rounded-lg bg-success-50 px-3 py-2.5 text-xs text-success-700 dark:bg-success-500/15 dark:text-success-500">
          <app-icon name="check-circle" [size]="16" class="mt-0.5 shrink-0" />
          <span>{{ t('interest.onTime') }}</span>
        </div>
      }

      <ul class="divide-y divide-themed rounded-xl border border-themed">
        @for (line of charge.lines; track $index) {
          <li [class]="'flex items-start justify-between gap-3 px-3.5 py-2.5 ' + (line.check ? 'bg-gray-50 dark:bg-gray-800/60' : '')">
            <span [class]="'min-w-0 text-xs ' + (line.check ? 'font-semibold text-heading' : 'text-body')">
              {{ lineLabel(line) }}
              @if (line.key === 'interest') {
                <span class="mt-0.5 block text-[11px] text-muted">
                  {{
                    t('interest.interestHint', {
                      monthly: numberFmt(num(line.params?.['monthly']), 2),
                      daily: numberFmt(num(line.params?.['daily']), 4)
                    })
                  }}
                </span>
              }
            </span>
            <span [class]="'shrink-0 font-mono text-sm ' + (line.check ? 'font-bold text-heading' : 'font-medium text-heading')">
              {{ money(line.amount) }}
            </span>
          </li>
        }
      </ul>

      <p class="text-xs text-muted">{{ t('interest.chargedNote') }}</p>
      @if (chargedOnPay != null && chargedOnPay > 0) {
        <p class="text-xs text-muted">{{ t('interest.chargedOnPay', { value: money(chargedOnPay) }) }}</p>
      }
    </div>
  `,
})
export class InterestBreakdownComponent {
  @Input({ required: true }) charge!: InterestResult;
  /** Juros que já foram gravados na baixa, quando a cota está paga. */
  @Input() chargedOnPay?: number;

  private lang = activeLang();
  private transloco = inject(TranslocoService);
  protected pl = usePlural();

  protected num(v: unknown) {
    return Number(v ?? 0);
  }

  protected numberFmt(v: number, digits = 4) {
    const lang = this.lang();
    const locale = lang === 'pt-BR' ? 'pt-BR' : lang === 'es' ? 'es-ES' : 'en-US';
    return new Intl.NumberFormat(locale, { minimumFractionDigits: 0, maximumFractionDigits: digits }).format(v);
  }

  protected lineLabel(line: CalcLine): string {
    if (line.key === 'principal') return this.transloco.translate('interest.principal');
    if (line.key === 'fine') {
      return this.transloco.translate('interest.fine', { percent: this.numberFmt(this.num(line.params?.['percent']), 2) });
    }
    if (line.key === 'interest') {
      const count = this.num(line.params?.['count']);
      return this.transloco.translate(pluralKey('interest.interest', count, this.lang()), { count });
    }
    return this.transloco.translate('interest.total');
  }

  protected money(v: number) {
    return formatCurrency(v, this.lang());
  }
}
