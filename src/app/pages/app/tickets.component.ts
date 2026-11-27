import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslocoModule, TranslocoService } from '@jsverse/transloco';
import { PageHeaderComponent } from '@app/components/app/page-header.component';
import { FilterBarComponent } from '@app/components/ui/filter-bar.component';
import { FilterSelectComponent } from '@app/components/ui/filter-select.component';
import { EmptyStateComponent } from '@app/components/ui/empty-state.component';
import { IconComponent } from '@app/components/ui/icon-base.component';
import { ModalComponent } from '@app/components/ui/modal.component';
import { DrawerComponent } from '@app/components/ui/drawer.component';
import { AvatarComponent } from '@app/components/ui/avatar.component';
import { UnitTagComponent } from '@app/components/cd/unit-tag.component';
import { SeededTextComponent } from '@app/components/cd/seeded-text.component';
import { PriorityPillComponent, TicketPillComponent } from '@app/components/cd/status-pill.component';
import { CondoService } from '@app/core/services/condo.service';
import { UiService } from '@app/core/services/ui.service';
import { SLA_DAYS, isTicketLate, personById, sortUnits, ticketHoursLeft, ticketLateDays, unitById } from '@app/core/data/query';
import { NOW } from '@app/lib/clock';
import { formatDate, formatDateTime } from '@app/lib/format';
import { PRIORITIES, TICKET_KINDS, TICKET_KIND_ICON, TICKET_STATUSES } from '@app/lib/condo';
import { activeLang } from '@app/lib/lang';
import { usePageTitle } from '@app/core/page-title';
import { usePlural } from '@app/lib/i18n';
import type { Priority, Ticket, TicketKind, TicketStatus } from '@app/core/data/types';

interface Draft {
  unitId: number;
  kind: TicketKind;
  title: string;
  description: string;
  priority: Priority;
  ownerId: number;
}

