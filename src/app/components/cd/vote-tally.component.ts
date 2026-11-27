import { ChangeDetectionStrategy, Component, Input } from '@angular/core';
import { TranslocoModule } from '@jsverse/transloco';
import { IconComponent } from '@app/components/ui/icon-base.component';
import { EmptyStateComponent } from '@app/components/ui/empty-state.component';
import { usePlural } from '@app/lib/i18n';
import type { ItemTally } from '@app/core/data/query';

const BAR: string[] = ['bg-success-500', 'bg-error-500', 'bg-gray-400', 'bg-brand-500'];

/**
 * Apuração ponderada: a barra é a fração ideal somada, não a contagem de
 * cabeças. O número de votos aparece ao lado justamente para deixar claro
 * que uma coisa não é a outra.
 */
@Component({
  selector: 'cd-vote-tally',
  standalone: true,
  imports: [TranslocoModule, IconComponent, EmptyStateComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-3" *transloco="let t">
      <div class="flex flex-wrap items-baseline justify-between gap-2">
        <h4 class="text-sm font-semibold text-heading">{{ t('assemblies.tallyTitle') }}</h4>
        <p class="text-xs text-muted">{{ t('assemblies.tallySubtitle') }}</p>
      </div>

      @if (tally.votedUnits === 0) {
        <div class="rounded-xl border border-themed">
          <app-empty-state icon="vote" [title]="t('assemblies.tallyEmpty')" />
        </div>
      } @else {
        <ul class="space-y-3">
          @for (option of tally.options; track option.option; let i = $index) {
            <li>
              <div class="flex flex-wrap items-baseline justify-between gap-2">
                <span class="text-sm font-medium text-heading">{{ t('assemblies.options.' + option.option) }}</span>
                <span class="text-xs text-muted">
                  {{ t('assemblies.tallyWeight', { percent: option.weight.toFixed(2) }) }} ·
                  {{ t(pl('assemblies.tallyVotes', option.count), { count: option.count }) }}
                </span>
              </div>
              <div class="mt-1.5 h-2.5 w-full overflow-hidden rounded-full bg-gray-100 dark:bg-gray-800">
                <div
                  [class]="'h-full rounded-full transition-[width] ' + bar(i)"
                  [style.width.%]="Math.min(100, option.share)"
                ></div>
              </div>
            </li>
          }
        </ul>
      }

      @if (tally.votedUnits > 0 && tally.leader) {
        <p class="flex items-center gap-1.5 text-xs font-medium text-heading">
          <app-icon name="award" [size]="14" class="text-brand-500" />
          {{ t('assemblies.tallyLeader', { option: t('assemblies.options.' + tally.leader.option) }) }}
        </p>
      }

      @if (tally.discarded > 0) {
        <p class="flex items-start gap-2 rounded-lg bg-warning-50 px-3 py-2 text-xs text-warning-700 dark:bg-warning-500/15 dark:text-warning-500">
          <app-icon name="alert-triangle" [size]="14" class="mt-0.5 shrink-0" />
          {{ t(pl('assemblies.discarded', tally.discarded), { count: tally.discarded }) }}
        </p>
      }
    </div>
  `,
})
export class VoteTallyComponent {
  @Input({ required: true }) tally!: ItemTally;
  protected readonly Math = Math;
  protected pl = usePlural();

  protected bar(i: number) {
    return BAR[i % BAR.length];
  }
}
