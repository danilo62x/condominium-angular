import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { TranslocoModule, TranslocoService } from '@jsverse/transloco';
import { IconComponent } from '@app/components/ui/icon-base.component';
import { AuthShellComponent } from '@app/components/layout/auth-shell.component';
import { AuthService, DEMO_CREDENTIALS } from '@app/core/services/auth.service';
import { UiService } from '@app/core/services/ui.service';
import { usePageTitle } from '@app/core/page-title';

@Component({
  selector: 'app-login-page',
  standalone: true,
  imports: [FormsModule, RouterLink, TranslocoModule, IconComponent, AuthShellComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ng-container *transloco="let t">
      <app-auth-shell [title]="t('auth.loginTitle')" [subtitle]="t('auth.loginSubtitle')">
        <div class="mb-6 rounded-xl border border-brand-100 bg-brand-25 p-4 dark:border-brand-500/25 dark:bg-brand-500/10">
          <p class="text-xs font-semibold text-heading">{{ t('auth.demoTitle') }}</p>
          <p class="mt-1 font-mono text-xs text-body">{{ demo.email }}</p>
          <p class="font-mono text-xs text-body">{{ demo.password }}</p>
          <p class="mt-1.5 text-xs text-muted">{{ t('auth.demoHint') }}</p>
        </div>

        <form (ngSubmit)="handleSubmit()" class="space-y-5">
          <div>
            <label class="mb-2 block text-sm font-medium text-heading" for="email">{{ t('auth.email') }}</label>
            <div class="relative">
              <span class="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-gray-400">
                <app-icon name="mail" [size]="18" />
              </span>
              <input
                id="email"
                type="email"
                name="email"
                required
                [ngModel]="email()"
                (ngModelChange)="email.set($event)"
                class="focus-ring h-11 w-full rounded-lg border border-themed bg-transparent pr-3 pl-10 text-sm text-body outline-none focus:border-brand-300"
              />
            </div>
          </div>

          <div>
            <label class="mb-2 block text-sm font-medium text-heading" for="password">{{ t('auth.password') }}</label>
            <div class="relative">
              <span class="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-gray-400">
                <app-icon name="lock" [size]="18" />
              </span>
              <input
                id="password"
                name="password"
                [type]="showPassword() ? 'text' : 'password'"
                required
                minlength="4"
                [ngModel]="password()"
                (ngModelChange)="password.set($event)"
                class="focus-ring h-11 w-full rounded-lg border border-themed bg-transparent pr-10 pl-10 text-sm text-body outline-none focus:border-brand-300"
              />
              <button
                type="button"
                (click)="showPassword.set(!showPassword())"
                class="absolute top-1/2 right-3 -translate-y-1/2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
                [attr.aria-label]="t('auth.password')"
              >
                <app-icon [name]="showPassword() ? 'eye-off' : 'eye'" [size]="18" />
              </button>
            </div>
          </div>

          <div class="flex items-center justify-between gap-3">
            <label class="flex items-center gap-2 text-sm text-body">
              <input
                type="checkbox"
                name="remember"
                [ngModel]="remember()"
                (ngModelChange)="remember.set($event)"
                class="h-4 w-4 rounded border-themed accent-brand-500"
              />
              {{ t('auth.remember') }}
            </label>
            <a href="#" (click)="$event.preventDefault()" class="text-sm text-brand-500 hover:text-brand-600">
              {{ t('auth.forgot') }}
            </a>
          </div>

          <button
            type="submit"
            [disabled]="loading()"
            class="focus-ring flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-brand-500 text-sm font-semibold text-white transition hover:bg-brand-600 disabled:opacity-60"
          >
            <app-icon name="log-in" [size]="16" />
            {{ loading() ? t('auth.loggingIn') : t('auth.loginCta') }}
          </button>
        </form>

        <ng-container authFooter>
          {{ t('auth.noAccount') }}
          <a routerLink="/registro" class="font-medium text-brand-500 hover:text-brand-600">{{ t('auth.registerCta') }}</a>
        </ng-container>
      </app-auth-shell>
    </ng-container>
  `,
})
export class LoginPageComponent {
  private auth = inject(AuthService);
  private ui = inject(UiService);
  private transloco = inject(TranslocoService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);

  protected readonly demo = DEMO_CREDENTIALS;

  protected email = signal(DEMO_CREDENTIALS.email);
  protected password = signal(DEMO_CREDENTIALS.password);
  protected showPassword = signal(false);
  protected remember = signal(true);
  protected loading = signal(false);

  constructor() {
    usePageTitle('auth.loginTitle');
  }

  protected async handleSubmit() {
    this.loading.set(true);
    const ok = await this.auth.login(this.email(), this.password());
    this.loading.set(false);
    if (!ok) {
      this.ui.notifyError(this.transloco.translate('auth.loginError'));
      return;
    }
    this.ui.notifySuccess(this.transloco.translate('auth.loginSuccess'));
    const redirect = this.route.snapshot.queryParamMap.get('redirect');
    this.router.navigateByUrl(redirect || '/app');
  }
}
