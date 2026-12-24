import { Injectable, OnDestroy, inject } from '@angular/core';
import { BehaviorSubject, Observable, Subject, firstValueFrom } from 'rxjs';
import type { HubConnection } from '@microsoft/signalr';
import { API_BASE_URL } from '../config/api.config';
import { AuthService } from './auth.service';

export interface IncidentChange {
  id: string;
  isNew: boolean;
}

const RETRY_MS = 15_000;

// The API says which incident changed (only its id); pages then reload it through the normal API,
// where access rights are checked. Without a connection the pages work as before, by reloading.
@Injectable({ providedIn: 'root' })
export class LiveUpdatesService implements OnDestroy {
  private auth = inject(AuthService);

  private readonly changes = new Subject<IncidentChange>();
  private readonly connected = new BehaviorSubject(false);
  private connection: HubConnection | null = null;
  private retryTimer: ReturnType<typeof setTimeout> | null = null;
  private active = false;

  readonly incidentChanged$: Observable<IncidentChange> = this.changes.asObservable();
  readonly connected$: Observable<boolean> = this.connected.asObservable();

  async start(): Promise<void> {
    if (this.active) {
      return;
    }
    this.active = true;
    // Loaded on demand: login and register pages do not pay for it
    const { HubConnectionBuilder, LogLevel } = await import('@microsoft/signalr');
    if (!this.active) {
      return;
    }
    const connection = new HubConnectionBuilder()
      .withUrl(`${API_BASE_URL}/api/hubs/incidents`, { accessTokenFactory: () => this.token() })
      .configureLogging(LogLevel.None)
      .build();
    connection.on('incidentChanged', (change: IncidentChange) => this.changes.next(change));
    // Also happens when the access token expires: the next connection uses a fresh one
    connection.onclose(() => {
      if (this.connection === connection) {
        this.connected.next(false);
        this.scheduleRetry(1_000);
      }
    });
    this.connection = connection;
    await this.connect();
  }

  stop(): void {
    this.active = false;
    if (this.retryTimer) {
      clearTimeout(this.retryTimer);
      this.retryTimer = null;
    }
    const connection = this.connection;
    this.connection = null;
    this.connected.next(false);
    connection?.stop().catch(() => {});
  }

  ngOnDestroy(): void {
    this.stop();
  }

  private async connect(): Promise<void> {
    const connection = this.connection;
    if (!connection) {
      return;
    }
    try {
      await connection.start();
      if (this.connection === connection) {
        this.connected.next(true);
      }
    } catch {
      this.scheduleRetry(RETRY_MS);
    }
  }

  private scheduleRetry(delay: number): void {
    if (!this.active || this.retryTimer) {
      return;
    }
    this.retryTimer = setTimeout(() => {
      this.retryTimer = null;
      if (this.auth.isAuthenticated()) {
        void this.connect();
      }
    }, delay);
  }

  private async token(): Promise<string> {
    return this.auth.isAccessTokenExpired()
      ? firstValueFrom(this.auth.refreshAccessToken())
      : this.auth.getToken() ?? '';
  }
}
