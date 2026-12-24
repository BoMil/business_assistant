import { Routes } from '@angular/router';

export default [
  { path: '', loadComponent: () => import('./pages/users-list-page') },
  { path: ':id', loadComponent: () => import('./pages/user-detail-page') },
] satisfies Routes;
