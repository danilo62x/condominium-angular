import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { TranslocoModule } from '@jsverse/transloco';
import { IconComponent } from '@app/components/ui/icon-base.component';
import { ModalComponent } from '@app/components/ui/modal.component';
import { CondoService } from '@app/core/services/condo.service';
import { formatDate } from '@app/lib/format';
import { DOC_CATEGORY_ICON } from '@app/lib/condo';
import { activeLang } from '@app/lib/lang';
import { usePageTitle } from '@app/core/page-title';
import { usePlural } from '@app/lib/i18n';
import type { CondoDoc } from '@app/core/data/types';

const ORDER: CondoDoc['category'][] = ['convencao', 'regimento', 'ata', 'balancete'];

@Component({
  selector: 'app-documents-page',
  standalone: true,
  imports: [TranslocoModule, IconComponent, ModalComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16" *transloco="let t">
      <header class="max-w-2xl">
        <h1 class="text-title-sm font-bold text-heading sm:text-title-md">{{ t('documents.title') }}</h1>
        <p class="mt-3 text-sm text-muted sm:text-base">{{ t('documents.subtitle') }}</p>
      </header>

      <div class="mt-10 space-y-8">
        @for (group of grouped(); track group.category) {
          <section>
            <h2 class="flex items-center gap-2 text-sm font-semibold tracking-wider text-muted uppercase">
              <app-icon [name]="categoryIcon(group.category)" [size]="16" />
              {{ t('documents.categories.' + group.category) }}
            </h2>

            <ul class="surface-card mt-3 divide-y divide-themed rounded-2xl border shadow-theme-sm">
              @for (doc of group.rows; track doc.id) {
                <li class="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
                  <div class="flex min-w-0 items-start gap-3">
                    <span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-500 dark:bg-brand-500/15">
                      <app-icon name="file-text" [size]="18" />
                    </span>
                    <div class="min-w-0">
                      <p class="font-medium text-heading">{{ t('documents.items.' + doc.slug) }}</p>
                      <p class="mt-0.5 text-xs text-muted">
                        {{ date(doc.at) }} · {{ t(pl('documents.pages', doc.pages), { count: doc.pages }) }} ·
                        {{ t('documents.size', { size: doc.sizeKb }) }}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    (click)="reading.set(doc)"
                    class="focus-ring inline-flex h-10 shrink-0 items-center gap-2 self-start rounded-lg border border-themed px-4 text-sm font-medium text-body transition hover:bg-gray-50 sm:self-auto dark:hover:bg-gray-800"
                  >
                    <app-icon name="eye" [size]="16" />
                    {{ t('documents.read') }}
                  </button>
                </li>
              }
            </ul>
          </section>
        }
      </div>

      <app-modal
        [open]="reading() !== null"
        [title]="reading() ? t('documents.items.' + reading()!.slug) : ''"
        [subtitle]="
          reading() ? date(reading()!.at) + ' · ' + t(pl('documents.pages', reading()!.pages), { count: reading()!.pages }) : ''
        "
        size="lg"
        [hasFooter]="true"
        (closed)="reading.set(null)"
      >
        <p class="text-sm leading-relaxed text-body">{{ t('documents.excerpt') }}</p>
        <p class="mt-4 text-xs text-muted">{{ t('documents.readerNote') }}</p>

        <ng-container modalFooter>
          <button
            type="button"
            (click)="reading.set(null)"
            class="focus-ring rounded-lg bg-brand-500 px-4 py-2 text-sm font-medium text-white transition hover:bg-brand-600"
          >
            {{ t('common.close') }}
          </button>
        </ng-container>
      </app-modal>
    </div>
  `,
})
export class DocumentsPageComponent {
  protected condo = inject(CondoService);
  private lang = activeLang();
  protected reading = signal<CondoDoc | null>(null);
  protected pl = usePlural();

  constructor() {
    usePageTitle('documents.title');
  }

  protected grouped() {
    const documents = this.condo.documents();
    return ORDER.map((category) => ({
      category,
      rows: documents.filter((d) => d.category === category).sort((a, b) => b.at.localeCompare(a.at)),
    })).filter((g) => g.rows.length > 0);
  }

  protected categoryIcon(category: string) {
    return DOC_CATEGORY_ICON[category] ?? 'file-text';
  }

  protected date(iso: string) {
    return formatDate(iso, this.lang());
  }
}
