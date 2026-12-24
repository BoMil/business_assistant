import { Routes } from '@angular/router';
import { portalGuard } from './core/auth/portal.guard';

export const routes: Routes = [
  { path: 'login', loadChildren: () => import('./features/auth/auth.routes') },
  {
    path: '',
    loadComponent: () => import('./layout/layout'),
    canActivate: [portalGuard],
    // Also on every navigation inside the portal, so a role lost on refresh is caught.
    canActivateChild: [portalGuard],
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'statistics' },
      { path: 'statistics', loadChildren: () => import('./features/statistics/statistics.routes') },
      { path: 'users', loadChildren: () => import('./features/users/users.routes') },
      { path: 'inventory', loadChildren: () => import('./features/inventory/inventory.routes') },
      { path: 'clients', loadChildren: () => import('./features/clients/clients.routes') },
      { path: 'events', loadChildren: () => import('./features/events/events.routes') },
      { path: 'settings', loadChildren: () => import('./features/settings/settings.routes') },
    ],
  },
  { path: '**', redirectTo: '' },
];
