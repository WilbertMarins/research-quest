export type DocumentStatus = "pending" | "processing" | "completed" | "failed";

export interface DocumentResponse {
  id: string;
  filename: string;
  mime_type: string;
  size_bytes: number;
  status: DocumentStatus;
  error_code: string | null;
  chunk_count: number;
  created: boolean;
  created_at: string;
}

export interface DocumentListResponse {
  items: DocumentResponse[];
  limit: number;
  offset: number;
  has_more: boolean;
}

export type TaskStatus =
  | "queued"
  | "running"
  | "waiting_for_tool"
  | "retrying"
  | "completed"
  | "failed";

export interface SourceReference {
  document_id: string;
  chunk_id: string;
  filename: string;
  excerpt: string;
}

export interface AgentResult {
  answer: string;
  sources: SourceReference[];
  insufficient_evidence: boolean;
}

export interface TaskResponse {
  id: string;
  question: string;
  status: TaskStatus;
  result: AgentResult | null;
  error_code: string | null;
  error_message: string | null;
  attempt_count: number;
  max_attempts: number;
  document_ids: string[];
  created_at: string;
  updated_at: string;
  started_at: string | null;
  finished_at: string | null;
}

export interface TaskListResponse {
  items: TaskResponse[];
  limit: number;
  offset: number;
  has_more: boolean;
}

interface ApiErrorPayload {
  detail?: {
    code?: string;
    message?: string;
  };
}

export class ApiClientError extends Error {
  constructor(
    message: string,
    readonly code: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "ApiClientError";
  }
}

const configuredApiUrl = process.env.NEXT_PUBLIC_API_URL;
const apiBaseUrl = configuredApiUrl
  ? configuredApiUrl.replace(/\/$/, "")
  : "http://localhost:8000";

async function apiRequest<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${apiBaseUrl}${path}`, init);
  const payload = (await response.json().catch(() => null)) as T | ApiErrorPayload | null;

  if (!response.ok) {
    const errorPayload = payload as ApiErrorPayload | null;
    throw new ApiClientError(
      errorPayload?.detail?.message ?? "Não foi possível concluir a solicitação.",
      errorPayload?.detail?.code ?? "request_failed",
      response.status,
    );
  }

  return payload as T;
}

export function uploadDocument(file: File): Promise<DocumentResponse> {
  const body = new FormData();
  body.append("file", file);
  return apiRequest<DocumentResponse>("/api/documents", {
    method: "POST",
    body,
  });
}

export function listDocuments(
  limit = 100,
  offset = 0,
): Promise<DocumentListResponse> {
  const query = new URLSearchParams({
    limit: String(limit),
    offset: String(offset),
  });
  return apiRequest<DocumentListResponse>(`/api/documents?${query}`);
}

export function createTask(
  question: string,
  documentIds: string[],
): Promise<TaskResponse> {
  return apiRequest<TaskResponse>("/api/tasks", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ question, document_ids: documentIds }),
  });
}

export function getTask(taskId: string): Promise<TaskResponse> {
  return apiRequest<TaskResponse>(`/api/tasks/${encodeURIComponent(taskId)}`);
}

export function listTasks(limit = 20, offset = 0): Promise<TaskListResponse> {
  const query = new URLSearchParams({
    limit: String(limit),
    offset: String(offset),
  });
  return apiRequest<TaskListResponse>(`/api/tasks?${query}`);
}
