import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { API_BASE_URL } from '../config/api.config';
import { ApiResponse } from '../models/api-response.model';

export interface RetentionReport {
  retentionMonths: number;
  cutoffUtc: string | null;
  incidents: number;
  files: number;
}

export interface ErasureResult {
  incidentsMasked: number;
  commentsMasked: number;
  filesDeleted: number;
}

@Injectable({ providedIn: 'root' })
export class PrivacyService {
  private http = inject(HttpClient);
  private readonly baseUrl = `${API_BASE_URL}/api/privacy`;

  exportMine(): Observable<Blob> {
    return this.http.get(`${this.baseUrl}/me/export`, { responseType: 'blob' });
  }

  // The rest is Admin only
  exportUser(userId: string): Observable<Blob> {
    return this.http.get(`${this.baseUrl}/users/${userId}/export`, { responseType: 'blob' });
  }

  erase(userId: string, confirmEmail: string): Observable<ApiResponse<ErasureResult>> {
    return this.http.post<ApiResponse<ErasureResult>>(`${this.baseUrl}/users/${userId}/erase`, { confirmEmail });
  }

  // Without months: the period configured on the server. Counts only, nothing is changed.
  previewRetention(months?: number): Observable<ApiResponse<RetentionReport>> {
    return this.http.get<ApiResponse<RetentionReport>>(`${this.baseUrl}/retention`, { params: months ? { months } : {} });
  }
}

export function saveFile(file: Blob, name: string): void {
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1_000);
}
