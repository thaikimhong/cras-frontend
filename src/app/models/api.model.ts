export interface ApiResponse<T> {
  success: boolean;
  message: string;
  data?: T;
}
export interface Paginated<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
}
export interface NamedRef {
  id: number;
  name: string;
}
