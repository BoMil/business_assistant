import { Routes } from '@angular/router';

export default [
  { path: '', loadComponent: () => import('./pages/clients-list-page') },
  { path: ':id', loadComponent: () => import('./pages/client-detail-page') },
] satisfies Routes;
