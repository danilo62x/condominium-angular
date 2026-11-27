import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { TranslocoModule, TranslocoService } from '@jsverse/transloco';
import { IconComponent } from '@app/components/ui/icon-base.component';
import { FormFieldComponent } from '@app/components/ui/form-field.component';
import { CondoService } from '@app/core/services/condo.service';
import { UiService } from '@app/core/services/ui.service';
import { usePageTitle } from '@app/core/page-title';
import { activeLang } from '@app/lib/lang';
import { pluralKey } from '@app/lib/i18n';

const CHANNELS = ['office', 'concierge', 'emergency'] as const;
const CHANNEL_ICON: Record<string, string> = {
  office: 'briefcase',
  concierge: 'door',
  emergency: 'alert-triangle',
};
const SUBJECTS = ['financial', 'booking', 'maintenance', 'security', 'other'] as const;

type FieldName = 'name' | 'email' | 'phone' | 'unit' | 'subject' | 'message';

@Component({
  selector: 'app-contact-page',
  standalone: true,
  imports: [ReactiveFormsModule, TranslocoModule, IconComponent, FormFieldComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16" *transloco="let t">
      <header class="max-w-2xl">
        <h1 class="text-title-sm font-bold text-heading sm:text-title-md">{{ t('contact.title') }}</h1>
        <p class="mt-3 text-sm text-muted sm:text-base">{{ t('contact.subtitle') }}</p>
      </header>

      <div class="mt-10 grid gap-8 lg:grid-cols-3">
        <div class="lg:col-span-2">
          <div class="surface-card rounded-2xl border p-6 shadow-theme-sm md:p-8">
            <h2 class="text-lg font-semibold text-heading">{{ t('contact.formTitle') }}</h2>

            <form [formGroup]="form" (ngSubmit)="submit()" class="mt-6 space-y-5">
              <div class="grid gap-5 sm:grid-cols-2">
                <app-form-field
                  name="name"
                  [control]="form.controls.name"
                  [label]="t('contact.name')"
                  [errorText]="errorText('name')"
                />
                <app-form-field
                  name="email"
                  [control]="form.controls.email"
                  [label]="t('contact.email')"
                  type="email"
                  [errorText]="errorText('email')"
                />
                <app-form-field
                  name="phone"
                  [control]="form.controls.phone"
                  [label]="t('contact.phone')"
                  [errorText]="errorText('phone')"
                />
                <app-form-field
                  name="unit"
                  [control]="form.controls.unit"
                  [label]="t('contact.unit')"
                  [placeholder]="t('contact.unitPlaceholder')"
                  [errorText]="errorText('unit')"
                />
              </div>

              <app-form-field
                name="subject"
                control-type="select"
                [control]="form.controls.subject"
                [label]="t('contact.subject')"
                [errorText]="errorText('subject')"
              >
                @for (s of subjects; track s) {
                  <option [value]="s">{{ t('contact.subjects.' + s) }}</option>
                }
              </app-form-field>

              <app-form-field
                name="message"
                control-type="textarea"
                [control]="form.controls.message"
                [label]="t('contact.message')"
                [rows]="5"
                [errorText]="errorText('message')"
              />

              <div class="space-y-1.5">
                <label class="flex cursor-pointer items-start gap-2.5 text-sm text-body">
                  <input
                    type="checkbox"
                    formControlName="accept"
                    class="mt-0.5 h-4 w-4 shrink-0 rounded border-themed accent-brand-500"
                  />
                  <span class="min-w-0">{{ t('auth.terms') }}</span>
                </label>
                @if (acceptError()) {
                  <p class="text-xs text-error-500">{{ t('validation.accept') }}</p>
                }
              </div>

              <button
                type="submit"
                [disabled]="submitting()"
                class="focus-ring inline-flex h-11 items-center gap-2 rounded-xl bg-brand-500 px-6 text-sm font-semibold text-white transition hover:bg-brand-600 disabled:opacity-60"
              >
                <app-icon name="send" [size]="16" />
                {{ submitting() ? t('contact.sending') : t('contact.send') }}
              </button>
            </form>
          </div>
        </div>

        <aside class="space-y-6">
          <div class="surface-card rounded-2xl border p-6 shadow-theme-sm">
            <h2 class="text-sm font-semibold tracking-wider text-muted uppercase">{{ t('contact.channelsTitle') }}</h2>
            <ul class="mt-4 space-y-5">
              @for (channel of channels; track channel) {
                <li class="flex gap-3">
                  <span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-500 dark:bg-brand-500/15">
                    <app-icon [name]="channelIcon(channel)" [size]="18" />
                  </span>
                  <div>
                    <p class="text-sm font-medium text-heading">{{ t('contact.channels.' + channel + '.name') }}</p>
                    <p class="mt-0.5 text-xs text-muted">{{ t('contact.channels.' + channel + '.desc') }}</p>
                  </div>
                </li>
              }
            </ul>
          </div>

          <div class="surface-card rounded-2xl border p-6 shadow-theme-sm">
            <h2 class="text-sm font-semibold tracking-wider text-muted uppercase">{{ t('contact.addressTitle') }}</h2>
            <p class="mt-3 text-sm font-medium text-heading">{{ condo.settings().name }}</p>
            <p class="mt-1 text-sm text-muted">{{ condo.settings().address }}</p>
            <p class="text-sm text-muted">{{ condo.settings().city }}</p>
            <p class="mt-3 text-xs text-muted">{{ condo.settings().cnpj }}</p>
          </div>
        </aside>
      </div>
    </div>
  `,
})
export class ContactPageComponent {
  private fb = inject(FormBuilder);
  protected condo = inject(CondoService);
  private ui = inject(UiService);
  private transloco = inject(TranslocoService);
  private lang = activeLang();

  protected readonly channels = CHANNELS;
  protected readonly subjects = SUBJECTS;
  protected readonly submitting = signal(false);

  readonly form = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.minLength(3)]],
    email: ['', [Validators.required, Validators.email]],
    phone: ['', [Validators.required, Validators.minLength(8)]],
    unit: ['', Validators.required],
    subject: ['financial', Validators.required],
    message: ['', [Validators.required, Validators.minLength(15)]],
    accept: [false, Validators.requiredTrue],
  });

  constructor() {
    usePageTitle('contact.title');
  }

  protected channelIcon(channel: string) {
    return CHANNEL_ICON[channel];
  }

  protected acceptError() {
    const c = this.form.controls.accept;
    return c.invalid && (c.touched || c.dirty);
  }

  protected errorText(field: FieldName): string {
    this.lang();
    const control = this.form.controls[field];
    const errors = control.errors;
    if (!errors || !(control.touched || control.dirty)) return '';
    if (errors['required']) return this.transloco.translate('validation.required');
    if (errors['email']) return this.transloco.translate('validation.email');
    if (errors['minlength']) {
      const min = errors['minlength'].requiredLength as number;
      return this.transloco.translate(pluralKey('validation.min', min, this.lang()), { count: min });
    }
    return '';
  }

  protected submit() {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.submitting.set(true);
    setTimeout(() => {
      this.ui.notifySuccess(this.transloco.translate('contact.success'));
      this.form.reset({ subject: 'financial', accept: false });
      this.submitting.set(false);
    }, 500);
  }
}
