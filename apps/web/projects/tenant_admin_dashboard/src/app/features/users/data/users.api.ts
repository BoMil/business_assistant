import { HttpClient, httpResource } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { AddTenantUserRequest, TenantUser, UserRole } from 'shared/api';
import { API_BASE_URL } from 'shared/core';

/** Identity `/users` endpoints for the caller's tenant. Resource factories must be called in an injection context. */
@Injectable({ providedIn: 'root' })
export class UsersApi {
  private readonly http = inject(HttpClient);
  private readonly url = `${inject(API_BASE_URL)}/identity/users`;

  listResource() {
    return httpResource<TenantUser[]>(() => this.url);
  }

  detailResource(id: () => string) {
    return httpResource<TenantUser>(() => `${this.url}/${id()}`);
  }

  add(body: AddTenantUserRequest) {
    return this.http.post<string>(this.url, body);
  }

  setActive(id: string, active: boolean) {
    return this.http.post<void>(`${this.url}/${id}/${active ? 'activate' : 'deactivate'}`, null);
  }

  changeRole(id: string, role: UserRole) {
    return this.http.put<void>(`${this.url}/${id}/role`, { role });
  }
}
