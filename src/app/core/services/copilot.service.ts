import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { API_BASE_URL } from '../config/api.config';
import { ApiResponse } from '../models/api-response.model';
import { CopilotMessage, CopilotReply, Draft } from '../models/copilot.model';

// Staff only. The copilot proposes; posting or saving always goes through the normal actions
@Injectable({ providedIn: 'root' })
export class CopilotService {
  private http = inject(HttpClient);
  private readonly baseUrl = `${API_BASE_URL}/api/incidents`;

  ask(incidentId: string, messages: CopilotMessage[]): Observable<ApiResponse<CopilotReply>> {
    return this.http.post<ApiResponse<CopilotReply>>(`${this.baseUrl}/${incidentId}/copilot`, { messages });
  }

  draftReply(incidentId: string): Observable<ApiResponse<Draft>> {
    return this.http.post<ApiResponse<Draft>>(`${this.baseUrl}/${incidentId}/drafts/reply`, {});
  }

  draftPostmortem(incidentId: string): Observable<ApiResponse<Draft>> {
    return this.http.post<ApiResponse<Draft>>(`${this.baseUrl}/${incidentId}/drafts/postmortem`, {});
  }
}
