import { HttpClient, httpResource } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { API_BASE_URL } from 'shared/core';
import { AddTenantUserRequest, TenantDetail, TenantSummary, TenantUser } from 'shared/api';
import {
  FirebaseConfigRequest,
  RegisterTenantRequest,
  RegisterTenantResult,
  UpdateTenantRequest,
} from './tenant.models';

/** Identity `/tenants` endpoints (super-admin). Resource factories must be called in an injection context. */
@Injectable({ providedIn: 'root' })
export class TenantsApi {
  private readonly http = inject(HttpClient);
  private readonly url = `${inject(API_BASE_URL)}/identity/tenants`;

  listResource() {
    return httpResource<TenantSummary[]>(() => this.url);
  }

  detailResource(id: () => string) {
    return httpResource<TenantDetail>(() => `${this.url}/${id()}`);
  }

  usersResource(id: () => string) {
    return httpResource<TenantUser[]>(() => `${this.url}/${id()}/users`);
  }

  register(body: RegisterTenantRequest) {
    return this.http.post<RegisterTenantResult>(`${this.url}/register`, body);
  }

  update(id: string, body: UpdateTenantRequest) {
    return this.http.put<void>(`${this.url}/${id}`, body);
  }

  setActive(id: string, active: boolean) {
    return this.http.post<void>(`${this.url}/${id}/${active ? 'activate' : 'deactivate'}`, null);
  }

  addUser(id: string, body: AddTenantUserRequest) {
    return this.http.post<string>(`${this.url}/${id}/users`, body);
  }

  setFirebaseConfig(slug: string, body: FirebaseConfigRequest) {
    return this.http.put<void>(`${this.url}/${slug}/firebase-config`, body);
  }
}
