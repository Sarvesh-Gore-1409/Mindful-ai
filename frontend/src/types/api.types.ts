export interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
  timestamp: string;
}

export interface BackendHealthData {
  application: string;
  service: string;
  status: string;
  version: string;
}

export interface ApiError {
  status?: number;
  message: string;
  code?: string;
}
