/** Envelope every backend endpoint responds with (`success()` / `failure()` in the API). */
export interface ApiResponse<T> {
  success: boolean;
  message: string;
  data?: T;
}

/** Shape of paginated list payloads, e.g. GET /users. */
export interface Paginated<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
}

/** Minimal `{ id, name }` reference the API embeds for related records. */
export interface NamedRef {
  id: number;
  name: string;
}
