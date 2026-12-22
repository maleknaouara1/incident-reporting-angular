import { Routes } from '@angular/router';
import { AuthLayoutComponent } from './layout/auth-layout/auth-layout.component';
import { MainLayoutComponent } from './layout/main-layout/main-layout.component';
import { LoginComponent } from './features/auth/login/login.component';
import { RegisterComponent } from './features/auth/register/register.component';
import { DashboardComponent } from './features/dashboard/dashboard.component';
import { IncidentsComponent } from './features/incidents/incidents.component';
import { authGuard, guestGuard, roleGuard } from './core/guards/auth.guard';
import { UserRole } from './core/services/auth.service';

export const routes: Routes = [
  // Public auth routes (Login, Register) using AuthLayout
  {
    path: '',
    component: AuthLayoutComponent,
    children: [
      { path: '', redirectTo: 'login', pathMatch: 'full' },
      { path: 'login', component: LoginComponent, canActivate: [guestGuard] },
      { path: 'register', component: RegisterComponent, canActivate: [guestGuard] },
      {
        path: 'forgot-password',
        canActivate: [guestGuard],
        loadComponent: () => import('./features/auth/forgot-password/forgot-password.component')
          .then(m => m.ForgotPasswordComponent)
      },
      {
        path: 'reset-password',
        canActivate: [guestGuard],
        loadComponent: () => import('./features/auth/reset-password/reset-password.component')
          .then(m => m.ResetPasswordComponent)
      }
    ]
  },
  // Protected features (Dashboard, Incidents) using MainLayout & AuthGuard
  {
    path: '',
    component: MainLayoutComponent,
    canActivate: [authGuard],
    children: [
      { path: 'dashboard', component: DashboardComponent },
      { path: 'incidents', component: IncidentsComponent },
      {
        path: 'incidents/create',
        loadComponent: () => import('./features/incidents/incident-create/incident-create.component')
          .then(m => m.IncidentCreateComponent)
      },
      {
        path: 'admin/users',
        canActivate: [roleGuard(UserRole.Admin)],
        loadComponent: () => import('./features/admin/users/users.component')
          .then(m => m.UsersComponent)
      },
      {
        path: 'knowledge',
        loadComponent: () => import('./features/knowledge/knowledge-list/knowledge-list.component')
          .then(m => m.KnowledgeListComponent)
      },
      {
        path: 'knowledge/new',
        canActivate: [roleGuard(UserRole.Admin, UserRole.Engineer)],
        loadComponent: () => import('./features/knowledge/knowledge-article/knowledge-article.component')
          .then(m => m.KnowledgeArticleComponent)
      },
      {
        path: 'knowledge/:id',
        loadComponent: () => import('./features/knowledge/knowledge-article/knowledge-article.component')
          .then(m => m.KnowledgeArticleComponent)
      },
      {
        path: 'insights',
        canActivate: [roleGuard(UserRole.Admin, UserRole.Engineer)],
        loadComponent: () => import('./features/insights/insights.component')
          .then(m => m.InsightsComponent)
      },
      {
        path: 'admin/automation',
        canActivate: [roleGuard(UserRole.Admin)],
        loadComponent: () => import('./features/admin/automation/automation.component')
          .then(m => m.AutomationComponent)
      },
      {
        path: 'admin/ai',
        canActivate: [roleGuard(UserRole.Admin)],
        loadComponent: () => import('./features/admin/ai-quality/ai-quality.component')
          .then(m => m.AiQualityComponent)
      },
      {
        path: 'incidents/:id',
        loadComponent: () => import('./features/incidents/incident-details/incident-details.component')
          .then(m => m.IncidentDetailsComponent)
      }
    ]
  },
  // Fallback redirection
  { path: '**', redirectTo: 'dashboard' }
];
