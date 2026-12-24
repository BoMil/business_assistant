import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { TranslocoPipe } from '@jsverse/transloco';
import { LanguageService } from 'shared/core';
import { hexColor, onColor, TenantAvatar } from 'shared/ui';
import { moneyFormat } from '../../../core/tenant/transactions';

/** Sample amount for the KPI. */
const SAMPLE_AMOUNT = 128450;

/**
 * Mini mock of the portal (sidebar, top bar, a KPI, a chip and a button) in the given brand, independent of the applied
 * theme. Invalid colors fall back to the theme tokens. The error color is used only by the mobile app.
 */
@Component({
  selector: 'app-brand-preview',
  imports: [MatIconModule, TranslocoPipe, TenantAvatar],
  templateUrl: './brand-preview.html',
  styleUrl: './brand-preview.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BrandPreview {
  private readonly language = inject(LanguageService);

  readonly name = input.required<string>();
  readonly primary = input.required<string>();
  readonly accent = input.required<string>();
  readonly error = input.required<string>();
  readonly logoUrl = input.required<string>();
  readonly currency = input.required<string>();

  protected readonly colors = computed(() => ({
    primary: color(this.primary(), 'var(--ba-primary)', 'var(--ba-on-primary)'),
    accent: color(this.accent(), 'var(--ba-accent)', 'var(--ba-on-accent)'),
    error: hexColor(this.error()) ?? 'var(--ba-error)',
  }));
  protected readonly amount = computed(() =>
    moneyFormat(this.language.active(), this.currency()).format(SAMPLE_AMOUNT),
  );
}

function color(value: string, fallback: string, fallbackOn: string) {
  const hex = hexColor(value);
  return hex ? { bg: hex, on: onColor(hex) } : { bg: fallback, on: fallbackOn };
}
