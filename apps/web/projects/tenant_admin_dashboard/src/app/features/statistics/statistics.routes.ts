import { Routes } from '@angular/router';

export default [
  { path: '', loadComponent: () => import('./pages/statistics-page') },
] satisfies Routes;
