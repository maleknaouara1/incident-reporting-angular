import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { API_BASE_URL } from '../config/api.config';
import { ApiResponse } from '../models/api-response.model';
import {
  AiQualityReportDto,
  KnowledgeArticleDto,
  KnowledgeResultDto,
  SaveKnowledgeArticleRequest
} from '../models/knowledge.model';

@Injectable({ providedIn: 'root' })
export class KnowledgeService {
  private http = inject(HttpClient);
  private readonly baseUrl = `${API_BASE_URL}/api/knowledge`;

  // Search by meaning; the API only returns what the signed-in user may see
  search(query: string, maxResults = 5): Observable<ApiResponse<KnowledgeResultDto[]>> {
    return this.http.post<ApiResponse<KnowledgeResultDto[]>>(`${this.baseUrl}/search`, { query, maxResults });
  }

  getArticles(): Observable<ApiResponse<KnowledgeArticleDto[]>> {
    return this.http.get<ApiResponse<KnowledgeArticleDto[]>>(`${this.baseUrl}/articles`);
  }

  getArticle(id: string): Observable<ApiResponse<KnowledgeArticleDto>> {
    return this.http.get<ApiResponse<KnowledgeArticleDto>>(`${this.baseUrl}/articles/${id}`);
  }

  createArticle(request: SaveKnowledgeArticleRequest): Observable<ApiResponse<KnowledgeArticleDto>> {
    return this.http.post<ApiResponse<KnowledgeArticleDto>>(`${this.baseUrl}/articles`, request);
  }

  updateArticle(id: string, request: SaveKnowledgeArticleRequest): Observable<ApiResponse<KnowledgeArticleDto>> {
    return this.http.put<ApiResponse<KnowledgeArticleDto>>(`${this.baseUrl}/articles/${id}`, request);
  }

  deleteArticle(id: string): Observable<ApiResponse<boolean>> {
    return this.http.delete<ApiResponse<boolean>>(`${this.baseUrl}/articles/${id}`);
  }

  // Admin only
  reindex(): Observable<ApiResponse<number>> {
    return this.http.post<ApiResponse<number>>(`${this.baseUrl}/reindex`, {});
  }

  // Admin only
  getAiQuality(days = 30): Observable<ApiResponse<AiQualityReportDto>> {
    return this.http.get<ApiResponse<AiQualityReportDto>>(`${API_BASE_URL}/api/ai/quality`, {
      params: new HttpParams().set('days', days)
    });
  }
}
