import { ChangeDetectionStrategy, Component, Input } from '@angular/core';
import { TranslocoModule } from '@jsverse/transloco';
import { BadgeComponent } from '@app/components/ui/badge.component';
import {
  BOOKING_STATUS_COLOR,
  DUE_STATUS_COLOR,
  PRIORITY_COLOR,
  PRIORITY_ICON,
  TICKET_STATUS_COLOR,
} from '@app/lib/condo';
import type { BookingStatus, DueStatus, Priority, TicketStatus } from '@app/core/data/types';

/**
 * Etiqueta de situação. `due` recebe o valor **derivado** por `dueStatus()`,
 * nunca o campo gravado — é ali que `vencida` aparece.
 */
@Component({
  selector: 'cd-due-pill',
  standalone: true,
  imports: [TranslocoModule, BadgeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-badge [color]="color()" [dot]="true">{{ 'dueStatus.' + status | transloco }}</app-badge>
  `,
})
export class DuePillComponent {
  @Input({ required: true }) status!: DueStatus;
  protected color() {
    return DUE_STATUS_COLOR[this.status];
  }
}

@Component({
  selector: 'cd-booking-pill',
  standalone: true,
  imports: [TranslocoModule, BadgeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-badge [color]="color()" [dot]="true">{{ 'bookingStatus.' + status | transloco }}</app-badge>
  `,
})
export class BookingPillComponent {
  @Input({ required: true }) status!: BookingStatus;
  protected color() {
    return BOOKING_STATUS_COLOR[this.status];
  }
}

@Component({
  selector: 'cd-ticket-pill',
  standalone: true,
  imports: [TranslocoModule, BadgeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-badge [color]="color()" [dot]="true">{{ 'ticketStatus.' + status | transloco }}</app-badge>
  `,
})
export class TicketPillComponent {
  @Input({ required: true }) status!: TicketStatus;
  protected color() {
    return TICKET_STATUS_COLOR[this.status];
  }
}

@Component({
  selector: 'cd-priority-pill',
  standalone: true,
  imports: [TranslocoModule, BadgeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-badge [color]="color()" [icon]="icon()">{{ 'priority.' + priority | transloco }}</app-badge>
  `,
})
export class PriorityPillComponent {
  @Input({ required: true }) priority!: Priority;
  protected color() {
    return PRIORITY_COLOR[this.priority];
  }
  protected icon() {
    return PRIORITY_ICON[this.priority];
  }
}
