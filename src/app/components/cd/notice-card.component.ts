import { ChangeDetectionStrategy, Component, Input } from '@angular/core';
import { TranslocoModule } from '@jsverse/transloco';
import { BadgeComponent } from '@app/components/ui/badge.component';
import { IconComponent } from '@app/components/ui/icon-base.component';
import { formatDate } from '@app/lib/format';
import { NOTICE_CATEGORY_COLOR, NOTICE_CATEGORY_ICON } from '@app/lib/condo';
import { activeLang } from '@app/lib/lang';
import type { Notice } from '@app/core/data/types';

/** Comunicado da administração, com categoria, data e anexo. */
@Component({
  selector: 'cd-notice-card',
  standalone: true,
  imports: [TranslocoModule, BadgeComponent, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <article class="surface-card flex h-full flex-col rounded-2xl border p-5 shadow-theme-sm" *transloco="let t">
      <div class="flex flex-wrap items-center gap-2">
        <app-badge [color]="color()" [icon]="icon()">{{ t('noticeCategory.' + notice.category) }}</app-badge>
        <span class="text-xs text-muted">{{ date() }}</span>
      </div>

      <h3 class="mt-3 text-base font-semibold text-heading">{{ notice.title }}</h3>
      <p [class]="'mt-2 text-sm text-muted ' + (compact ? 'line-clamp-3' : '')">{{ notice.body }}</p>

      @if (notice.attachment) {
        <a
          href="#"
          (click)="$event.preventDefault()"
          [title]="t('notices.attachment') + ': ' + notice.attachment"
          class="mt-4 inline-flex items-center gap-2 self-start rounded-lg border border-themed px-3 py-1.5 text-xs font-medium text-body transition hover:bg-gray-50 dark:hover:bg-gray-800"
        >
          <app-icon name="file-text" [size]="14" />
          <span class="max-w-[220px] truncate">{{ notice.attachment }}</span>
        </a>
      }
    </article>
  `,
})
export class NoticeCardComponent {
  @Input({ required: true }) notice!: Notice;
  @Input() compact = false;

  private lang = activeLang();

  protected color() {
    return NOTICE_CATEGORY_COLOR[this.notice.category];
  }
  protected icon() {
    return NOTICE_CATEGORY_ICON[this.notice.category];
  }
  protected date() {
    return formatDate(this.notice.at, this.lang());
  }
}
