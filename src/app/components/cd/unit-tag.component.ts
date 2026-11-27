import { ChangeDetectionStrategy, Component, Input } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { RouterLink } from '@angular/router';
import { TranslocoModule } from '@jsverse/transloco';
import { IconComponent } from '@app/components/ui/icon-base.component';
import { UNIT_KIND_ICON, floorKey } from '@app/lib/condo';
import type { Unit } from '@app/core/data/types';

/** O código da unidade com o ícone do tipo — usado em tabela, lista e drawer. */
@Component({
  selector: 'cd-unit-tag',
  standalone: true,
  imports: [NgTemplateOutlet, RouterLink, TranslocoModule, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (!unit) {
      <span class="text-muted">—</span>
    } @else {
      <ng-container *transloco="let t">
        @if (link) {
          <a [routerLink]="['/app/unidades', unit.id]" class="inline-flex transition hover:opacity-80">
            <ng-container *ngTemplateOutlet="body" />
          </a>
        } @else {
          <ng-container *ngTemplateOutlet="body" />
        }

        <ng-template #body>
          <span class="inline-flex min-w-0 items-center gap-2">
            <span class="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-500 dark:bg-brand-500/15">
              <app-icon [name]="kindIcon()" [size]="14" />
            </span>
            <span class="min-w-0">
              <span class="block font-medium text-heading">{{ unit.code }}</span>
              @if (detailed) {
                <span class="block text-xs text-muted">
                  {{ t('unitKind.' + unit.kind) }} · {{ t('floor.' + floor().key, floor().params) }}
                </span>
              }
            </span>
          </span>
        </ng-template>
      </ng-container>
    }
  `,
})
export class UnitTagComponent {
  @Input() unit: Unit | undefined;
  /** Mostra o andar e o tipo ao lado do código. */
  @Input() detailed = false;
  /** Vira link para a ficha da unidade. */
  @Input() link = false;

  protected kindIcon() {
    return this.unit ? UNIT_KIND_ICON[this.unit.kind] : 'home';
  }
  protected floor() {
    return floorKey(this.unit?.floor ?? 0);
  }
}
