import { Routes } from '@angular/router';

export default [
  { path: '', loadComponent: () => import('./pages/tenants-list-page') },
  { path: 'new', loadComponent: () => import('./pages/tenant-create-page') },
  { path: ':id', loadComponent: () => import('./pages/tenant-detail-page') },
] satisfies Routes;
