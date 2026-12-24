import { httpResource } from '@angular/common/http';
import { computed, inject, Injectable } from '@angular/core';
import { TenantDetail } from 'shared/api';
import { API_BASE_URL } from 'shared/core';
import { AuthService } from '../auth/auth.service';

/**
 * The signed-in user's tenant (`GET /identity/tenants/me`), one request shared by the layout and the pages.
 * Keyed on the token's tenant: signed out it is idle and empty, and signing in to another tenant fetches that one.
 */
@Injectable({ providedIn: 'root' })
export class CurrentTenant {
  private readonly url = `${inject(API_BASE_URL)}/identity/tenants/me`;
  private readonly auth = inject(AuthService);
  private readonly tenantId = computed(() => this.auth.user()?.tenantId);

  // A new request object per tenant id, so a change of tenant refetches even though the URL stays the same.
  readonly resource = httpResource<TenantDetail>(() =>
    this.tenantId() ? { url: this.url } : undefined,
  );
}
