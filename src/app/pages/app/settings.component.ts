import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslocoModule, TranslocoService } from '@jsverse/transloco';
import { PageHeaderComponent } from '@app/components/app/page-header.component';
import { TabsComponent, type TabItem } from '@app/components/ui/tabs.component';
import { IconComponent } from '@app/components/ui/icon-base.component';
import { SwitchToggleComponent } from '@app/components/ui/switch-toggle.component';
import { AuthService } from '@app/core/services/auth.service';
import { CondoService } from '@app/core/services/condo.service';
import { UiService } from '@app/core/services/ui.service';
import { LANGUAGES } from '@app/core/transloco-loader';
import { formatCurrency } from '@app/lib/format';
import { AREA_ICON } from '@app/lib/condo';
import { activeLang } from '@app/lib/lang';
import { usePageTitle } from '@app/core/page-title';
import { usePlural } from '@app/lib/i18n';

const CONTROL =
  'focus-ring w-full rounded-lg border border-themed bg-transparent px-3.5 py-2.5 text-sm text-body placeholder:text-muted';

@Component({
  selector: 'app-settings-page',
  standalone: true,
  imports: [FormsModule, TranslocoModule, PageHeaderComponent, TabsComponent, IconComponent, SwitchToggleComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ng-container *transloco="let t">
      <app-page-header [title]="t('settings.title')" [subtitle]="t('settings.subtitle')" [hasAction]="false" />

      <app-tabs [tabs]="tabs(t)" [value]="tab()" (onChange)="tab.set($event)">
        @switch (tab()) {
          <!-- Perfil -->
          @case (0) {
            <div class="surface-card max-w-2xl rounded-2xl border p-5 shadow-theme-sm md:p-6">
              <h3 class="text-base font-semibold text-heading">{{ t('settings.profileTitle') }}</h3>
              <div class="mt-5 grid gap-4 sm:grid-cols-2">
                <label class="space-y-1.5">
                  <span class="block text-sm font-medium text-heading">{{ t('settings.profileName') }}</span>
                  <input [ngModel]="profileName()" (ngModelChange)="profileName.set($event)" [class]="control" />
                </label>
                <label class="space-y-1.5">
                  <span class="block text-sm font-medium text-heading">{{ t('settings.profileEmail') }}</span>
                  <input type="email" [ngModel]="profileEmail()" (ngModelChange)="profileEmail.set($event)" [class]="control" />
                </label>
                <label class="space-y-1.5">
                  <span class="block text-sm font-medium text-heading">{{ t('settings.profileRole') }}</span>
                  <input [ngModel]="profileRole()" (ngModelChange)="profileRole.set($event)" [class]="control" />
                </label>
              </div>
              <button
                type="button"
                (click)="saveProfile()"
                class="focus-ring mt-5 inline-flex h-10 items-center gap-2 rounded-lg bg-brand-500 px-4 text-sm font-medium text-white transition hover:bg-brand-600"
              >
                <app-icon name="check" [size]="16" />
                {{ t('common.save') }}
              </button>
            </div>
          }

          <!-- Condomínio -->
          @case (1) {
            <div class="surface-card max-w-2xl rounded-2xl border p-5 shadow-theme-sm md:p-6">
              <h3 class="text-base font-semibold text-heading">{{ t('settings.condoTitle') }}</h3>
              <div class="mt-5 grid gap-4 sm:grid-cols-2">
                <label class="space-y-1.5">
                  <span class="block text-sm font-medium text-heading">{{ t('settings.condoName') }}</span>
                  <input [ngModel]="condoName()" (ngModelChange)="condoName.set($event)" [class]="control" />
                </label>
                <label class="space-y-1.5">
                  <span class="block text-sm font-medium text-heading">{{ t('settings.condoCnpj') }}</span>
                  <input [ngModel]="condoCnpj()" (ngModelChange)="condoCnpj.set($event)" [class]="control" />
                </label>
                <label class="space-y-1.5">
                  <span class="block text-sm font-medium text-heading">{{ t('settings.condoAddress') }}</span>
                  <input [ngModel]="condoAddress()" (ngModelChange)="condoAddress.set($event)" [class]="control" />
                </label>
                <label class="space-y-1.5">
                  <span class="block text-sm font-medium text-heading">{{ t('settings.condoCity') }}</span>
                  <input [ngModel]="condoCity()" (ngModelChange)="condoCity.set($event)" [class]="control" />
                </label>
              </div>
              <button
                type="button"
                (click)="saveCondo()"
                class="focus-ring mt-5 inline-flex h-10 items-center gap-2 rounded-lg bg-brand-500 px-4 text-sm font-medium text-white transition hover:bg-brand-600"
              >
                <app-icon name="check" [size]="16" />
                {{ t('common.save') }}
              </button>
            </div>
          }

          <!-- Áreas -->
          @case (2) {
            <div>
              <h3 class="text-base font-semibold text-heading">{{ t('settings.areasTitle') }}</h3>
              <p class="mt-1 text-sm text-muted">{{ t('settings.areasSubtitle') }}</p>

              <div class="mt-5 grid gap-4 md:grid-cols-2">
                @for (area of condo.areas(); track area.id) {
                  <div class="surface-card rounded-2xl border p-5 shadow-theme-sm">
                    <div class="flex items-center gap-3">
                      <span class="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-500 dark:bg-brand-500/15">
                        <app-icon [name]="areaIcon(area.slug)" [size]="18" />
                      </span>
                      <h4 class="text-sm font-semibold text-heading">{{ t('areas.items.' + area.slug + '.name') }}</h4>
                    </div>

                    <dl class="mt-4 grid grid-cols-2 gap-3 text-xs">
                      <div class="rounded-xl bg-gray-50 p-3 dark:bg-gray-800/60">
                        <dt class="text-muted">{{ t('settings.areaCapacity') }}</dt>
                        <dd class="mt-1 font-medium text-heading">{{ area.capacity }}</dd>
                      </div>
                      <div class="rounded-xl bg-gray-50 p-3 dark:bg-gray-800/60">
                        <dt class="text-muted">{{ t('settings.areaFee') }}</dt>
                        <dd class="mt-1 font-medium text-heading">{{ area.feeAmount > 0 ? money(area.feeAmount) : t('areas.free') }}</dd>
                      </div>
                      <div class="rounded-xl bg-gray-50 p-3 dark:bg-gray-800/60">
                        <dt class="text-muted">{{ t('settings.areaMinHours') }}</dt>
                        <dd class="mt-1 font-medium text-heading">{{ t(pl('areas.minHours', area.minHours), { count: area.minHours }) }}</dd>
                      </div>
                      <div class="rounded-xl bg-gray-50 p-3 dark:bg-gray-800/60">
                        <dt class="text-muted">{{ t('settings.areaMaxPerMonth') }}</dt>
                        <dd class="mt-1 font-medium text-heading">{{ t(pl('areas.maxPerMonth', area.maxPerMonth), { count: area.maxPerMonth }) }}</dd>
                      </div>
                    </dl>

                    <p class="mt-3 text-xs text-muted">{{ t('areas.openHours', { open: area.openHour, close: area.closeHour }) }}</p>

                    <ul class="mt-3 space-y-1 text-xs text-muted">
                      @for (rule of area.rules; track rule) {
                        <li class="flex items-start gap-2">
                          <app-icon name="check" [size]="12" class="mt-0.5 shrink-0 text-success-500" />
                          {{ t('areas.rules.' + rule) }}
                        </li>
                      }
                    </ul>
                  </div>
                }
              </div>
            </div>
          }

          <!-- Taxas -->
          @case (3) {
            <div class="surface-card max-w-2xl rounded-2xl border p-5 shadow-theme-sm md:p-6">
              <h3 class="text-base font-semibold text-heading">{{ t('settings.feesTitle') }}</h3>
              <p class="mt-1 text-sm text-muted">{{ t('settings.feesSubtitle') }}</p>

              <div class="mt-5 grid gap-4 sm:grid-cols-2">
                <label class="space-y-1.5">
                  <span class="block text-sm font-medium text-heading">{{ t('settings.reserveFundPercent') }}</span>
                  <input type="number" [ngModel]="reserveFundPercent()" (ngModelChange)="reserveFundPercent.set($event)" [class]="control" />
                </label>
                <label class="space-y-1.5">
                  <span class="block text-sm font-medium text-heading">{{ t('settings.finePercent') }}</span>
                  <input type="number" [ngModel]="finePercent()" (ngModelChange)="finePercent.set($event)" [class]="control" />
                </label>
                <label class="space-y-1.5">
                  <span class="block text-sm font-medium text-heading">{{ t('settings.monthlyInterestPercent') }}</span>
                  <input type="number" [ngModel]="monthlyInterestPercent()" (ngModelChange)="monthlyInterestPercent.set($event)" [class]="control" />
                </label>
                <label class="space-y-1.5">
                  <span class="block text-sm font-medium text-heading">{{ t('settings.dueDay') }}</span>
                  <input type="number" [ngModel]="dueDay()" (ngModelChange)="dueDay.set($event)" [class]="control" />
                </label>
              </div>

              <p class="mt-5 flex items-start gap-2 rounded-lg bg-brand-50 px-3 py-2.5 text-xs text-brand-700 dark:bg-brand-500/15 dark:text-brand-400">
                <app-icon name="calculator" [size]="15" class="mt-0.5 shrink-0" />
                {{ t('settings.feesPreview', { value: money(preview().base), days: preview().days, total: money(preview().total) }) }}
              </p>

              <button
                type="button"
                (click)="saveFees()"
                class="focus-ring mt-5 inline-flex h-10 items-center gap-2 rounded-lg bg-brand-500 px-4 text-sm font-medium text-white transition hover:bg-brand-600"
              >
                <app-icon name="check" [size]="16" />
                {{ t('common.save') }}
              </button>
            </div>
          }

          <!-- Aparência -->
          @case (4) {
            <div class="max-w-2xl space-y-5">
              <div class="surface-card rounded-2xl border p-5 shadow-theme-sm md:p-6">
                <h3 class="text-base font-semibold text-heading">{{ t('settings.appearanceTitle') }}</h3>

                <div class="mt-5 flex items-center justify-between gap-4">
                  <div>
                    <p class="text-sm font-medium text-heading">{{ t('settings.darkMode') }}</p>
                    <p class="mt-0.5 text-xs text-muted">{{ t('settings.darkModeHint') }}</p>
                  </div>
                  <app-switch-toggle [checked]="ui.darkMode()" (changed)="ui.setDarkMode($event)" />
                </div>

                <div class="mt-6 border-t border-themed pt-5">
                  <p class="text-sm font-medium text-heading">{{ t('settings.language') }}</p>
                  <p class="mt-0.5 text-xs text-muted">{{ t('settings.languageHint') }}</p>
                  <div class="mt-3 flex flex-wrap gap-2">
                    @for (langOption of languages; track langOption.code) {
                      <button
                        type="button"
                        (click)="setLanguage(langOption.code)"
                        [class]="
                          'focus-ring inline-flex items-center gap-2 rounded-lg border px-3.5 py-2 text-sm font-medium transition ' +
                          (lang() === langOption.code
                            ? 'border-brand-500 bg-brand-500 text-white'
                            : 'border-themed text-body hover:bg-gray-50 dark:hover:bg-gray-800')
                        "
                      >
                        <span aria-hidden="true">{{ langOption.flag }}</span>
                        {{ langOption.label }}
                      </button>
                    }
                  </div>
                </div>
              </div>

              <div class="surface-card rounded-2xl border p-5 shadow-theme-sm md:p-6">
                <h3 class="text-base font-semibold text-heading">{{ t('settings.resetTitle') }}</h3>
                <p class="mt-1 text-sm text-muted">{{ t('settings.resetHint') }}</p>
                <button
                  type="button"
                  (click)="resetDemo()"
                  class="focus-ring mt-4 inline-flex h-10 items-center gap-2 rounded-lg border border-themed px-4 text-sm font-medium text-body transition hover:bg-gray-50 dark:hover:bg-gray-800"
                >
                  <app-icon name="refresh-cw" [size]="16" />
                  {{ t('settings.resetCta') }}
                </button>
              </div>
            </div>
          }
        }
      </app-tabs>
    </ng-container>
  `,
})
export class SettingsPageComponent {
  protected auth = inject(AuthService);
  protected condo = inject(CondoService);
  protected ui = inject(UiService);
  private transloco = inject(TranslocoService);
  protected lang = activeLang();

  protected readonly control = CONTROL;
  protected readonly languages = LANGUAGES;
  protected readonly tab = signal(0);
  protected pl = usePlural();

  protected profileName = signal(this.auth.user()?.name ?? '');
  protected profileEmail = signal(this.auth.user()?.email ?? '');
  protected profileRole = signal(this.auth.user()?.role ?? '');

  protected condoName = signal(this.condo.settings().name);
  protected condoCnpj = signal(this.condo.settings().cnpj);
  protected condoAddress = signal(this.condo.settings().address);
  protected condoCity = signal(this.condo.settings().city);

  protected reserveFundPercent = signal(String(this.condo.settings().reserveFundPercent));
  protected finePercent = signal(String(this.condo.settings().finePercent));
  protected monthlyInterestPercent = signal(String(this.condo.settings().monthlyInterestPercent));
  protected dueDay = signal(String(this.condo.settings().dueDay));

  constructor() {
    usePageTitle('settings.title');
  }

  /** Prévia da cobrança com os parâmetros digitados — 30 dias de atraso. */
  protected readonly preview = computed(() => {
    const base = 1450;
    const days = 30;
    const fine = (base * Number(this.finePercent() || 0)) / 100;
    const interest = (base * (Number(this.monthlyInterestPercent() || 0) / 30) * days) / 100;
    return { base, days, total: Math.round((base + fine + interest) * 100) / 100 };
  });

  protected tabs(t: (key: string) => string): TabItem[] {
    return [
      { label: t('settings.tabProfile'), icon: 'user' },
      { label: t('settings.tabCondo'), icon: 'building' },
      { label: t('settings.tabAreas'), icon: 'layers' },
      { label: t('settings.tabFees'), icon: 'percent' },
      { label: t('settings.tabAppearance'), icon: 'sun' },
    ];
  }

  protected areaIcon(slug: string) {
    return AREA_ICON[slug] ?? 'calendar';
  }
  protected money(v: number) {
    return formatCurrency(v, this.lang());
  }

  protected saveProfile() {
    this.auth.updateProfile({ name: this.profileName(), email: this.profileEmail(), role: this.profileRole() });
    this.ui.notifySuccess(this.transloco.translate('settings.profileSaved'));
  }

  protected saveCondo() {
    this.condo.updateSettings({
      name: this.condoName(),
      cnpj: this.condoCnpj(),
      address: this.condoAddress(),
      city: this.condoCity(),
    });
    this.ui.notifySuccess(this.transloco.translate('settings.condoSaved'));
  }

  protected saveFees() {
    this.condo.updateSettings({
      reserveFundPercent: Number(this.reserveFundPercent()) || 0,
      finePercent: Number(this.finePercent()) || 0,
      monthlyInterestPercent: Number(this.monthlyInterestPercent()) || 0,
      dueDay: Number(this.dueDay()) || 10,
    });
    this.ui.notifySuccess(this.transloco.translate('settings.feesSaved'));
  }

  protected setLanguage(code: string) {
    this.transloco.setActiveLang(code);
    try {
      localStorage.setItem('lang', code);
    } catch {}
  }

  protected resetDemo() {
    this.condo.resetDemo();
    this.ui.notifySuccess(this.transloco.translate('settings.resetDone'));
  }
}
