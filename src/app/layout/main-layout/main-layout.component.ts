import { Component, OnDestroy, OnInit, inject, ChangeDetectionStrategy } from '@angular/core';
import { AsyncPipe } from '@angular/common';
import { RouterOutlet, RouterLink, RouterLinkActive, Router } from '@angular/router';
import { AuthService, UserRole } from '../../core/services/auth.service';
import { LiveUpdatesService } from '../../core/services/live-updates.service';
import { PrivacyService, saveFile } from '../../core/services/privacy.service';


@Component({
    selector: 'app-main-layout',
    imports: [AsyncPipe, RouterOutlet, RouterLink, RouterLinkActive],
    templateUrl: './main-layout.component.html',
    changeDetection: ChangeDetectionStrategy.Eager,
    styleUrl: './main-layout.component.scss'
})
export class MainLayoutComponent implements OnInit, OnDestroy {
  private authService = inject(AuthService);
  private router = inject(Router);
  private live = inject(LiveUpdatesService);
  private privacy = inject(PrivacyService);

  readonly isLive$ = this.live.connected$;
  exportError = '';

  readonly roleLabel = UserRole[this.authService.getRole() ?? UserRole.Reporter];
  readonly userName = this.authService.getCurrentUser()?.fullName ?? '';
  readonly isAdmin = this.authService.hasRole(UserRole.Admin);
  readonly isStaff = this.authService.isStaff();

  ngOnInit(): void {
    void this.live.start();
  }

  ngOnDestroy(): void {
    this.live.stop();
  }

  // GDPR: everyone can take away what the application holds about them
  downloadMyData(): void {
    this.exportError = '';
    this.privacy.exportMine().subscribe({
      next: file => saveFile(file, 'my-data.json'),
      error: () => (this.exportError = 'Your data could not be downloaded.')
    });
  }

  onLogout(): void {
    this.authService.logout();
    this.router.navigate(['/login']);
  }
}
