import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoModule } from '@jsverse/transloco';
import { PageHeaderComponent } from '@app/components/app/page-header.component';
import { FilterBarComponent } from '@app/components/ui/filter-bar.component';
import { FilterSelectComponent } from '@app/components/ui/filter-select.component';
import { EmptyStateComponent } from '@app/components/ui/empty-state.component';
import { IconComponent } from '@app/components/ui/icon-base.component';
import { BadgeComponent } from '@app/components/ui/badge.component';
import { FractionBarComponent } from '@app/components/cd/fraction-bar.component';
import { CondoService } from '@app/core/services/condo.service';
import { FiltersService } from '@app/core/services/filters.service';
import {
  blocksOf,
  delinquency,
  fractionSumPercent,
  fractionsClosed,
  ownerOf,
  residentsOf,
  sortUnits,
} from '@app/core/data/query';
import { NOW } from '@app/lib/clock';
import { fractionPercent, floorKey, UNIT_KIND_ICON } from '@app/lib/condo';
import { usePageTitle } from '@app/core/page-title';
import { usePlural } from '@app/lib/i18n';
import type { Unit } from '@app/core/data/types';

type BadgeColor = 'brand' | 'success' | 'warning' | 'error' | 'gray';

@Component({
  selector: 'app-units-page',
  standalone: true,
  imports: [
    RouterLink,
    TranslocoModule,
    PageHeaderComponent,
    FilterBarComponent,
    FilterSelectComponent,
    EmptyStateComponent,
    IconComponent,
    BadgeComponent,
    FractionBarComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div *transloco="let t">
      <app-page-header [title]="t('units.title')" [subtitle]="t('units.subtitle')" [hasAction]="false" />

      <app-filter-bar [search]="term()" (searchChange)="term.set($event)" [searchPlaceholder]="t('units.searchPlaceholder')">
        <app-filter-select [value]="filters.block()" (valueChange)="filters.setBlock($event)" [label]="t('units.filterBlock')">
          <option value="todos">{{ t('units.allBlocks') }}</option>
          @for (b of blocks(); track b) {
            <option [value]="b">{{ t('common.block') }} {{ b }}</option>
          }
        </app-filter-select>
      </app-filter-bar>

      <div class="grid gap-5 lg:grid-cols-4">
        <div class="lg:col-span-3">
          @if (rows().length === 0) {
            <div class="surface-card rounded-2xl border">
              <app-empty-state icon="building" [title]="t('units.empty')" [description]="t('units.emptyDesc')" [hasAction]="true">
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
            <div class="surface-card overflow-hidden rounded-2xl border shadow-theme-sm">
              <div class="overflow-x-auto">
                <table class="w-full min-w-[860px] text-left text-sm">
                  <thead>
                    <tr class="border-b border-themed">
                      <th class="px-5 py-3 font-medium text-muted">{{ t('units.colCode') }}</th>
                      <th class="px-5 py-3 font-medium text-muted">{{ t('units.colFloor') }}</th>
                      <th class="px-5 py-3 font-medium text-muted">{{ t('units.colKind') }}</th>
                      <th class="px-5 py-3 text-right font-medium text-muted">{{ t('units.colArea') }}</th>
                      <th class="px-5 py-3 text-right font-medium text-muted">{{ t('units.colFraction') }}</th>
                      <th class="px-5 py-3 font-medium text-muted">{{ t('units.colOwner') }}</th>
                      <th class="px-5 py-3 font-medium text-muted">{{ t('units.colResident') }}</th>
                      <th class="px-5 py-3 font-medium text-muted">{{ t('units.colFinance') }}</th>
                      <th class="px-5 py-3"></th>
                    </tr>
                  </thead>
                  <tbody>
                    @for (unit of rows(); track unit.id) {
                      <tr class="border-b border-themed last:border-0 hover:bg-gray-50 dark:hover:bg-white/5">
                        <td class="px-5 py-3">
                          <a
                            [routerLink]="['/app/unidades', unit.id]"
                            class="inline-flex items-center gap-2 font-medium text-heading hover:text-brand-600"
                          >
                            <span class="flex h-7 w-7 items-center justify-center rounded-lg bg-brand-50 text-brand-500 dark:bg-brand-500/15">
                              <app-icon [name]="kindIcon(unit)" [size]="14" />
                            </span>
                            {{ unit.code }}
                          </a>
                        </td>
                        <td class="px-5 py-3 text-muted">{{ t('floor.' + floor(unit).key, floor(unit).params) }}</td>
                        <td class="px-5 py-3 text-muted">{{ t('unitKind.' + unit.kind) }}</td>
                        <td class="px-5 py-3 text-right font-mono text-muted">{{ unit.areaM2 }} {{ t('common.sqm') }}</td>
                        <td class="px-5 py-3 text-right font-mono text-heading">{{ fractionPercent(unit.fraction) }}%</td>
                        <td class="max-w-[180px] truncate px-5 py-3 text-body">{{ ownerName(unit) }}</td>
                        <td class="max-w-[180px] px-5 py-3 text-body">
                          <span class="block truncate">{{ residentName(unit) }}</span>
                          <span class="block text-xs text-muted">{{ rented(unit) ? t('units.rented') : t('units.ownerLives') }}</span>
                        </td>
                        <td class="px-5 py-3">
                          <app-badge [color]="standing(unit).color" [dot]="true">{{ t('units.' + standing(unit).key) }}</app-badge>
                        </td>
                        <td class="px-5 py-3 text-right">
                          <a
                            [routerLink]="['/app/unidades', unit.id]"
                            class="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-themed text-muted transition hover:text-heading"
                            [attr.aria-label]="t('common.details')"
                          >
                            <app-icon name="chevron-right" [size]="15" />
                          </a>
                        </td>
                      </tr>
                    }
                  </tbody>
                </table>
              </div>

              <div class="flex flex-wrap items-center justify-between gap-3 border-t border-themed px-5 py-3 text-sm">
                <span class="text-muted">{{ t(pl('units.sumShown', rows().length), { count: rows().length }) }}</span>
                <span class="flex flex-wrap items-center gap-x-5 gap-y-1">
                  <span class="text-muted">
                    {{ t('units.totalArea') }}:
                    <span class="font-mono font-medium text-heading">{{ totalArea() }} {{ t('common.sqm') }}</span>
                  </span>
                  <span class="text-muted">
                    {{ t('units.colFraction') }}:
                    <span class="font-mono font-medium text-heading">{{ filteredPercent().toFixed(4) }}%</span>
                  </span>
                </span>
              </div>
            </div>
          }
        </div>

        <aside class="space-y-5">
          <cd-fraction-bar
            [percent]="totalPercent()"
            [closed]="totalClosed()"
            [units]="condo.units().length"
            [note]="
              rows().length !== condo.units().length
                ? t(pl('units.sumFiltered', condo.units().length), { count: condo.units().length })
                : undefined
            "
          />
        </aside>
      </div>
    </div>
  `,
})
export class UnitsPageComponent {
  protected condo = inject(CondoService);
  protected filters = inject(FiltersService);
  protected term = signal('');
  protected pl = usePlural();
  protected fractionPercent = fractionPercent;

  constructor() {
    usePageTitle('units.title');
  }

  protected readonly blocks = computed(() => blocksOf(this.condo.units()));

  protected readonly rows = computed(() => {
    const q = this.term().trim().toLowerCase();
    const block = this.filters.block();
    const people = this.condo.people();
    return sortUnits(this.condo.units()).filter((u) => {
      if (block !== 'todos' && u.block !== block) return false;
      if (!q) return true;
      const owner = ownerOf(u, people)?.name.toLowerCase() ?? '';
      const residents = residentsOf(u, people).map((p) => p.name.toLowerCase()).join(' ');
      return u.code.toLowerCase().includes(q) || owner.includes(q) || residents.includes(q);
    });
  });

  protected readonly filteredPercent = computed(() => fractionSumPercent(this.rows()));
  protected readonly totalPercent = computed(() => fractionSumPercent(this.condo.units()));
  protected readonly totalClosed = computed(() => fractionsClosed(this.condo.units()));
  protected readonly totalArea = computed(() => this.rows().reduce((sum, u) => sum + u.areaM2, 0));

  protected ownerName(unit: Unit) {
    return ownerOf(unit, this.condo.people())?.name ?? '—';
  }
  protected residentName(unit: Unit) {
    return residentsOf(unit, this.condo.people())[0]?.name ?? '—';
  }
  protected rented(unit: Unit) {
    return !unit.residentIds.includes(unit.ownerId);
  }
  protected kindIcon(unit: Unit) {
    return UNIT_KIND_ICON[unit.kind];
  }
  protected floor(unit: Unit) {
    return floorKey(unit.floor);
  }

  /** Situação financeira derivada: vencido manda, depois acordo. */
  protected standing(unit: Unit): { key: string; color: BadgeColor } {
    const d = delinquency(this.condo.dues(), { unitId: unit.id }, NOW);
    if (d.overdue > 0) return { key: 'financeOverdue', color: 'error' };
    if (d.agreement > 0) return { key: 'financeAgreement', color: 'brand' };
    return { key: 'financeOk', color: 'success' };
  }

  protected clearFilters() {
    this.term.set('');
    this.filters.setBlock('todos');
  }
}
