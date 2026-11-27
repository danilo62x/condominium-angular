import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { TranslocoModule, TranslocoService } from '@jsverse/transloco';
import { IconComponent } from '@app/components/ui/icon-base.component';
import { AuthShellComponent } from '@app/components/layout/auth-shell.component';
import { AuthService } from '@app/core/services/auth.service';
import { UiService } from '@app/core/services/ui.service';
import { usePageTitle } from '@app/core/page-title';

const INPUT =
  'focus-ring h-11 w-full rounded-lg border border-themed bg-transparent px-3 text-sm text-body outline-none focus:border-brand-300';

@Component({
  selector: 'app-register-page',
  standalone: true,
  imports: [FormsModule, RouterLink, TranslocoModule, IconComponent, AuthShellComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ng-container *transloco="let t">
      <app-auth-shell [title]="t('auth.registerTitle')" [subtitle]="t('auth.registerSubtitle')">
        <form (ngSubmit)="handleSubmit()" class="space-y-5">
          <div>
            <label class="mb-2 block text-sm font-medium text-heading">{{ t('auth.name') }}</label>
            <input required name="name" [ngModel]="name()" (ngModelChange)="name.set($event)" [class]="input" />
          </div>
          <div>
            <label class="mb-2 block text-sm font-medium text-heading">{{ t('auth.email') }}</label>
            <input
              required
              type="email"
              name="email"
              [ngModel]="email()"
              (ngModelChange)="email.set($event)"
              [class]="input"
            />
          </div>
          <div>
            <label class="mb-2 block text-sm font-medium text-heading">{{ t('auth.organization') }}</label>
            <input
              required
              name="organization"
              [ngModel]="organization()"
              (ngModelChange)="organization.set($event)"
              [class]="input"
            />
          </div>
          <div>
            <label class="mb-2 block text-sm font-medium text-heading">{{ t('auth.password') }}</label>
            <input
              required
              type="password"
              name="password"
              minlength="6"
              [ngModel]="password()"
              (ngModelChange)="password.set($event)"
              [class]="input"
            />
          </div>
          <label class="flex items-center gap-2 text-sm text-body">
            <input
              type="checkbox"
              required
              name="accept"
              [ngModel]="accept()"
              (ngModelChange)="accept.set($event)"
              class="h-4 w-4 rounded border-themed accent-brand-500"
            />
            {{ t('auth.terms') }}
          </label>

          <button
            type="submit"
            [disabled]="loading()"
            class="focus-ring flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-brand-500 text-sm font-semibold text-white transition hover:bg-brand-600 disabled:opacity-60"
          >
            <app-icon name="user-check" [size]="16" />
            {{ loading() ? t('auth.loggingIn') : t('auth.registerCta') }}
          </button>
        </form>

        <ng-container authFooter>
          {{ t('auth.hasAccount') }}
          <a routerLink="/login" class="font-medium text-brand-500 hover:text-brand-600">{{ t('auth.loginLink') }}</a>
        </ng-container>
      </app-auth-shell>
    </ng-container>
  `,
})
export class RegisterPageComponent {
  private auth = inject(AuthService);
  private ui = inject(UiService);
  private transloco = inject(TranslocoService);
  private router = inject(Router);

  protected readonly input = INPUT;

  protected name = signal('');
  protected email = signal('');
  protected organization = signal('');
  protected password = signal('');
  protected accept = signal(false);
  protected loading = signal(false);

  constructor() {
    usePageTitle('auth.registerTitle');
  }

  protected async handleSubmit() {
    if (!this.accept()) return;
    this.loading.set(true);
    const ok = await this.auth.register(this.name(), this.email(), this.password());
    this.loading.set(false);
    if (ok) {
      this.ui.notifySuccess(this.transloco.translate('auth.registerSuccess'));
      this.router.navigate(['/app']);
    } else {
      this.ui.notifyError(this.transloco.translate('auth.loginError'));
    }
  }
}
