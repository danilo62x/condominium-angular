import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoModule } from '@jsverse/transloco';
import { IconComponent } from '@app/components/ui/icon-base.component';
import { AreaCardComponent } from '@app/components/cd/area-card.component';
import { NoticeCardComponent } from '@app/components/cd/notice-card.component';
import { CondoService } from '@app/core/services/condo.service';
import { cdImage, HOME_SEEDS } from '@app/core/data/mock';
import { assemblyPhase, blocksOf, recentNotices } from '@app/core/data/query';
import { formatDate } from '@app/lib/format';
import { NOW } from '@app/lib/clock';
import { activeLang } from '@app/lib/lang';
import { usePageTitle } from '@app/core/page-title';
import { usePlural } from '@app/lib/i18n';

const CHANNELS = ['office', 'concierge', 'emergency'] as const;
const CHANNEL_ICON: Record<string, string> = {
  office: 'briefcase',
  concierge: 'door',
  emergency: 'alert-triangle',
};

@Component({
  selector: 'app-home-page',
  standalone: true,
  imports: [RouterLink, TranslocoModule, IconComponent, AreaCardComponent, NoticeCardComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div *transloco="let t">
      <!-- Herói -->
      <section class="relative isolate overflow-hidden">
        <img [src]="heroImage" alt="" class="absolute inset-0 h-full w-full object-cover" />
        <div class="absolute inset-0 bg-gradient-to-r from-gray-900/95 via-gray-900/80 to-gray-900/45"></div>

        <div class="relative mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8 lg:py-28">
          <div class="max-w-2xl">
            <span class="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-white ring-1 ring-white/25 backdrop-blur">
              <span class="h-2 w-2 rounded-full bg-success-400"></span>
              {{ t(pl('home.heroBadge', condo.units().length), { count: condo.units().length }) }}
            </span>
            <h1 class="mt-5 text-title-md font-bold text-white sm:text-title-lg">{{ t('home.heroTitle') }}</h1>
            <p class="mt-4 max-w-xl text-base text-gray-200 sm:text-lg">{{ t('home.heroSubtitle') }}</p>
            <p class="mt-3 text-sm font-medium text-gray-300">
              {{ condo.settings().name }} · {{ condo.settings().city }}
            </p>

            <div class="mt-8 flex flex-col gap-3 sm:flex-row">
              <a
                routerLink="/areas"
                class="flex h-12 items-center justify-center gap-2 rounded-xl bg-brand-500 px-6 text-sm font-semibold text-white transition hover:bg-brand-600"
              >
                <app-icon name="layers" [size]="18" />
                {{ t('home.heroCta') }}
              </a>
              <a
                routerLink="/contato"
                class="flex h-12 items-center justify-center gap-2 rounded-xl border border-white/25 px-6 text-sm font-semibold text-white backdrop-blur transition hover:bg-white/10"
              >
                <app-icon name="mail" [size]="18" />
                {{ t('home.heroSecondary') }}
              </a>
            </div>

            <dl class="mt-10 grid max-w-xl grid-cols-2 gap-4 sm:grid-cols-4">
              @for (item of stats(); track item.k) {
                <div class="min-w-0 rounded-xl bg-white/10 p-4 ring-1 ring-white/15 backdrop-blur">
                  <dt class="text-xs text-gray-300">{{ t('home.' + item.k) }}</dt>
                  <dd class="mt-1 text-title-sm font-bold text-white">{{ item.v }}</dd>
                </div>
              }
            </dl>
          </div>
        </div>
      </section>

      <!-- O condomínio -->
      <section class="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
        <div class="grid items-center gap-10 lg:grid-cols-2">
          <div class="overflow-hidden rounded-2xl">
            <img
              [src]="aboutImage"
              [alt]="condo.settings().name"
              loading="lazy"
              class="h-72 w-full object-cover sm:h-96"
            />
          </div>
          <div>
            <span class="text-xs font-semibold tracking-wider text-brand-500 uppercase">{{ t('home.aboutEyebrow') }}</span>
            <h2 class="mt-2 text-title-sm font-bold text-heading sm:text-title-md">{{ t('home.aboutTitle') }}</h2>
            <p class="mt-4 text-sm text-muted sm:text-base">{{ t('home.aboutText') }}</p>
            <ul class="mt-6 space-y-3">
              @for (key of aboutPoints; track key) {
                <li class="flex items-start gap-3 text-sm text-body">
                  <span class="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-success-50 text-success-600 dark:bg-success-500/15">
                    <app-icon name="check" [size]="14" [strokeWidth]="2.5" />
                  </span>
                  {{ t('home.' + key) }}
                </li>
              }
            </ul>
          </div>
        </div>
      </section>

      <!-- Áreas comuns -->
      <section class="border-y border-themed bg-gray-50 py-16 lg:py-20 dark:bg-gray-900/40">
        <div class="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div class="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 class="text-title-sm font-bold text-heading">{{ t('home.areasTitle') }}</h2>
              <p class="mt-1 text-sm text-muted">{{ t('home.areasSubtitle') }}</p>
            </div>
            <a routerLink="/areas" class="inline-flex items-center gap-1.5 text-sm font-medium text-brand-600 dark:text-brand-400">
              {{ t('home.areasCta') }}
              <app-icon name="arrow-right" [size]="16" />
            </a>
          </div>

          <div class="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            @for (area of condo.areas().slice(0, 3); track area.id) {
              <cd-area-card [area]="area" />
            }
          </div>
        </div>
      </section>

      <!-- Avisos -->
      <section class="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
        <div class="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 class="text-title-sm font-bold text-heading">{{ t('home.noticesTitle') }}</h2>
            <p class="mt-1 text-sm text-muted">{{ t('home.noticesSubtitle') }}</p>
          </div>
          <a routerLink="/avisos" class="inline-flex items-center gap-1.5 text-sm font-medium text-brand-600 dark:text-brand-400">
            {{ t('home.noticesCta') }}
            <app-icon name="arrow-right" [size]="16" />
          </a>
        </div>

        <div class="mt-8 grid gap-6 md:grid-cols-3">
          @for (notice of latestNotices(); track notice.id) {
            <cd-notice-card [notice]="notice" [compact]="true" />
          }
        </div>
      </section>

      <!-- Próxima assembleia -->
      <section class="border-y border-themed bg-gray-50 py-16 lg:py-20 dark:bg-gray-900/40">
        <div class="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <h2 class="text-title-sm font-bold text-heading">{{ t('home.assemblyTitle') }}</h2>
          <p class="mt-1 text-sm text-muted">{{ t('home.assemblySubtitle') }}</p>

          @if (nextAssembly(); as assembly) {
            <article class="surface-card mt-8 rounded-2xl border p-6 shadow-theme-sm">
              <div class="flex flex-wrap items-center gap-2">
                <span class="rounded-full bg-brand-50 px-2.5 py-1 text-xs font-medium text-brand-600 dark:bg-brand-500/15 dark:text-brand-400">
                  {{ t('assemblyKind.' + assembly.kind) }}
                </span>
                <span class="rounded-full bg-gray-100 px-2.5 py-1 text-xs font-medium text-gray-600 dark:bg-gray-800 dark:text-gray-300">
                  {{ assembly.code }}
                </span>
              </div>
              <h3 class="mt-3 text-lg font-semibold text-heading">{{ assembly.title }}</h3>
              <ul class="mt-4 grid gap-2 text-sm text-muted sm:grid-cols-3">
                <li class="flex items-center gap-2">
                  <app-icon name="megaphone" [size]="15" class="shrink-0 text-brand-500" />
                  {{ t('assemblies.calledAt', { date: date(assembly.calledAt) }) }}
                </li>
                <li class="flex items-center gap-2">
                  <app-icon name="calendar" [size]="15" class="shrink-0 text-brand-500" />
                  {{ t('assemblies.happensAt', { date: date(assembly.happensAt) }) }}
                </li>
                <li class="flex items-center gap-2">
                  <app-icon name="scale" [size]="15" class="shrink-0 text-brand-500" />
                  {{ t('home.assemblyQuorum', { percent: assembly.quorumPercent }) }}
                </li>
              </ul>
              <ul class="mt-5 space-y-2">
                @for (item of assembly.agenda; track item.id; let i = $index) {
                  <li class="flex items-start gap-3 text-sm text-body">
                    <span class="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-gray-100 text-xs font-semibold text-gray-600 dark:bg-gray-800 dark:text-gray-300">
                      {{ i + 1 }}
                    </span>
                    {{ t('assemblies.agenda.' + item.title) }}
                  </li>
                }
              </ul>
              <p class="mt-5 text-xs text-muted">{{ t(pl('home.assemblyAgenda', assembly.agenda.length), { count: assembly.agenda.length }) }}</p>
            </article>
          } @else {
            <p class="mt-8 text-sm text-muted">{{ t('home.assemblyNone') }}</p>
          }
        </div>
      </section>

      <!-- Falar com a administração -->
      <section class="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
        <div class="text-center">
          <h2 class="text-title-sm font-bold text-heading">{{ t('home.contactTitle') }}</h2>
          <p class="mt-1 text-sm text-muted">{{ t('home.contactSubtitle') }}</p>
        </div>

        <div class="mt-8 grid gap-6 md:grid-cols-3">
          @for (channel of channels; track channel) {
            <div class="surface-card rounded-2xl border p-6 shadow-theme-sm">
              <span class="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-50 text-brand-500 dark:bg-brand-500/15">
                <app-icon [name]="channelIcon(channel)" [size]="20" />
              </span>
              <h3 class="mt-4 text-base font-semibold text-heading">{{ t('contact.channels.' + channel + '.name') }}</h3>
              <p class="mt-1.5 text-sm text-muted">{{ t('contact.channels.' + channel + '.desc') }}</p>
            </div>
          }
        </div>

        <div class="mt-10 text-center">
          <a
            routerLink="/contato"
            class="inline-flex h-12 items-center gap-2 rounded-xl bg-brand-500 px-6 text-sm font-semibold text-white transition hover:bg-brand-600"
          >
            <app-icon name="send" [size]="18" />
            {{ t('home.contactCta') }}
          </a>
        </div>
      </section>
    </div>
  `,
})
export class HomePageComponent {
  protected condo = inject(CondoService);
  private lang = activeLang();

  protected readonly channels = CHANNELS;
  protected pl = usePlural();
  protected readonly aboutPoints = ['aboutPoint1', 'aboutPoint2', 'aboutPoint3'];
  protected readonly heroImage = cdImage(HOME_SEEDS.hero, 1600, 900);
  protected readonly aboutImage = cdImage(HOME_SEEDS.about, 960, 720);

  constructor() {
    usePageTitle();
  }

  protected readonly residentsCount = computed(() => {
    const ids = new Set<number>();
    for (const u of this.condo.units()) for (const id of u.residentIds) ids.add(id);
    return ids.size;
  });

  protected stats() {
    const units = this.condo.units();
    return [
      { k: 'statUnits', v: units.length },
      { k: 'statBlocks', v: blocksOf(units).length },
      { k: 'statAreas', v: this.condo.areas().length },
      { k: 'statResidents', v: this.residentsCount() },
    ];
  }

  protected latestNotices() {
    return recentNotices(this.condo.notices(), 3);
  }

  protected nextAssembly() {
    const upcoming = this.condo
      .assemblies()
      .filter((a) => assemblyPhase(a, NOW) !== 'encerrada')
      .sort((a, b) => a.happensAt.localeCompare(b.happensAt));
    return upcoming[0];
  }

  protected channelIcon(channel: string) {
    return CHANNEL_ICON[channel];
  }

  protected date(iso: string) {
    return formatDate(iso, this.lang());
  }
}
