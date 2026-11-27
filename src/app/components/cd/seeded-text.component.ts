import { ChangeDetectionStrategy, Component, Input } from '@angular/core';
import { TranslocoModule } from '@jsverse/transloco';
import { seededToken } from '@app/lib/condo';

/**
 * Texto de exemplo chega como `#chave` e é traduzido; o que o síndico digita
 * aparece exatamente como digitou.
 */
@Component({
  selector: 'cd-seeded-text',
  standalone: true,
  imports: [TranslocoModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (!text) {
      {{ fallback }}
    } @else if (hasToken()) {
      {{ scope + '.' + token() | transloco }}
    } @else {
      {{ text }}
    }
  `,
})
export class SeededTextComponent {
  @Input({ required: true }) text = '';
  /** Prefixo do namespace i18n dos textos semeados. */
  @Input({ required: true }) scope: 'bookings.notes' | 'tickets.log' = 'bookings.notes';
  @Input() fallback = '—';

  protected token() {
    return seededToken(this.text) ?? '';
  }
  protected hasToken() {
    return seededToken(this.text) !== null;
  }
}
