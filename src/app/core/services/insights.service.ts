import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { API_BASE_URL } from '../config/api.config';
import { ApiResponse } from '../models/api-response.model';
import { IncidentDto } from '../models/incident.model';
import { RelatedIncidentsDto, TrendsDto, WatchDto } from '../models/insights.model';

// Staff only: trends, outside events, major incidents
@Injectable({ providedIn: 'root' })
export class InsightsService {
  private http = inject(HttpClient);

  getTrends(days: number): Observable<ApiResponse<TrendsDto>> {
    return this.http.get<ApiResponse<TrendsDto>>(`${API_BASE_URL}/api/insights/trends`, { params: new HttpParams().set('days', days) });
  }

  getWatch(): Observable<ApiResponse<WatchDto>> {
    return this.http.get<ApiResponse<WatchDto>>(`${API_BASE_URL}/api/insights/watch`);
  }

  getRelated(incidentId: string): Observable<ApiResponse<RelatedIncidentsDto>> {
    return this.http.get<ApiResponse<RelatedIncidentsDto>>(`${API_BASE_URL}/api/incidents/${incidentId}/related`);
  }

  detach(incidentId: string): Observable<ApiResponse<IncidentDto>> {
    return this.http.post<ApiResponse<IncidentDto>>(`${API_BASE_URL}/api/incidents/${incidentId}/detach`, {});
  }
}
