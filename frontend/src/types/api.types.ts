export interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T | null;
  timestamp: string;
  requestId: string;
  errorCode?: string;
}

export interface ApiResult<T> {
  body: ApiResponse<T> & { data: T };
  httpStatus: number;
  durationMs: number;
}
