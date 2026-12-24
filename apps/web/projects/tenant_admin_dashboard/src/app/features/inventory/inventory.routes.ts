import { Routes } from '@angular/router';

export default [
  {
    path: '',
    loadComponent: () => import('./pages/inventory-page'),
    children: [
      { path: '', loadComponent: () => import('./pages/products-page') },
      { path: 'categories', loadComponent: () => import('./pages/categories-page') },
    ],
  },
] satisfies Routes;
