import { Routes } from '@angular/router';

export default [
  { path: '', loadComponent: () => import('./pages/events-page') },
  { path: 'new', loadComponent: () => import('./pages/event-form-page') },
  { path: ':id', loadComponent: () => import('./pages/event-detail-page') },
  { path: ':id/edit', loadComponent: () => import('./pages/event-form-page') },
] satisfies Routes;
