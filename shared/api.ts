// Types only: the Angular bundle imports this file, so anything placed here can reach the browser.

export interface PublicExercise {
  id: string;
  subjectId: string;
  subjectName: string;
  title: string;
  instructions: string;
}

export type StudentAction =
  { action: 'answer'; sessionId: string; answer: string } | { action: 'help'; sessionId: string };

/** `inappropriate`: the text was refused before any check, and the session did not change. */
export type AnswerStatus = 'correct' | 'partial' | 'incorrect' | 'unclear' | 'inappropriate';

export interface AssistantResponse {
  /** null after a help click */
  status: AnswerStatus | null;
  message: string;
  /** 0 to 3 */
  helpLevel: number;
}

export interface HealthResponse {
  status: 'ok';
  /** false when no key is set */
  llm: boolean;
}

export type ErrorCode =
  | 'bad_request'
  | 'exercise_not_found'
  | 'exercise_solved'
  | 'assistant_unavailable'
  | 'not_found'
  | 'server_error';

export interface ErrorResponse {
  error: ErrorCode;
}
