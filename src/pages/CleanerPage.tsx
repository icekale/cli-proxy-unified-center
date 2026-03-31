import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useHeaderRefresh } from '@/hooks/useHeaderRefresh';
import { useAuthStore, useNotificationStore } from '@/stores';
import { cleanerApi } from '@/services/api';
import type {
  CleanerAction,
  CleanerAuthState,
  CleanerConfig,
  CleanerProgress,
  CleanerRow,
  CleanerState,
} from '@/types';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select, type SelectOption } from '@/components/ui/Select';
import { ToggleSwitch } from '@/components/ui/ToggleSwitch';
import { EmptyState } from '@/components/ui/EmptyState';
import {
  IconRefreshCw,
  IconSearch,
  IconShield,
} from '@/components/ui/icons';
import styles from './CleanerPage.module.scss';

const DEFAULT_CONFIG: CleanerConfig = {
  base_url: '',
  token: '',
  target_type: 'codex',
  provider: '',
  workers: 80,
  quota_workers: 50,
  delete_workers: 20,
  close_workers: 20,
  enable_workers: 20,
  timeout: 12,
  retries: 1,
  weekly_quota_threshold: 95,
  primary_quota_threshold: 95,
  chatgpt_account_id: '',
  auto_check_interval_minutes: 30,
  auto_401_action: 'delete',
  auto_quota_action: 'close',
  auto_allow_closed_scan: false,
  auto_keep_active_count: 0,
};

const EMPTY_AUTH_STATE: CleanerAuthState = {
  ok: true,
  enabled: false,
  authenticated: true,
  config_error: '',
};

const EMPTY_PROGRESS: CleanerProgress = {
  op: '',
  op_label: '',
  running: false,
  total: 0,
  done: 0,
  success: 0,
  failed: 0,
  last_name: '',
  last_error: '',
  message: '',
  started_at: 0,
  updated_at: 0,
  ended_at: 0,
  eta_seconds: -1,
  phase: '',
  phase_index: 0,
  phase_total: 0,
  extra: {},
};

const EMPTY_STATE: CleanerState = {
  rows: [],
  summary: {
    total: 0,
    active: 0,
    unknown: 0,
    closed: 0,
    standby: 0,
    invalid_401: 0,
    invalid_quota: 0,
  },
  auto: {
    running: false,
    status: '',
    last_summary: {},
  },
  config: DEFAULT_CONFIG,
};

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error || 'Unknown error');
}

function formatDuration(secondsValue: number): string {
  const seconds = Number.isFinite(secondsValue) ? Math.max(0, Math.round(secondsValue)) : 0;
  const minutes = Math.floor(seconds / 60);
  const remain = seconds % 60;
  if (minutes <= 0) return `${remain}s`;
  return `${minutes}m ${remain}s`;
}

function mergeConfig(stateConfig: Partial<CleanerConfig> | undefined, apiBase: string, managementKey: string) {
  return {
    ...DEFAULT_CONFIG,
    ...stateConfig,
    base_url: String(stateConfig?.base_url || apiBase || ''),
    token: String(stateConfig?.token || managementKey || ''),
    chatgpt_account_id: String(stateConfig?.chatgpt_account_id || ''),
    provider: String(stateConfig?.provider || ''),
    target_type: String(stateConfig?.target_type || DEFAULT_CONFIG.target_type),
  } satisfies CleanerConfig;
}

function isSelectionAction(action: CleanerAction) {
  return ['close', 'add_standby', 'remove_standby', 'delete'].includes(action);
}

