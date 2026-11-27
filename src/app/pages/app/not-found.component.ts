import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoModule } from '@jsverse/transloco';
import { IconComponent } from '@app/components/ui/icon-base.component';
import { AuthService } from '@app/core/services/auth.service';
import { usePageTitle } from '@app/core/page-title';

@Component({
  selector: 'app-not-found-page',
  standalone: true,
  imports: [RouterLink, TranslocoModule, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div
      class="flex min-h-screen flex-col items-center justify-center px-4 py-16 text-center"
      style="background-color: var(--tx-body-bg)"
      *transloco="let t"
    >
      <span class="flex h-16 w-16 items-center justify-center rounded-2xl bg-brand-50 text-brand-500 dark:bg-brand-500/15">
        <app-icon name="door" [size]="30" />
      </span>

      <p class="mt-6 font-mono text-title-lg font-bold text-brand-500">{{ t('notFound.code') }}</p>
      <h1 class="mt-2 text-title-sm font-bold text-heading">{{ t('notFound.title') }}</h1>
      <p class="mt-3 max-w-md text-sm text-muted">{{ t('notFound.desc') }}</p>

      <div class="mt-8 flex flex-col gap-3 sm:flex-row">
        <a
          routerLink="/"
          class="focus-ring inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-brand-500 px-6 text-sm font-semibold text-white transition hover:bg-brand-600"
        >
          <app-icon name="home" [size]="16" />
          {{ t('notFound.home') }}
        </a>
        @if (auth.isAuthenticated()) {
          <a
            routerLink="/app"
            class="focus-ring inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-themed px-6 text-sm font-semibold text-body transition hover:bg-gray-50 dark:hover:bg-gray-800"
          >
            <app-icon name="dashboard" [size]="16" />
            {{ t('notFound.app') }}
          </a>
        }
      </div>
    </div>
  `,
})
export class NotFoundPageComponent {
  protected auth = inject(AuthService);

  constructor() {
    usePageTitle('notFound.title');
  }
}
