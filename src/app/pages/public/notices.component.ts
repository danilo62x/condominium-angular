import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { TranslocoModule } from '@jsverse/transloco';
import { IconComponent } from '@app/components/ui/icon-base.component';
import { EmptyStateComponent } from '@app/components/ui/empty-state.component';
import { NoticeCardComponent } from '@app/components/cd/notice-card.component';
import { CondoService } from '@app/core/services/condo.service';
import { noticesByCategory } from '@app/core/data/query';
import { NOTICE_CATEGORIES, NOTICE_CATEGORY_ICON } from '@app/lib/condo';
import { usePageTitle } from '@app/core/page-title';
import { usePlural } from '@app/lib/i18n';

const TABS = [{ id: 'todas', icon: 'inbox' }, ...NOTICE_CATEGORIES.map((c) => ({ id: c, icon: NOTICE_CATEGORY_ICON[c] }))];

@Component({
  selector: 'app-notices-page',
  standalone: true,
  imports: [TranslocoModule, IconComponent, EmptyStateComponent, NoticeCardComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16" *transloco="let t">
      <header class="max-w-2xl">
        <h1 class="text-title-sm font-bold text-heading sm:text-title-md">{{ t('notices.title') }}</h1>
        <p class="mt-3 text-sm text-muted sm:text-base">{{ t('notices.subtitle') }}</p>
      </header>

      <p class="mt-8 text-xs font-semibold tracking-wider text-muted uppercase">{{ t('notices.filterCategory') }}</p>

      <div class="mt-2 -mx-1 overflow-x-auto pb-1">
        <div class="flex min-w-max gap-2 px-1">
          @for (tab of tabs; track tab.id) {
            <button
              type="button"
              (click)="category.set(tab.id)"
              [class]="
                'focus-ring inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-medium transition ' +
                (category() === tab.id
                  ? 'border-brand-500 bg-brand-500 text-white'
                  : 'border-themed text-body hover:bg-gray-50 dark:hover:bg-gray-800')
              "
            >
              <app-icon [name]="tab.icon" [size]="15" />
              {{ tab.id === 'todas' ? t('common.allF') : t('noticeCategory.' + tab.id) }}
            </button>
          }
        </div>
      </div>

      <p class="mt-4 text-xs text-muted">{{ t(pl('notices.count', list().length), { count: list().length }) }}</p>

      @if (list().length === 0) {
        <div class="surface-card mt-6 rounded-2xl border">
          <app-empty-state icon="megaphone" [title]="t('notices.empty')" [description]="t('notices.emptyDesc')" [hasAction]="true">
            <button
              type="button"
              (click)="category.set('todas')"
              class="focus-ring rounded-lg bg-brand-500 px-4 py-2 text-sm font-medium text-white transition hover:bg-brand-600"
            >
              {{ t('common.clearFilters') }}
            </button>
          </app-empty-state>
        </div>
      } @else {
        <div class="mt-6 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          @for (notice of list(); track notice.id) {
            <cd-notice-card [notice]="notice" />
          }
        </div>
      }
    </div>
  `,
})
export class NoticesPageComponent {
  protected condo = inject(CondoService);
  protected readonly tabs = TABS;
  protected category = signal('todas');
  protected pl = usePlural();

  constructor() {
    usePageTitle('notices.title');
  }

  protected list() {
    return noticesByCategory(this.condo.notices(), this.category());
  }
}