export function CleanerPage() {
  const { t } = useTranslation();
  const apiBase = useAuthStore((state) => state.apiBase);
  const managementKey = useAuthStore((state) => state.managementKey);
  const { showNotification, showConfirmation } = useNotificationStore();

  const [authState, setAuthState] = useState<CleanerAuthState>(EMPTY_AUTH_STATE);
  const [state, setState] = useState<CleanerState>(EMPTY_STATE);
  const [progress, setProgress] = useState<CleanerProgress>(EMPTY_PROGRESS);
  const [config, setConfig] = useState<CleanerConfig>(DEFAULT_CONFIG);
  const [loading, setLoading] = useState(true);
  const [loadingAction, setLoadingAction] = useState<CleanerAction | ''>('');
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [loginUsername, setLoginUsername] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginLoading, setLoginLoading] = useState(false);

  const syncFromState = useCallback(
    (nextState: CleanerState) => {
      setState(nextState);
      setConfig(mergeConfig(nextState.config, apiBase, managementKey));
    },
    [apiBase, managementKey]
  );

  const loadState = useCallback(async () => {
    const data = await cleanerApi.getState();
    syncFromState(data.state);
    return data.state;
  }, [syncFromState]);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const auth = await cleanerApi.getAuthState();
      setAuthState(auth);
      if (auth.enabled && !auth.authenticated) {
        setLoading(false);
        return;
      }
      await loadState();
      try {
        const progressData = await cleanerApi.getProgress();
        setProgress(progressData.progress || EMPTY_PROGRESS);
      } catch {
        setProgress(EMPTY_PROGRESS);
      }
    } catch (err) {
      const message = getErrorMessage(err);
      setError(message);
    } finally {
      setLoading(false);
    }
  }, [loadState]);

  useHeaderRefresh(loadAll);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  useEffect(() => {
    const available = new Set(state.rows.map((row) => row.name));
    setSelected((prev) => {
      if (prev.size === 0) return prev;
      const next = new Set<string>();
      prev.forEach((name) => {
        if (available.has(name)) next.add(name);
      });
      return next.size === prev.size ? prev : next;
    });
  }, [state.rows]);

  useEffect(() => {
    if (!progress.running && !state.auto.running) return;
    const timer = window.setInterval(async () => {
      try {
        const [progressData, stateData] = await Promise.all([cleanerApi.getProgress(), cleanerApi.getState()]);
        setProgress(progressData.progress || EMPTY_PROGRESS);
        syncFromState(stateData.state);
      } catch {
        // keep silent while polling
      }
    }, 1200);
    return () => window.clearInterval(timer);
  }, [progress.running, state.auto.running, syncFromState]);

  const statusOptions = useMemo<ReadonlyArray<SelectOption>>(
    () => [
      { value: 'all', label: t('cleaner.status_all') },
      { value: 'active', label: t('cleaner.status_active') },
      { value: 'unknown', label: t('cleaner.status_unknown') },
      { value: 'closed', label: t('cleaner.status_closed') },
      { value: 'standby', label: t('cleaner.status_standby') },
      { value: 'invalid_401', label: t('cleaner.status_invalid_401') },
      { value: 'invalid_quota', label: t('cleaner.status_invalid_quota') },
    ],
    [t]
  );

  const targetTypeOptions = useMemo<ReadonlyArray<SelectOption>>(
    () => [
      { value: 'codex', label: 'Codex' },
      { value: 'chatgpt', label: 'ChatGPT' },
      { value: 'claude', label: 'Claude' },
      { value: 'gemini-cli', label: 'Gemini CLI' },
    ],
    []
  );

  const auto401Options = useMemo<ReadonlyArray<SelectOption>>(
    () => [
      { value: 'delete', label: t('cleaner.auto_action_delete') },
      { value: 'mark', label: t('cleaner.auto_action_mark') },
    ],
    [t]
  );

  const autoQuotaOptions = useMemo<ReadonlyArray<SelectOption>>(
    () => [
      { value: 'close', label: t('cleaner.auto_action_close') },
      { value: 'delete', label: t('cleaner.auto_action_delete') },
      { value: 'mark', label: t('cleaner.auto_action_mark') },
    ],
    [t]
  );

  const summaryCards = useMemo(
    () => [
      { key: 'total', label: t('cleaner.summary_total'), value: state.summary.total },
      { key: 'active', label: t('cleaner.summary_active'), value: state.summary.active },
      { key: 'standby', label: t('cleaner.summary_standby'), value: state.summary.standby },
      { key: 'closed', label: t('cleaner.summary_closed'), value: state.summary.closed },
      { key: 'invalid_401', label: t('cleaner.summary_invalid_401'), value: state.summary.invalid_401 },
      { key: 'invalid_quota', label: t('cleaner.summary_invalid_quota'), value: state.summary.invalid_quota },
    ],
    [state.summary, t]
  );

  const filteredRows = useMemo(() => {
    const keyword = search.trim().toLowerCase();
    return state.rows.filter((row) => {
      const matchesStatus = statusFilter === 'all' || row.status_key === statusFilter;
      const haystack = [row.name, row.account, row.status, row.usage, row.error]
        .join(' ')
        .toLowerCase();
      const matchesKeyword = !keyword || haystack.includes(keyword);
      return matchesStatus && matchesKeyword;
    });
  }, [search, state.rows, statusFilter]);

  const selectedRows = useMemo(
    () => filteredRows.filter((row) => selected.has(row.name)),
    [filteredRows, selected]
  );

  const derivedConfig = useMemo(
    () => ({
      ...config,
      base_url: config.base_url.trim() || apiBase,
      token: config.token.trim() || managementKey,
    }),
    [apiBase, config, managementKey]
  );

  const runningProgress = progress.op ? progress : EMPTY_PROGRESS;
  const progressPercent =
    runningProgress.total > 0
      ? Math.max(0, Math.min(100, Math.round((runningProgress.done / runningProgress.total) * 100)))
      : 0;

  const updateConfig = useCallback(<K extends keyof CleanerConfig>(key: K, value: CleanerConfig[K]) => {
    setConfig((prev) => ({ ...prev, [key]: value }));
  }, []);

  const toggleSelect = useCallback((name: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(name)) next.delete(name);
      else next.add(name);
      return next;
    });
  }, []);

  const selectFiltered = useCallback(() => {
    setSelected(new Set(filteredRows.map((row) => row.name)));
  }, [filteredRows]);

  const clearSelected = useCallback(() => {
    setSelected(new Set());
  }, []);

  const handleUnauthorized = useCallback(async () => {
    try {
      const auth = await cleanerApi.getAuthState();
      setAuthState(auth);
    } catch (err) {
      setError(getErrorMessage(err));
    }
  }, []);

  const runAction = useCallback(
    async (action: CleanerAction) => {
      if (isSelectionAction(action) && selected.size === 0) {
        showNotification(t('cleaner.select_required'), 'warning');
        return;
      }
      if (!derivedConfig.base_url.trim() || !derivedConfig.token.trim()) {
        showNotification(t('cleaner.connection_required'), 'warning');
        return;
      }

      const selectedNames = isSelectionAction(action)
        ? Array.from(selected)
        : ['check_401', 'check_quota', 'check_all', 'delete_invalid_401'].includes(action)
          ? filteredRows.map((row) => row.name)
          : [];

      try {
        setLoadingAction(action);
        const result = await cleanerApi.run({
          action,
          config: derivedConfig,
          selected_names: selectedNames,
        });
        syncFromState(result.state);
        showNotification(result.message || t('common.success'), 'success');
        try {
          const progressData = await cleanerApi.getProgress();
          setProgress(progressData.progress || EMPTY_PROGRESS);
        } catch {
          setProgress(EMPTY_PROGRESS);
        }
      } catch (err) {
        const message = getErrorMessage(err);
        if ((err as { status?: number }).status === 401) {
          await handleUnauthorized();
        }
        showNotification(message, 'error');
      } finally {
        setLoadingAction('');
      }
    },
    [derivedConfig, filteredRows, handleUnauthorized, selected, showNotification, syncFromState, t]
  );

  const handleLogin = useCallback(async () => {
    if (!loginUsername.trim() || !loginPassword.trim()) {
      showNotification(t('cleaner.login_required_fields'), 'warning');
      return;
    }
    try {
      setLoginLoading(true);
      await cleanerApi.login(loginUsername.trim(), loginPassword);
      setLoginPassword('');
      await loadAll();
      showNotification(t('common.connected_status'), 'success');
    } catch (err) {
      showNotification(getErrorMessage(err), 'error');
    } finally {
      setLoginLoading(false);
    }
  }, [loadAll, loginPassword, loginUsername, showNotification, t]);

  const confirmAndRun = useCallback(
    (action: CleanerAction, title: string, message: string) => {
      showConfirmation({
        title,
        message,
        variant: 'danger',
        confirmText: t('common.confirm'),
        cancelText: t('common.cancel'),
        onConfirm: async () => {
          await runAction(action);
        },
      });
    },
    [runAction, showConfirmation, t]
  );

  const renderStatusBadge = (row: CleanerRow) => {
    const toneClass =
      row.status_key === 'invalid_401'
        ? styles.badgeDanger
        : row.status_key === 'invalid_quota'
          ? styles.badgeWarning
          : row.status_key === 'standby'
            ? styles.badgeInfo
            : row.status_key === 'closed'
              ? styles.badgeMuted
              : styles.badgeSuccess;
    return <span className={`${styles.statusBadge} ${toneClass}`}>{row.status || row.status_key}</span>;
  };

  return (
    <div className={styles.container}>
      <div className={styles.pageHeader}>
        <div>
          <h1 className={styles.pageTitle}>{t('cleaner.title')}</h1>
          <p className={styles.description}>{t('cleaner.description')}</p>
        </div>
        <div className={styles.headerActions}>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              void loadAll();
            }}
            loading={loading}
          >
            <IconRefreshCw size={16} />
            {t('common.refresh')}
          </Button>
        </div>
      </div>

      {error && <div className={styles.errorBox}>{error}</div>}

      {authState.enabled && !authState.authenticated ? (
        <Card title={t('cleaner.login_title')} className={styles.loginCard}>
          <p className={styles.loginDesc}>{authState.config_error || t('cleaner.login_description')}</p>
          <div className={styles.loginGrid}>
            <Input
              label={t('cleaner.username')}
              value={loginUsername}
              onChange={(event) => setLoginUsername(event.target.value)}
            />
            <Input
              label={t('cleaner.password')}
              type="password"
              value={loginPassword}
              onChange={(event) => setLoginPassword(event.target.value)}
            />
          </div>
          <div className={styles.loginActions}>
            <Button onClick={() => void handleLogin()} loading={loginLoading}>
              {t('common.login')}
            </Button>
          </div>
        </Card>
      ) : (
        <>
          <div className={styles.summaryGrid}>
            {summaryCards.map((item) => (
              <Card key={item.key} className={styles.summaryCard}>
                <div className={styles.summaryLabel}>{item.label}</div>
                <div className={styles.summaryValue}>{item.value}</div>
              </Card>
            ))}
          </div>

          <Card title={t('cleaner.progress_title')} className={styles.progressCard}>
            {runningProgress.op ? (
              <>
                <div className={styles.progressHead}>
                  <div>
                    <div className={styles.progressLabel}>{runningProgress.op_label || runningProgress.op}</div>
                    <div className={styles.progressMeta}>
                      {runningProgress.done}/{runningProgress.total} · {progressPercent}%
                      {runningProgress.running
                        ? ` · ${t('cleaner.progress_eta')}: ${formatDuration(runningProgress.eta_seconds)}`
                        : ''}
                    </div>
                  </div>
                  <span className={runningProgress.running ? styles.liveDot : styles.stoppedDot}>
                    {runningProgress.running ? t('cleaner.running') : t('cleaner.finished')}
                  </span>
                </div>
                <div className={styles.progressBarTrack}>
                  <div className={styles.progressBarFill} style={{ width: `${progressPercent}%` }} />
                </div>
                <div className={styles.progressStats}>
                  <span>{t('cleaner.progress_success')}: {runningProgress.success}</span>
                  <span>{t('cleaner.progress_failed')}: {runningProgress.failed}</span>
                  {runningProgress.last_name ? <span>{t('cleaner.progress_last')}: {runningProgress.last_name}</span> : null}
                </div>
                {runningProgress.message ? <div className={styles.progressMessage}>{runningProgress.message}</div> : null}
              </>
            ) : (
              <div className="hint">{t('cleaner.progress_idle')}</div>
            )}
          </Card>

          <Card
            title={t('cleaner.config_title')}
            extra={
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setConfig((prev) => ({
                    ...prev,
                    base_url: apiBase || prev.base_url,
                    token: managementKey || prev.token,
                  }));
                }}
              >
                {t('cleaner.use_current_connection')}
              </Button>
            }
          >
            <div className={styles.configGrid}>
              <Input
                label={t('common.base_url')}
                value={config.base_url}
                onChange={(event) => updateConfig('base_url', event.target.value)}
                placeholder="http://127.0.0.1:8317"
              />
              <Input
                label={t('cleaner.management_key')}
                value={config.token}
                onChange={(event) => updateConfig('token', event.target.value)}
                placeholder={t('cleaner.management_key_placeholder')}
              />
              <div className="form-group">
                <label>{t('cleaner.target_type')}</label>
                <Select
                  value={config.target_type}
                  options={targetTypeOptions}
                  onChange={(value) => updateConfig('target_type', value)}
                />
              </div>
              <Input
                label={t('cleaner.provider')}
                value={config.provider}
                onChange={(event) => updateConfig('provider', event.target.value)}
                placeholder="codex"
              />
              <Input
                label={t('cleaner.workers')}
                type="number"
                value={String(config.workers)}
                onChange={(event) => updateConfig('workers', Number(event.target.value || 0))}
              />
              <Input
                label={t('cleaner.quota_workers')}
                type="number"
                value={String(config.quota_workers)}
                onChange={(event) => updateConfig('quota_workers', Number(event.target.value || 0))}
              />
              <Input
                label={t('cleaner.delete_workers')}
                type="number"
                value={String(config.delete_workers)}
                onChange={(event) => updateConfig('delete_workers', Number(event.target.value || 0))}
              />
              <Input
                label={t('cleaner.timeout')}
                type="number"
                value={String(config.timeout)}
                onChange={(event) => updateConfig('timeout', Number(event.target.value || 0))}
              />
              <Input
                label={t('cleaner.retries')}
                type="number"
                value={String(config.retries)}
                onChange={(event) => updateConfig('retries', Number(event.target.value || 0))}
              />
              <Input
                label={t('cleaner.close_workers')}
                type="number"
                value={String(config.close_workers)}
                onChange={(event) => updateConfig('close_workers', Number(event.target.value || 0))}
              />
              <Input
                label={t('cleaner.enable_workers')}
                type="number"
                value={String(config.enable_workers)}
                onChange={(event) => updateConfig('enable_workers', Number(event.target.value || 0))}
              />
              <Input
                label={t('cleaner.chatgpt_account_id')}
                value={config.chatgpt_account_id}
                onChange={(event) => updateConfig('chatgpt_account_id', event.target.value)}
              />
              <Input
                label={t('cleaner.weekly_threshold')}
                type="number"
                value={String(config.weekly_quota_threshold)}
                onChange={(event) =>
                  updateConfig('weekly_quota_threshold', Number(event.target.value || 0))
                }
              />
              <Input
                label={t('cleaner.primary_threshold')}
                type="number"
                value={String(config.primary_quota_threshold)}
                onChange={(event) =>
                  updateConfig('primary_quota_threshold', Number(event.target.value || 0))
                }
              />
              <Input
                label={t('cleaner.auto_interval')}
                type="number"
                value={String(config.auto_check_interval_minutes)}
                onChange={(event) =>
                  updateConfig('auto_check_interval_minutes', Number(event.target.value || 0))
                }
              />
              <Input
                label={t('cleaner.active_target')}
                type="number"
                value={String(config.auto_keep_active_count)}
                onChange={(event) => updateConfig('auto_keep_active_count', Number(event.target.value || 0))}
              />
              <div className="form-group">
                <label>{t('cleaner.auto_401_action')}</label>
                <Select
                  value={config.auto_401_action}
                  options={auto401Options}
                  onChange={(value) => updateConfig('auto_401_action', value)}
                />
              </div>
              <div className="form-group">
                <label>{t('cleaner.auto_quota_action')}</label>
                <Select
                  value={config.auto_quota_action}
                  options={autoQuotaOptions}
                  onChange={(value) => updateConfig('auto_quota_action', value)}
                />
              </div>
              <div className={styles.toggleField}>
                <ToggleSwitch
                  checked={config.auto_allow_closed_scan}
                  onChange={(value) => updateConfig('auto_allow_closed_scan', value)}
                  label={t('cleaner.auto_allow_closed_scan')}
                />
              </div>
            </div>
          </Card>

          <Card title={t('cleaner.actions_title')}>
            <div className={styles.toolbarRow}>
              <Input
                label={t('cleaner.search_label')}
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder={t('cleaner.search_placeholder')}
                rightElement={<IconSearch size={16} />}
              />
              <div className="form-group">
                <label>{t('cleaner.status_filter')}</label>
                <Select value={statusFilter} options={statusOptions} onChange={setStatusFilter} />
              </div>
            </div>

            <div className={styles.selectionBar}>
              <span>{t('cleaner.selected_count', { count: selected.size })}</span>
              <div className={styles.selectionActions}>
                <Button variant="ghost" size="sm" onClick={selectFiltered}>
                  {t('cleaner.select_filtered')}
                </Button>
                <Button variant="ghost" size="sm" onClick={clearSelected}>
                  {t('cleaner.clear_selected')}
                </Button>
              </div>
            </div>

            <div className={styles.actionGrid}>
              <Button
                variant="secondary"
                onClick={() => void runAction('refresh')}
                loading={loadingAction === 'refresh'}
              >
                {t('common.refresh')}
              </Button>
              <Button onClick={() => void runAction('check_401')} loading={loadingAction === 'check_401'}>
                {t('cleaner.check_401')}
              </Button>
              <Button onClick={() => void runAction('check_quota')} loading={loadingAction === 'check_quota'}>
                {t('cleaner.check_quota')}
              </Button>
              <Button onClick={() => void runAction('check_all')} loading={loadingAction === 'check_all'}>
                {t('cleaner.check_all')}
              </Button>
              <Button variant="secondary" onClick={() => void runAction('close')} loading={loadingAction === 'close'}>
                {t('cleaner.close_selected')}
              </Button>
              <Button
                variant="secondary"
                onClick={() => void runAction('recover_closed')}
                loading={loadingAction === 'recover_closed'}
              >
                {t('cleaner.recover_closed')}
              </Button>
              <Button
                variant="secondary"
                onClick={() => void runAction('add_standby')}
                loading={loadingAction === 'add_standby'}
              >
                {t('cleaner.add_standby')}
              </Button>
              <Button
                variant="secondary"
                onClick={() => void runAction('remove_standby')}
                loading={loadingAction === 'remove_standby'}
              >
                {t('cleaner.remove_standby')}
              </Button>
              <Button
                variant="danger"
                onClick={() =>
                  confirmAndRun(
                    'delete',
                    t('cleaner.delete_selected'),
                    t('cleaner.delete_selected_confirm', { count: selected.size })
                  )
                }
                loading={loadingAction === 'delete'}
              >
                {t('cleaner.delete_selected')}
              </Button>
              <Button
                variant="danger"
                onClick={() =>
                  confirmAndRun(
                    'delete_invalid_401',
                    t('cleaner.delete_invalid_401'),
                    t('cleaner.delete_invalid_401_confirm')
                  )
                }
                loading={loadingAction === 'delete_invalid_401'}
              >
                {t('cleaner.delete_invalid_401')}
              </Button>
              <Button
                variant={state.auto.running ? 'secondary' : 'primary'}
                onClick={() => void runAction(state.auto.running ? 'auto_stop' : 'auto_start')}
                loading={loadingAction === 'auto_start' || loadingAction === 'auto_stop'}
              >
                {state.auto.running ? t('cleaner.auto_stop') : t('cleaner.auto_start')}
              </Button>
            </div>
          </Card>

          <Card
            title={
              <div className={styles.titleWithBadge}>
                <span>{t('cleaner.accounts_title')}</span>
                <span className={styles.countBadge}>{filteredRows.length}</span>
              </div>
            }
            extra={
              <div className={styles.autoStatus}>
                <IconShield size={16} />
                <span>{state.auto.status || t('cleaner.auto_idle')}</span>
              </div>
            }
          >
            {loading ? (
              <div className="hint">{t('common.loading')}</div>
            ) : filteredRows.length === 0 ? (
              <EmptyState
                title={t('cleaner.empty_title')}
                description={t('cleaner.empty_desc')}
                action={
                  <Button variant="secondary" size="sm" onClick={() => void loadAll()}>
                    {t('common.refresh')}
                  </Button>
                }
              />
            ) : (
              <div className={styles.tableWrap}>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th className={styles.checkboxCol}>
                        <input
                          type="checkbox"
                          checked={filteredRows.length > 0 && selectedRows.length === filteredRows.length}
                          onChange={(event) => {
                            if (event.target.checked) selectFiltered();
                            else clearSelected();
                          }}
                        />
                      </th>
                      <th>{t('cleaner.table_account')}</th>
                      <th>{t('cleaner.table_status')}</th>
                      <th>{t('cleaner.table_usage')}</th>
                      <th>{t('cleaner.table_error')}</th>
                      <th>{t('cleaner.table_flags')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredRows.map((row) => (
                      <tr key={row.name} className={selected.has(row.name) ? styles.rowSelected : ''}>
                        <td className={styles.checkboxCol}>
                          <input
                            type="checkbox"
                            checked={selected.has(row.name)}
                            onChange={() => toggleSelect(row.name)}
                          />
                        </td>
                        <td>
                          <div className={styles.accountCell}>
                            <div className={styles.accountPrimary}>{row.account || row.name}</div>
                            <div className={styles.accountSecondary}>{row.name}</div>
                          </div>
                        </td>
                        <td>{renderStatusBadge(row)}</td>
                        <td className={styles.monoCell}>{row.usage || '-'}</td>
                        <td className={styles.errorCell}>{row.error || '-'}</td>
                        <td>
                          <div className={styles.flagList}>
                            {row.disabled ? <span className={styles.flagMuted}>{t('cleaner.flag_disabled')}</span> : null}
                            {row.standby ? <span className={styles.flagInfo}>{t('cleaner.flag_standby')}</span> : null}
                            {!row.disabled && !row.standby ? <span className={styles.flagSuccess}>{t('cleaner.flag_active')}</span> : null}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </>
      )}
    </div>
  );
}
