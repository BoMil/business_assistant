import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** User photo, or the initials on a primary tint when there is none. Size via `--avatar-size` (default 32px). */
@Component({
  selector: 'lib-user-avatar',
  template: `@if (imgUrl(); as img) {
      <img [src]="img" alt="" />
    } @else {
      <span>{{ firstName().charAt(0) }}{{ lastName().charAt(0) }}</span>
    }`,
  styles: `
    :host {
      display: inline-flex;
      flex: none;
      width: var(--avatar-size, 32px);
      height: var(--avatar-size, 32px);
      border-radius: 50%;
      overflow: hidden;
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
      background: color-mix(in srgb, var(--ba-primary) 14%, var(--ba-surface));
      color: var(--ba-primary);
      font-size: calc(var(--avatar-size, 32px) * 0.38);
      font-weight: var(--ba-weight-semibold);
      text-transform: uppercase;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UserAvatar {
  readonly firstName = input.required<string>();
  readonly lastName = input.required<string>();
  readonly imgUrl = input<string | null>(null);
}
