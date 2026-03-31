export type CleanerStatusKey =
  | 'active'
  | 'unknown'
  | 'closed'
  | 'standby'
  | 'invalid_401'
  | 'invalid_quota'
  | string;

export interface CleanerRow {
  name: string;
  account: string;
  status_key: CleanerStatusKey;
  status: string;
  usage: string;
  error: string;
  disabled: boolean;
  standby: boolean;
}

export interface CleanerSummary {
  total: number;
  active: number;
  unknown: number;
  closed: number;
  standby: number;
  invalid_401: number;
  invalid_quota: number;
}

export interface CleanerAutoState {
  running: boolean;
  status: string;
  last_summary?: Record<string, unknown>;
}

export interface CleanerConfig {
  base_url: string;
  token: string;
  target_type: string;
  provider: string;
  workers: number;
  quota_workers: number;
  delete_workers: number;
  close_workers: number;
  enable_workers: number;
  timeout: number;
  retries: number;
  weekly_quota_threshold: number;
  primary_quota_threshold: number;
  chatgpt_account_id: string;
  auto_check_interval_minutes: number;
  auto_401_action: string;
  auto_quota_action: string;
  auto_allow_closed_scan: boolean;
  auto_keep_active_count: number;
}

export interface CleanerState {
  rows: CleanerRow[];
  summary: CleanerSummary;
  auto: CleanerAutoState;
  config: CleanerConfig;
}

export interface CleanerAuthState {
  ok: boolean;
  enabled: boolean;
  authenticated: boolean;
  config_error: string;
}

export interface CleanerProgress {
  op: string;
  op_label: string;
  running: boolean;
  total: number;
  done: number;
  success: number;
  failed: number;
  last_name: string;
  last_error: string;
  message: string;
  started_at: number;
  updated_at: number;
  ended_at: number;
  eta_seconds: number;
  phase: string;
  phase_index: number;
  phase_total: number;
  extra: Record<string, string | number | boolean | null>;
}

export interface CleanerStateResponse {
  ok: boolean;
  state: CleanerState;
}

export interface CleanerProgressResponse {
  ok: boolean;
  progress: CleanerProgress;
}

export type CleanerAction =
  | 'refresh'
  | 'check_401'
  | 'check_quota'
  | 'check_all'
  | 'close'
  | 'recover_closed'
  | 'add_standby'
  | 'remove_standby'
  | 'delete'
  | 'delete_invalid_401'
  | 'auto_start'
  | 'auto_stop'
  | 'state';

export interface CleanerRunPayload {
  action: CleanerAction;
  config?: Partial<CleanerConfig>;
  selected_names?: string[];
}

export interface CleanerRunResponse {
  ok: boolean;
  message: string;
  state: CleanerState;
  data?: Record<string, unknown>;
}
