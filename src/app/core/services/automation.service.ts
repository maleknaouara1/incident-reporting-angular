import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { API_BASE_URL } from '../config/api.config';
import { ApiResponse } from '../models/api-response.model';
import { AutomationStatusDto } from '../models/automation.model';

// Admin only: health of the n8n automation (events sent, failures, test)
@Injectable({ providedIn: 'root' })
export class AutomationService {
  private http = inject(HttpClient);
  private readonly baseUrl = `${API_BASE_URL}/api/automation`;

  getStatus(): Observable<ApiResponse<AutomationStatusDto>> {
    return this.http.get<ApiResponse<AutomationStatusDto>>(`${this.baseUrl}/status`);
  }

  retry(eventId: string): Observable<ApiResponse<boolean>> {
    return this.http.post<ApiResponse<boolean>>(`${this.baseUrl}/events/${eventId}/retry`, {});
  }

  sendTest(): Observable<ApiResponse<boolean>> {
    return this.http.post<ApiResponse<boolean>>(`${this.baseUrl}/test`, {});
  }
}
