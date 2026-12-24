import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { onColor } from '../theme/theme.service';

/** Tenant logo, or its initial on the tenant's primary color when there is no logo. */
@Component({
  selector: 'lib-tenant-avatar',
  template: `@if (logoUrl(); as logo) {
      <img [src]="logo" alt="" />
    } @else {
      <span [style.background]="color()" [style.color]="textColor()">{{ name().charAt(0) }}</span>
    }`,
  styles: `
    :host {
      display: inline-flex;
      flex: none;
      width: var(--avatar-size, 36px);
      height: var(--avatar-size, 36px);
      border-radius: var(--ba-radius-md);
      overflow: hidden;
      border: 1px solid var(--ba-border);
    }
    img,
    span {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
    span {
      display: grid;
      place-items: center;
      font-weight: var(--ba-weight-semibold);
      text-transform: uppercase;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TenantAvatar {
  readonly name = input.required<string>();
  readonly color = input.required<string>();
  readonly logoUrl = input<string | null>(null);

  protected readonly textColor = computed(() => onColor(this.color()));
}
