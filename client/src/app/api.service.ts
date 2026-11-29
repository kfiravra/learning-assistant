import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type { Observable } from 'rxjs';
import type {
  AssistantResponse,
  HealthResponse,
  PublicExercise,
  StudentAction,
} from '../../../shared/api';

// The one place that talks to the server: a component calls this service, never HttpClient.
@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly http = inject(HttpClient);

  getHealth(): Observable<HealthResponse> {
    return this.http.get<HealthResponse>('/api/health');
  }

  getExercises(): Observable<PublicExercise[]> {
    return this.http.get<PublicExercise[]>('/api/exercises');
  }

  sendStudentAction(
    exerciseId: string,
    studentAction: StudentAction,
  ): Observable<AssistantResponse> {
    // The id comes from the address bar, so it is encoded before it becomes part of a path.
    return this.http.post<AssistantResponse>(
      `/api/exercises/${encodeURIComponent(exerciseId)}/actions`,
      studentAction,
    );
  }
}