@Component({
  selector: 'app-tickets-page',
  standalone: true,
  imports: [
    FormsModule,
    TranslocoModule,
    PageHeaderComponent,
    FilterBarComponent,
    FilterSelectComponent,
    EmptyStateComponent,
    IconComponent,
    ModalComponent,
    DrawerComponent,
    AvatarComponent,
    UnitTagComponent,
    SeededTextComponent,
    PriorityPillComponent,
    TicketPillComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div *transloco="let t">
      <app-page-header [title]="t('tickets.title')" [subtitle]="t('tickets.subtitle')">
        <button
          type="button"
          (click)="formOpen.set(true)"
          class="focus-ring inline-flex h-10 items-center gap-2 rounded-lg bg-brand-500 px-4 text-sm font-medium text-white transition hover:bg-brand-600"
        >
          <app-icon name="plus" [size]="16" />
          {{ t('tickets.newCta') }}
        </button>
      </app-page-header>

      <div class="surface-card mb-5 rounded-xl border p-4">
        <h2 class="text-xs font-semibold tracking-wider text-muted uppercase">{{ t('tickets.slaTitle') }}</h2>
        <div class="mt-3 flex flex-wrap gap-3">
          @for (p of priorities; track p) {
            <span class="flex items-center gap-2 rounded-lg bg-gray-50 px-3 py-1.5 dark:bg-gray-800/60">
              <cd-priority-pill [priority]="p" />
              <span class="text-xs text-muted">{{ slaLabel(p, t) }}</span>
            </span>
          }
        </div>
        <p class="mt-3 text-xs text-muted">{{ t('tickets.slaHint') }}</p>
      </div>

      <app-filter-bar [search]="term()" (searchChange)="term.set($event)" [searchPlaceholder]="t('tickets.searchPlaceholder')">
        <app-filter-select [value]="status()" (valueChange)="status.set($any($event))" [label]="t('tickets.filterStatus')">
          <option value="todas">{{ t('common.allF') }}</option>
          @for (s of ticketStatuses; track s) {
            <option [value]="s">{{ t('ticketStatus.' + s) }}</option>
          }
        </app-filter-select>
        <app-filter-select [value]="priority()" (valueChange)="priority.set($any($event))" [label]="t('tickets.filterPriority')">
          <option value="todas">{{ t('common.allF') }}</option>
          @for (p of priorities; track p) {
            <option [value]="p">{{ t('priority.' + p) }}</option>
          }
        </app-filter-select>
        <app-filter-select [value]="kind()" (valueChange)="kind.set($any($event))" [label]="t('tickets.filterKind')">
          <option value="todos">{{ t('common.all') }}</option>
          @for (k of ticketKinds; track k) {
            <option [value]="k">{{ t('ticketKind.' + k) }}</option>
          }
        </app-filter-select>
      </app-filter-bar>

      <p class="mb-3 text-xs text-muted">
        {{ t(pl('tickets.count', rows().length), { count: rows().length }) }}
        @if (lateCount() > 0) {
          · <span class="text-error-500">{{ t(pl('tickets.lateCount', lateCount()), { count: lateCount() }) }}</span>
        }
      </p>

      @if (rows().length === 0) {
        <div class="surface-card rounded-2xl border">
          <app-empty-state icon="wrench" [title]="t('tickets.empty')" [description]="t('tickets.emptyDesc')" [hasAction]="true">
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
        <ul class="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          @for (ticket of rows(); track ticket.id) {
            <li>
              <button
                type="button"
                (click)="detailId.set(ticket.id)"
                class="surface-card focus-ring flex h-full w-full flex-col rounded-2xl border p-5 text-left shadow-theme-sm transition hover:shadow-theme-md"
              >
                <div class="flex items-start justify-between gap-3">
                  <span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-500 dark:bg-brand-500/15">
                    <app-icon [name]="kindIcon(ticket)" [size]="17" />
                  </span>
                  <div class="flex flex-col items-end gap-1.5">
                    <cd-ticket-pill [status]="ticket.status" />
                    <cd-priority-pill [priority]="ticket.priority" />
                  </div>
                </div>

                <h3 class="mt-3 text-sm font-semibold text-heading">{{ ticket.title }}</h3>
                <p class="mt-1.5 line-clamp-2 text-xs text-muted">{{ ticket.description }}</p>

                <div class="mt-4 flex items-center justify-between gap-3">
                  <cd-unit-tag [unit]="unitOf(ticket.unitId)" />
                  <span class="text-xs text-muted">{{ date(ticket.openedAt) }}</span>
                </div>

                <div class="mt-3 flex items-center justify-between gap-3 border-t border-themed pt-3">
                  <span class="flex min-w-0 items-center gap-2">
                    <app-avatar [src]="ownerOf(ticket)?.avatar" [name]="ownerOf(ticket)?.name" size="xs" />
                    <span class="truncate text-xs text-muted">{{ ownerOf(ticket)?.name ?? '—' }}</span>
                  </span>
                  <span [class]="'shrink-0 text-xs font-medium ' + (deadlineText(ticket).late ? 'text-error-500' : 'text-muted')">
                    {{ deadlineText(ticket).text }}
                  </span>
                </div>
              </button>
            </li>
          }
        </ul>
      }

      <!-- Detalhe -->
      <app-drawer [open]="detail() !== null" [title]="detail()?.title" [subtitle]="detailSubtitle(t)" width="max-w-lg" (closed)="detailId.set(null)">
        @if (detail(); as detail) {
          <div class="space-y-5">
            <div class="flex flex-wrap items-center gap-2">
              <cd-ticket-pill [status]="detail.status" />
              <cd-priority-pill [priority]="detail.priority" />
              <span
                [class]="
                  'rounded-full px-2.5 py-1 text-xs font-medium ' +
                  (deadlineText(detail).late
                    ? 'bg-error-50 text-error-600 dark:bg-error-500/15 dark:text-error-500'
                    : 'bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-300')
                "
              >
                {{ deadlineText(detail).text }}
              </span>
            </div>

            <p class="text-sm text-body">{{ detail.description }}</p>

            <dl class="grid grid-cols-2 gap-3 text-xs">
              <div class="rounded-xl bg-gray-50 p-3 dark:bg-gray-800/60">
                <dt class="text-muted">{{ t('tickets.openedBy') }}</dt>
                <dd class="mt-1 font-medium text-heading">{{ personOf(detail.openedById)?.name ?? '—' }}</dd>
              </div>
              <div class="rounded-xl bg-gray-50 p-3 dark:bg-gray-800/60">
                <dt class="text-muted">{{ t('tickets.owner') }}</dt>
                <dd class="mt-1 font-medium text-heading">{{ personOf(detail.ownerId)?.name ?? '—' }}</dd>
              </div>
              <div class="rounded-xl bg-gray-50 p-3 dark:bg-gray-800/60">
                <dt class="text-muted">{{ t('common.date') }}</dt>
                <dd class="mt-1 font-medium text-heading">{{ date(detail.openedAt) }}</dd>
              </div>
              <div class="rounded-xl bg-gray-50 p-3 dark:bg-gray-800/60">
                <dt class="text-muted">{{ t('tickets.slaTitle') }}</dt>
                <dd class="mt-1 font-medium text-heading">{{ slaLabel(detail.priority, t) }}</dd>
              </div>
            </dl>

            <div>
              <h4 class="text-sm font-semibold text-heading">{{ t('tickets.moveTo') }}</h4>
              <div class="mt-2 flex flex-wrap gap-2">
                @for (s of ticketStatuses; track s) {
                  <button
                    type="button"
                    [disabled]="detail.status === s"
                    (click)="onMove(detail, s)"
                    class="focus-ring rounded-lg border border-themed px-3 py-1.5 text-xs font-medium text-body transition hover:bg-gray-50 disabled:opacity-40 dark:hover:bg-gray-800"
                  >
                    {{ t('ticketStatus.' + s) }}
                  </button>
                }
              </div>
            </div>

            <label class="block space-y-1.5">
              <span class="block text-sm font-semibold text-heading">{{ t('tickets.assign') }}</span>
              <select
                [ngModel]="detail.ownerId"
                (ngModelChange)="onAssign(detail, toNumber($event))"
                class="focus-ring w-full rounded-lg border border-themed bg-transparent px-3.5 py-2.5 text-sm text-body"
              >
                @for (p of staff(); track p.id) {
                  <option [value]="p.id">{{ p.name }}</option>
                }
              </select>
            </label>

            <div>
              <h4 class="text-sm font-semibold text-heading">{{ t('tickets.historyTitle') }}</h4>
              <ol class="mt-3 space-y-3 border-l border-themed pl-4">
                @for (entry of detail.log; track $index) {
                  <li class="relative">
                    <span class="absolute -top-0.5 -left-[21px] h-2 w-2 rounded-full bg-brand-500"></span>
                    <p class="text-sm text-body">
                      <cd-seeded-text [text]="entry.text" scope="tickets.log" />
                    </p>
                    <p class="mt-0.5 text-xs text-muted">{{ personOf(entry.byId)?.name ?? '—' }} · {{ dateTime(entry.at) }}</p>
                  </li>
                }
              </ol>

              <div class="mt-4 flex gap-2">
                <input
                  [ngModel]="note()"
                  (ngModelChange)="note.set($event)"
                  [placeholder]="t('tickets.notePlaceholder')"
                  class="focus-ring min-w-0 flex-1 rounded-lg border border-themed bg-transparent px-3.5 py-2.5 text-sm text-body placeholder:text-muted"
                />
                <button
                  type="button"
                  [disabled]="!note().trim()"
                  (click)="onAddNote(detail)"
                  class="focus-ring shrink-0 rounded-lg bg-brand-500 px-4 text-sm font-medium text-white transition hover:bg-brand-600 disabled:opacity-50"
                >
                  {{ t('tickets.addNote') }}
                </button>
              </div>
            </div>
          </div>
        }
      </app-drawer>

      <!-- Nova ocorrência -->
      <app-modal
        [open]="formOpen()"
        [title]="t('tickets.newTitle')"
        [subtitle]="t('tickets.newSubtitle')"
        size="lg"
        [hasFooter]="true"
        (closed)="formOpen.set(false)"
      >
        <div class="grid gap-4 sm:grid-cols-2">
          <label class="space-y-1.5">
            <span class="block text-sm font-medium text-heading">{{ t('tickets.fieldUnit') }}</span>
            <select
              [ngModel]="draft().unitId"
              (ngModelChange)="patchDraft({ unitId: toNumber($event) })"
              class="focus-ring w-full rounded-lg border border-themed bg-transparent px-3.5 py-2.5 text-sm text-body"
            >
              @for (u of sortedUnits(); track u.id) {
                <option [value]="u.id">{{ u.code }}</option>
              }
            </select>
          </label>

          <label class="space-y-1.5">
            <span class="block text-sm font-medium text-heading">{{ t('tickets.fieldKind') }}</span>
            <select
              [ngModel]="draft().kind"
              (ngModelChange)="patchDraft({ kind: $event })"
              class="focus-ring w-full rounded-lg border border-themed bg-transparent px-3.5 py-2.5 text-sm text-body"
            >
              @for (k of ticketKinds; track k) {
                <option [value]="k">{{ t('ticketKind.' + k) }}</option>
              }
            </select>
          </label>

          <label class="space-y-1.5 sm:col-span-2">
            <span class="block text-sm font-medium text-heading">{{ t('tickets.fieldTitle') }}</span>
            <input
              [ngModel]="draft().title"
              (ngModelChange)="patchDraft({ title: $event })"
              class="focus-ring w-full rounded-lg border border-themed bg-transparent px-3.5 py-2.5 text-sm text-body"
            />
          </label>

          <label class="space-y-1.5 sm:col-span-2">
            <span class="block text-sm font-medium text-heading">{{ t('tickets.fieldDescription') }}</span>
            <textarea
              rows="4"
              [ngModel]="draft().description"
              (ngModelChange)="patchDraft({ description: $event })"
              class="focus-ring w-full rounded-lg border border-themed bg-transparent px-3.5 py-2.5 text-sm text-body"
            ></textarea>
          </label>

          <label class="space-y-1.5">
            <span class="block text-sm font-medium text-heading">{{ t('tickets.fieldPriority') }}</span>
            <select
              [ngModel]="draft().priority"
              (ngModelChange)="patchDraft({ priority: $event })"
              class="focus-ring w-full rounded-lg border border-themed bg-transparent px-3.5 py-2.5 text-sm text-body"
            >
              @for (p of priorities; track p) {
                <option [value]="p">{{ t('priority.' + p) }}</option>
              }
            </select>
          </label>

          <label class="space-y-1.5">
            <span class="block text-sm font-medium text-heading">{{ t('tickets.fieldOwner') }}</span>
            <select
              [ngModel]="draft().ownerId"
              (ngModelChange)="patchDraft({ ownerId: toNumber($event) })"
              class="focus-ring w-full rounded-lg border border-themed bg-transparent px-3.5 py-2.5 text-sm text-body"
            >
              @for (p of staff(); track p.id) {
                <option [value]="p.id">{{ p.name }}</option>
              }
            </select>
          </label>
        </div>

        <p class="mt-4 flex items-start gap-2 rounded-lg bg-brand-50 px-3 py-2.5 text-xs text-brand-700 dark:bg-brand-500/15 dark:text-brand-400">
          <app-icon name="clock" [size]="15" class="mt-0.5 shrink-0" />
          {{ t('tickets.slaHint') }} {{ slaLabel(draft().priority, t) }}
        </p>

        <ng-container modalFooter>
          <button
            type="button"
            (click)="formOpen.set(false)"
            class="focus-ring rounded-lg border border-themed px-4 py-2 text-sm font-medium text-body transition hover:bg-gray-50 dark:hover:bg-gray-800"
          >
            {{ t('common.cancel') }}
          </button>
          <button
            type="button"
            [disabled]="!draft().title.trim()"
            (click)="submitDraft()"
            class="focus-ring rounded-lg bg-brand-500 px-4 py-2 text-sm font-medium text-white transition hover:bg-brand-600 disabled:opacity-50"
          >
            {{ t('tickets.submit') }}
          </button>
        </ng-container>
      </app-modal>
    </div>
  `,
})
export class TicketsPageComponent {
  protected condo = inject(CondoService);
  private ui = inject(UiService);
  private transloco = inject(TranslocoService);
  private lang = activeLang();

  protected readonly priorities = PRIORITIES;
  protected pl = usePlural();
  protected readonly ticketKinds = TICKET_KINDS;
  protected readonly ticketStatuses = TICKET_STATUSES;

  protected term = signal('');
  protected status = signal<'todas' | TicketStatus>('todas');
  protected priority = signal<'todas' | Priority>('todas');
  protected kind = signal<'todos' | TicketKind>('todos');
  protected detailId = signal<number | null>(null);
  protected formOpen = signal(false);
  protected note = signal('');

  protected readonly sortedUnits = computed(() => sortUnits(this.condo.units()));
  protected readonly staff = computed(() =>
    this.condo.people().filter((p) => p.role === 'sindico' || p.role === 'zelador' || p.role === 'conselho')
  );

  protected draft = signal<Draft>({
    unitId: 1,
    kind: 'manutencao',
    title: '',
    description: '',
    priority: 'media',
    ownerId: 2,
  });

  constructor() {
    usePageTitle('tickets.title');
    const first = this.sortedUnits()[0];
    if (first) this.draft.update((d) => ({ ...d, unitId: first.id }));
  }

  protected readonly rows = computed(() => {
    const q = this.term().trim().toLowerCase();
    const status = this.status();
    const priority = this.priority();
    const kind = this.kind();
    return this.condo
      .tickets()
      .filter((ticket) => {
        if (status !== 'todas' && ticket.status !== status) return false;
        if (priority !== 'todas' && ticket.priority !== priority) return false;
        if (kind !== 'todos' && ticket.kind !== kind) return false;
        if (!q) return true;
        const code = unitById(this.condo.units(), ticket.unitId)?.code.toLowerCase() ?? '';
        return ticket.title.toLowerCase().includes(q) || ticket.description.toLowerCase().includes(q) || code.includes(q);
      })
      .sort((a, b) => b.openedAt.localeCompare(a.openedAt));
  });

  protected readonly lateCount = computed(() => this.rows().filter((r) => isTicketLate(r, NOW)).length);
  protected readonly detail = computed(() => {
    const id = this.detailId();
    return id ? (this.condo.tickets().find((x) => x.id === id) ?? null) : null;
  });

  protected patchDraft(patch: Partial<Draft>) {
    this.draft.update((d) => ({ ...d, ...patch }));
  }

  protected toNumber(v: string) {
    return Number(v);
  }

  protected submitDraft() {
    if (!this.draft().title.trim()) return;
    const ticket = this.condo.openTicket(this.draft());
    const unit = unitById(this.condo.units(), ticket.unitId);
    this.ui.notifySuccess(this.transloco.translate('tickets.created', { code: unit?.code ?? '' }));
    this.formOpen.set(false);
    this.draft.update((d) => ({ ...d, title: '', description: '' }));
  }

  protected slaLabel(p: Priority, t: (key: string, params?: Record<string, unknown>) => string) {
    return t(this.pl('tickets.slaDays', SLA_DAYS[p]), { count: SLA_DAYS[p] });
  }

  protected deadlineText(ticket: Ticket): { text: string; late: boolean } {
    const lateDays = ticketLateDays(ticket, NOW);
    if (lateDays > 0) {
      return { text: this.transloco.translate(this.pl('tickets.lateBy', lateDays), { count: lateDays }), late: true };
    }
    const hours = ticketHoursLeft(ticket, NOW);
    if (ticket.status === 'resolvida' || ticket.status === 'cancelada') {
      return { text: this.transloco.translate('tickets.onTime'), late: false };
    }
    if (hours <= 48) {
      const left = Math.max(0, hours);
      return { text: this.transloco.translate(this.pl('tickets.hoursLeft', left), { count: left }), late: false };
    }
    return { text: this.transloco.translate('tickets.dueAt', { date: this.date(ticket.dueAt) }), late: false };
  }

  protected onMove(ticket: Ticket, status: TicketStatus) {
    this.condo.moveTicket(ticket.id, status);
    this.ui.notifySuccess(this.transloco.translate('tickets.moved', { status: this.transloco.translate('ticketStatus.' + status) }));
  }

  protected onAssign(ticket: Ticket, ownerId: number) {
    this.condo.assignTicket(ticket.id, ownerId);
    this.ui.notifySuccess(this.transloco.translate('tickets.assigned'));
  }

  protected onAddNote(ticket: Ticket) {
    const text = this.note().trim();
    if (!text) return;
    this.condo.addTicketNote(ticket.id, 1, text);
    this.note.set('');
    this.ui.notifySuccess(this.transloco.translate('tickets.noteAdded'));
  }

  protected clearFilters() {
    this.term.set('');
    this.status.set('todas');
    this.priority.set('todas');
    this.kind.set('todos');
  }

  protected unitOf(id: number) {
    return unitById(this.condo.units(), id);
  }
  protected personOf(id: number) {
    return personById(this.condo.people(), id);
  }
  protected ownerOf(ticket: Ticket) {
    return this.personOf(ticket.ownerId);
  }
  protected kindIcon(ticket: Ticket) {
    return TICKET_KIND_ICON[ticket.kind];
  }
  protected detailSubtitle(t: (key: string) => string) {
    const detail = this.detail();
    if (!detail) return '';
    return `${this.unitOf(detail.unitId)?.code} · ${t('ticketKind.' + detail.kind)}`;
  }
  protected date(iso: string) {
    return formatDate(iso, this.lang());
  }
  protected dateTime(iso: string) {
    return formatDateTime(iso, this.lang());
  }
}
