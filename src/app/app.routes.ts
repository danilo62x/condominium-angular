import { Routes } from '@angular/router';
import { authGuard } from './core/guards/auth.guard';

export const routes: Routes = [
  // Autenticação (layout em branco) — casada antes dos shells de layout
  {
    path: 'login',
    loadComponent: () => import('./pages/public/login.component').then((m) => m.LoginPageComponent),
  },
  {
    path: 'registro',
    loadComponent: () => import('./pages/public/register.component').then((m) => m.RegisterPageComponent),
  },

  // Administração (guardada, layout com sidebar)
  {
    path: 'app',
    canActivate: [authGuard],
    loadComponent: () => import('./components/layout/app-layout.component').then((m) => m.AppLayoutComponent),
    children: [
      {
        path: '',
        pathMatch: 'full',
        loadComponent: () => import('./pages/app/dashboard.component').then((m) => m.DashboardPageComponent),
      },
      {
        path: 'unidades',
        loadComponent: () => import('./pages/app/units.component').then((m) => m.UnitsPageComponent),
      },
      {
        path: 'unidades/:id',
        loadComponent: () => import('./pages/app/unit-detail.component').then((m) => m.UnitDetailPageComponent),
      },
      {
        path: 'cotas',
        loadComponent: () => import('./pages/app/dues.component').then((m) => m.DuesPageComponent),
      },
      {
        path: 'reservas',
        loadComponent: () => import('./pages/app/bookings.component').then((m) => m.BookingsPageComponent),
      },
      {
        path: 'assembleias',
        loadComponent: () => import('./pages/app/assemblies.component').then((m) => m.AssembliesPageComponent),
      },
      {
        path: 'ocorrencias',
        loadComponent: () => import('./pages/app/tickets.component').then((m) => m.TicketsPageComponent),
      },
      {
        path: 'prestacao',
        loadComponent: () => import('./pages/app/ledger.component').then((m) => m.LedgerPageComponent),
      },
      {
        path: 'configuracoes',
        loadComponent: () => import('./pages/app/settings.component').then((m) => m.SettingsPageComponent),
      },
    ],
  },

  // Site público — a página do condomínio
  {
    path: '',
    loadComponent: () => import('./components/layout/public-layout.component').then((m) => m.PublicLayoutComponent),
    children: [
      {
        path: '',
        pathMatch: 'full',
        loadComponent: () => import('./pages/public/home.component').then((m) => m.HomePageComponent),
      },
      {
        path: 'areas',
        loadComponent: () => import('./pages/public/areas.component').then((m) => m.AreasPageComponent),
      },
      {
        path: 'avisos',
        loadComponent: () => import('./pages/public/notices.component').then((m) => m.NoticesPageComponent),
      },
      {
        path: 'documentos',
        loadComponent: () => import('./pages/public/documents.component').then((m) => m.DocumentsPageComponent),
      },
      {
        path: 'contato',
        loadComponent: () => import('./pages/public/contact.component').then((m) => m.ContactPageComponent),
      },
    ],
  },

  // 404
  {
    path: '**',
    loadComponent: () => import('./pages/app/not-found.component').then((m) => m.NotFoundPageComponent),
  },
];
