import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { TranslocoPipe } from '@jsverse/transloco';
import { hexColor, onColor } from 'shared/ui';

/** Mini mock of the tenant's mobile app in its brand colors. Invalid colors fall back to the theme tokens. */
@Component({
  selector: 'app-brand-preview',
  imports: [MatIconModule, TranslocoPipe],
  templateUrl: './brand-preview.html',
  styleUrl: './brand-preview.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BrandPreview {
  readonly name = input.required<string>();
  readonly primary = input.required<string>();
  readonly accent = input.required<string>();
  readonly error = input.required<string>();

  protected readonly colors = computed(() => ({
    primary: color(this.primary(), 'var(--ba-primary)', 'var(--ba-on-primary)'),
    accent: color(this.accent(), 'var(--ba-accent)', 'var(--ba-on-accent)'),
    error: color(this.error(), 'var(--ba-error)', 'var(--ba-on-primary)'),
  }));
}

function color(value: string, fallback: string, fallbackOn: string) {
  const hex = hexColor(value);
  return hex ? { bg: hex, on: onColor(hex) } : { bg: fallback, on: fallbackOn };
}
