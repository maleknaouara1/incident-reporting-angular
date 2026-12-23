import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { API_BASE_URL } from '../config/api.config';
import { ApiResponse } from '../models/api-response.model';
import { RegulatoryCaseDto, RegulatoryStep } from '../models/regulatory.model';

@Injectable({ providedIn: 'root' })
export class RegulatoryService {
  private http = inject(HttpClient);

  private url(incidentId: string): string {
    return `${API_BASE_URL}/api/incidents/${incidentId}/regulatory`;
  }

  get(incidentId: string): Observable<ApiResponse<RegulatoryCaseDto>> {
    return this.http.get<ApiResponse<RegulatoryCaseDto>>(this.url(incidentId));
  }

  getOpen(): Observable<ApiResponse<RegulatoryCaseDto[]>> {
    return this.http.get<ApiResponse<RegulatoryCaseDto[]>>(`${API_BASE_URL}/api/regulatory/open`);
  }

  declare(incidentId: string, reason: string, awareAtUtc: string | null): Observable<ApiResponse<RegulatoryCaseDto>> {
    return this.http.post<ApiResponse<RegulatoryCaseDto>>(this.url(incidentId), { reason, awareAtUtc });
  }

  recordStep(incidentId: string, step: RegulatoryStep, reference: string | null, sentAtUtc: string | null): Observable<ApiResponse<RegulatoryCaseDto>> {
    return this.http.post<ApiResponse<RegulatoryCaseDto>>(`${this.url(incidentId)}/steps`, { step, reference, sentAtUtc });
  }

  // Admin only
  withdraw(incidentId: string, reason: string): Observable<ApiResponse<RegulatoryCaseDto>> {
    return this.http.post<ApiResponse<RegulatoryCaseDto>>(`${this.url(incidentId)}/withdraw`, { reason });
  }
}
