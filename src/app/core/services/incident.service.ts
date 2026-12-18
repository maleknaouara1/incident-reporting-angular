import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { API_BASE_URL } from '../config/api.config';
import { ApiResponse, PagedResult } from '../models/api-response.model';
import {
  IncidentDto,
  IncidentHistoryDto,
  CreateIncidentRequest,
  IncidentQuery,
  IncidentStatus,
  ReclassifyIncidentRequest
} from '../models/incident.model';
import { KnowledgeResultDto, ResolutionSuggestionDto } from '../models/knowledge.model';

@Injectable({
  providedIn: 'root'
})
export class IncidentService {
  private http = inject(HttpClient);
  private readonly baseUrl = `${API_BASE_URL}/api/incidents`;

  // The API pages results (max 100 per page); Reporters only receive their own incidents.
  getAll(query: IncidentQuery = {}): Observable<ApiResponse<PagedResult<IncidentDto>>> {
    let params = new HttpParams();
    for (const [key, value] of Object.entries(query)) {
      if (value !== null && value !== undefined && value !== '') {
        params = params.set(key, value);
      }
    }
    return this.http.get<ApiResponse<PagedResult<IncidentDto>>>(this.baseUrl, { params });
  }

  getById(id: string): Observable<ApiResponse<IncidentDto>> {
    return this.http.get<ApiResponse<IncidentDto>>(`${this.baseUrl}/${id}`);
  }

  getTimeline(id: string): Observable<ApiResponse<IncidentHistoryDto[]>> {
    return this.http.get<ApiResponse<IncidentHistoryDto[]>>(`${this.baseUrl}/${id}/timeline`);
  }

  create(request: CreateIncidentRequest): Observable<ApiResponse<IncidentDto>> {
    return this.http.post<ApiResponse<IncidentDto>>(this.baseUrl, request);
  }

  // Staff only: assigning also moves the incident to "Assigned"
  assign(id: string, assignedToUserId: string): Observable<ApiResponse<IncidentDto>> {
    return this.http.put<ApiResponse<IncidentDto>>(`${this.baseUrl}/${id}/assign`, { assignedToUserId });
  }

  // Staff only: the API accepts New→Assigned→InProgress→Resolved→Closed, one step at a time
  // Resolution notes are kept when moving to Resolved and feed the knowledge base
  updateStatus(id: string, status: IncidentStatus, resolutionNotes?: string): Observable<ApiResponse<IncidentDto>> {
    const body = resolutionNotes ? { status, resolutionNotes } : { status };
    return this.http.put<ApiResponse<IncidentDto>>(`${this.baseUrl}/${id}/status`, body);
  }

  // Staff only: corrections are also recorded to measure the AI triage
  reclassify(id: string, request: ReclassifyIncidentRequest): Observable<ApiResponse<IncidentDto>> {
    return this.http.put<ApiResponse<IncidentDto>>(`${this.baseUrl}/${id}/classification`, request);
  }

  // Past incidents about the same problem (Reporters only get their own)
  getSimilar(id: string, maxResults = 5): Observable<ApiResponse<KnowledgeResultDto[]>> {
    return this.http.get<ApiResponse<KnowledgeResultDto[]>>(`${this.baseUrl}/${id}/similar`, {
      params: new HttpParams().set('maxResults', maxResults)
    });
  }

  // Staff only: a resolution proposed from solved incidents and articles, with its sources
  getSuggestion(id: string): Observable<ApiResponse<ResolutionSuggestionDto>> {
    return this.http.get<ApiResponse<ResolutionSuggestionDto>>(`${this.baseUrl}/${id}/suggestion`);
  }

  sendSuggestionFeedback(id: string, decisionId: string, helpful: boolean): Observable<ApiResponse<boolean>> {
    return this.http.post<ApiResponse<boolean>>(`${this.baseUrl}/${id}/suggestion/feedback`, { decisionId, helpful });
  }

  // Staff only; the API records the signed-in user as the author
  addComment(id: string, message: string): Observable<ApiResponse<IncidentDto>> {
    return this.http.post<ApiResponse<IncidentDto>>(`${this.baseUrl}/${id}/comments`, { message });
  }
}
