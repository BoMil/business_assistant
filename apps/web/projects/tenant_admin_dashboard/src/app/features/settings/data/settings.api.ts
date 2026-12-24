import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { API_BASE_URL } from 'shared/core';
import { UpdateMyTenantRequest } from './settings';

/** Identity `PUT /tenants/me`; the tenant itself is read through `CurrentTenant`. */
@Injectable({ providedIn: 'root' })
export class SettingsApi {
  private readonly http = inject(HttpClient);
  private readonly url = `${inject(API_BASE_URL)}/identity/tenants/me`;

  update(body: UpdateMyTenantRequest) {
    return this.http.put<void>(this.url, body);
  }
}
