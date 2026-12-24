import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { TranslocoPipe } from '@jsverse/transloco';
import { FeaturesForm } from '../data/tenant-forms';

/** Module and feature-flag toggles. */
@Component({
  selector: 'app-features-fields',
  imports: [ReactiveFormsModule, MatSlideToggleModule, TranslocoPipe],
  template: `
    <div class="group" [formGroup]="form().controls.modules">
      <h4>{{ 'tenants.features.modules' | transloco }}</h4>
      @for (key of moduleKeys; track key) {
        <mat-slide-toggle [formControlName]="key">
          <span class="label">{{ 'tenants.features.module.' + key | transloco }}</span>
          <span class="hint">{{ 'tenants.features.moduleHint.' + key | transloco }}</span>
        </mat-slide-toggle>
      }
    </div>
    <div class="group" [formGroup]="form().controls.featureFlags">
      <h4>{{ 'tenants.features.flags' | transloco }}</h4>
      @for (key of flagKeys; track key) {
        <mat-slide-toggle [formControlName]="key">
          <span class="label">{{ 'tenants.features.flag.' + key | transloco }}</span>
          <span class="hint">{{ 'tenants.features.flagHint.' + key | transloco }}</span>
        </mat-slide-toggle>
      }
    </div>
  `,
  styles: `
    :host {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
      gap: var(--ba-space-4);
    }
    .group {
      display: flex;
      flex-direction: column;
      gap: var(--ba-space-3);
    }
    h4 {
      margin: 0;
      color: var(--ba-text-muted);
      font-size: var(--ba-text-sm);
      font-weight: var(--ba-weight-semibold);
    }
    .label,
    .hint {
      display: block;
      margin-left: var(--ba-space-2);
    }
    .hint {
      color: var(--ba-text-muted);
      font-size: var(--ba-text-xs);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FeaturesFields {
  readonly form = input.required<FeaturesForm>();

  protected readonly moduleKeys = ['events', 'inventory', 'clients'] as const;
  protected readonly flagKeys = ['themeChange', 'language'] as const;
}
