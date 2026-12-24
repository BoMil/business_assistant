import { Routes } from '@angular/router';

export default [{ path: '', loadComponent: () => import('./pages/login-page') }] satisfies Routes;
