import React, {useEffect, useState} from 'react';
import {
  CheckCircle2,
  CloudDownload,
  CloudUpload,
  ExternalLink,
  FolderPlus,
  GitBranch,
  GitCommit,
  LogOut,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
} from 'lucide-react';
import type {GitHubSyncConfig, RegisterState} from '../types/legal';
import {getDocumentBlob} from '../utils/storage';

interface GitHubStatusResponse {
  connected: boolean;
  mode: 'oauth' | 'env' | 'none';
  user: {
    login: string;
    name: string | null;
    avatar_url: string;
    html_url: string;
  } | null;
  oauthConfigured: boolean;
  envConfigured: boolean;
  callbackUrl: string;
  defaultRepo: {
    owner: string;
    repo: string;
    branch: string;
    path: string;
  };
}

interface RepoItem {
  id: number;
  name: string;
  fullName: string;
  owner: string;
  private: boolean;
  defaultBranch: string;
  htmlUrl: string;
}

interface CommitItem {
  sha: string;
  message: string;
  author: string;
  date: string;
  htmlUrl: string;
}

interface GitHubSyncPanelProps {
  state: RegisterState;
  onUpdateConfig: (config: Partial<GitHubSyncConfig>) => void;
  onApplyPulledState: (pulled: Partial<RegisterState>, commitSha?: string) => void;
  onMarkDocumentsSynced: (uploadedDocs: Array<{id: string; githubPath: string}>) => void;
}

export const GitHubSyncPanel: React.FC<GitHubSyncPanelProps> = ({
  state,
  onUpdateConfig,
  onApplyPulledState,
  onMarkDocumentsSynced,
}) => {
  const [status, setStatus] = useState<GitHubStatusResponse | null>(null);
  const [repos, setRepos] = useState<RepoItem[]>([]);
  const [commits, setCommits] = useState<CommitItem[]>([]);
  const [commitMessage, setCommitMessage] = useState('Update WG Legal Register records');
  const [newRepoName, setNewRepoName] = useState('wg-legal-register-data');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{type: 'success' | 'error'; text: string} | null>(null);

  const cfg = state.githubConfig;

  const loadStatus = async () => {
    try {
      const res = await fetch('/api/github/status');
      if (!res.ok) return;
      const data = (await res.json()) as GitHubStatusResponse;
      setStatus(data);
      if (!cfg.owner && data.defaultRepo.owner) {
        onUpdateConfig({
          owner: data.defaultRepo.owner,
          repo: cfg.repo || data.defaultRepo.repo,
          branch: cfg.branch || data.defaultRepo.branch,
        });
      }
      if (data.connected) {
        await loadRepos();
      }
    } catch {
      // offline or server unavailable
    }
  };

  const loadRepos = async () => {
    try {
      const res = await fetch('/api/github/repos');
      if (!res.ok) return;
      const data = (await res.json()) as {repos: RepoItem[]};
      setRepos(data.repos || []);
    } catch {
      // ignore
    }
  };

  const loadHistory = async () => {
    if (!cfg.owner || !cfg.repo) return;
    try {
      const params = new URLSearchParams({
        owner: cfg.owner,
        repo: cfg.repo,
        branch: cfg.branch || 'main',
        path: cfg.path || 'data/legal-register.json',
      });
      const res = await fetch(`/api/github/history?${params}`);
      if (!res.ok) return;
      const data = (await res.json()) as {commits: CommitItem[]};
      setCommits(data.commits || []);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    loadStatus();
  }, []);

  useEffect(() => {
    if (status?.connected && cfg.owner && cfg.repo) {
      loadHistory();
    }
  }, [status?.connected, cfg.owner, cfg.repo, cfg.branch]);

  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      const origin = event.origin;
      if (!origin.endsWith('.run.app') && !origin.includes('localhost')) {
        return;
      }
      if (event.data?.type === 'OAUTH_AUTH_SUCCESS') {
        setFeedback({type: 'success', text: 'GitHub account connected via OAuth.'});
        loadStatus();
      }
    };
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, []);

  const handleConnectOAuth = async () => {
    setFeedback(null);
    try {
      const res = await fetch('/api/auth/github/url');
      const data = await res.json();
      if (!res.ok) {
        setFeedback({
          type: 'error',
          text: data.error || 'GitHub OAuth is not configured yet.',
        });
        return;
      }
      const popup = window.open(data.url, 'github_oauth_popup', 'width=640,height=720');
      if (!popup) {
        setFeedback({
          type: 'error',
          text: 'Popup was blocked. Please allow popups for this app to sign in with GitHub.',
        });
      }
    } catch {
      setFeedback({type: 'error', text: 'Unable to initiate GitHub OAuth sign-in.'});
    }
  };

  const handleDisconnect = async () => {
    await fetch('/api/auth/github/logout', {
      method: 'POST',
      headers: {'X-Requested-With': 'LexRegister'},
    });
    setRepos([]);
    setCommits([]);
    await loadStatus();
  };

  const handleCreateRepo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRepoName.trim()) return;
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/github/create-repo', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'LexRegister',
        },
        body: JSON.stringify({name: newRepoName.trim(), private: true}),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to create repository');
      onUpdateConfig({
        owner: data.repo.owner,
        repo: data.repo.name,
        branch: data.repo.defaultBranch || 'main',
      });
      await loadRepos();
      setFeedback({type: 'success', text: `Created private repository ${data.repo.fullName}.`});
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Repository creation failed',
      });
    } finally {
      setBusy(false);
    }
  };

  const handlePushSync = async () => {
    if (!cfg.owner || !cfg.repo) {
      setFeedback({type: 'error', text: 'Select or enter a GitHub owner and repository first.'});
      return;
    }
    setBusy(true);
    setFeedback(null);
    try {
      // Collect unsynced local document blobs from IndexedDB
      const documentsToUpload: Array<{
        id: string;
        caseNo: string;
        fileName: string;
        base64Data: string;
      }> = [];

      for (const c of state.cases) {
        for (const doc of c.documents) {
          if (!doc.syncedToGitHub) {
            const blob = await getDocumentBlob(doc.id);
            if (blob) {
              documentsToUpload.push({
                id: doc.id,
                caseNo: c.caseNo,
                fileName: doc.name,
                base64Data: blob,
              });
            }
          }
        }
      }

      const res = await fetch('/api/github/sync', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'LexRegister',
        },
        body: JSON.stringify({
          owner: cfg.owner,
          repo: cfg.repo,
          branch: cfg.branch || 'main',
          path: cfg.path || 'data/legal-register.json',
          message: commitMessage.trim() || 'Sync Legal Register',
          knownSha: cfg.lastContentSha,
          payload: {
            cases: state.cases,
            handlers: state.handlers,
            fileSendRecipients: state.fileSendRecipients,
            statusColors: state.statusColors,
            reminderLeadDays: state.reminderLeadDays,
            version: state.version,
            updatedAt: state.updatedAt,
          },
          documentsToUpload,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'GitHub sync failed');

      if (Array.isArray(data.uploadedDocs) && data.uploadedDocs.length > 0) {
        onMarkDocumentsSynced(data.uploadedDocs);
      }

      onUpdateConfig({
        lastSyncedAt: data.committedAt,
        lastCommitSha: data.commitSha,
        lastContentSha: data.contentSha,
        lastChecksum: data.checksum,
      });

      setFeedback({
        type: 'success',
        text: `Committed to ${cfg.owner}/${cfg.repo} (${String(data.commitSha).slice(0, 7)}) with SHA-256 verification.`,
      });
      await loadHistory();
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'GitHub commit failed',
      });
    } finally {
      setBusy(false);
    }
  };

  const handlePull = async () => {
    if (!cfg.owner || !cfg.repo) return;
    setBusy(true);
    setFeedback(null);
    try {
      const params = new URLSearchParams({
        owner: cfg.owner,
        repo: cfg.repo,
        branch: cfg.branch || 'main',
        path: cfg.path || 'data/legal-register.json',
      });
      const res = await fetch(`/api/github/pull?${params}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to pull from GitHub');
      if (!data.exists || !data.data) {
        setFeedback({
          type: 'error',
          text: `No file found at ${cfg.path} yet. Click "Commit & Sync" to create the initial version.`,
        });
        return;
      }
      onApplyPulledState(data.data, data.sha);
      onUpdateConfig({
        lastContentSha: data.sha,
        lastSyncedAt: new Date().toISOString(),
      });
      setFeedback({type: 'success', text: 'Pulled latest Legal Register snapshot from GitHub.'});
      await loadHistory();
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Pull failed',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleRestoreSnapshot = async (sha: string) => {
    if (!cfg.owner || !cfg.repo) return;
    setBusy(true);
    setFeedback(null);
    try {
      const params = new URLSearchParams({
        owner: cfg.owner,
        repo: cfg.repo,
        sha,
        path: cfg.path || 'data/legal-register.json',
      });
      const res = await fetch(`/api/github/snapshot?${params}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not load snapshot');
      onApplyPulledState(data.data, sha);
      setFeedback({
        type: 'success',
        text: `Restored Legal Register to commit ${sha.slice(0, 7)}. Click "Commit & Sync" to record as latest.`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Restore failed',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], {type: 'application/json'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `legal-register-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Connection Card */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <GitBranch className="w-5 h-5 text-[#1E3A5F] dark:text-sky-400" />
              GitHub Repository Storage &amp; Version Control
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              All cases, handler history, timeline events, and case documents commit cleanly to your GitHub repository with SHA-256 integrity checks.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {status?.connected ? (
              <>
                <div className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-200">
                  {status.user?.avatar_url && (
                    <img
                      src={status.user.avatar_url}
                      alt={status.user.login}
                      referrerPolicy="no-referrer"
                      className="w-6 h-6 rounded-full"
                    />
                  )}
                  <span className="font-medium">
                    @{status.user?.login || 'Server Token'}
                  </span>
                </div>
                {status.mode === 'oauth' && (
                  <button
                    type="button"
                    onClick={handleDisconnect}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    Disconnect
                  </button>
                )}
              </>
            ) : (
              <button
                type="button"
                onClick={handleConnectOAuth}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-lg bg-[#1E3A5F] text-white hover:bg-[#162d4a] cursor-pointer"
              >
                Connect GitHub Account
              </button>
            )}
            <button
              type="button"
              onClick={handleExportJson}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            >
              Download JSON Snapshot
            </button>
          </div>
        </div>

        {feedback && (
          <div
            className={`mt-4 p-3 rounded-lg border text-xs ${
              feedback.type === 'success'
                ? 'border-emerald-200 dark:border-emerald-900 bg-emerald-50/70 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-300'
                : 'border-red-200 dark:border-red-900 bg-red-50/70 dark:bg-red-950/30 text-red-800 dark:text-red-300'
            }`}
          >
            {feedback.text}
          </div>
        )}

        {!status?.connected && !status?.oauthConfigured && !status?.envConfigured && (
          <div className="mt-4 p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-xs text-slate-600 dark:text-slate-300 space-y-1.5">
            <div className="font-semibold text-slate-900 dark:text-slate-100">
              Connecting Your GitHub Account (One-Time Setup)
            </div>
            <p>
              For security, GitHub tokens are never hardcoded or entered in the browser UI. Add either a Personal Access Token (<code className="font-mono">GITHUB_TOKEN</code>) or your GitHub OAuth App (<code className="font-mono">GITHUB_CLIENT_ID</code> &amp; <code className="font-mono">GITHUB_CLIENT_SECRET</code>) in AI Studio <strong>Secrets</strong>.
            </p>
            {status?.callbackUrl && (
              <p>
                OAuth Callback URL: <code className="font-mono select-all">{status.callbackUrl}</code>
              </p>
            )}
            <p className="text-slate-500 dark:text-slate-400">
              All WG Legal Register records, documents, and Excel/chart exports already run offline and persist on the server right now.
            </p>
          </div>
        )}
      </div>

      {/* Repository Selection & Sync Controls */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Target Repository &amp; Commit
          </h3>

          {repos.length > 0 && (
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Quick Select Existing Repository
              </label>
              <select
                value={cfg.owner && cfg.repo ? `${cfg.owner}/${cfg.repo}` : ''}
                onChange={(e) => {
                  const found = repos.find((r) => r.fullName === e.target.value);
                  if (found) {
                    onUpdateConfig({
                      owner: found.owner,
                      repo: found.name,
                      branch: found.defaultBranch || 'main',
                    });
                  }
                }}
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
              >
                <option value="">Choose a repository...</option>
                {repos.map((r) => (
                  <option key={r.id} value={r.fullName}>
                    {r.fullName} ({r.private ? 'Private' : 'Public'})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                GitHub Owner / Org
              </label>
              <input
                type="text"
                value={cfg.owner}
                onChange={(e) => onUpdateConfig({owner: e.target.value})}
                placeholder="username or org"
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Repository Name
              </label>
              <input
                type="text"
                value={cfg.repo}
                onChange={(e) => onUpdateConfig({repo: e.target.value})}
                placeholder="legal-register-data"
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Branch
              </label>
              <input
                type="text"
                value={cfg.branch}
                onChange={(e) => onUpdateConfig({branch: e.target.value})}
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Data File Path
              </label>
              <input
                type="text"
                value={cfg.path}
                onChange={(e) => onUpdateConfig({path: e.target.value})}
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              Commit Message
            </label>
            <input
              type="text"
              value={commitMessage}
              onChange={(e) => setCommitMessage(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <button
              type="button"
              disabled={!status?.connected || busy}
              onClick={handlePushSync}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg bg-[#1E3A5F] text-white hover:bg-[#162d4a] disabled:opacity-50 cursor-pointer"
            >
              <CloudUpload className="w-3.5 h-3.5" />
              {busy ? 'Syncing...' : 'Commit & Sync to GitHub'}
            </button>
            <button
              type="button"
              disabled={!status?.connected || busy}
              onClick={handlePull}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
            >
              <CloudDownload className="w-3.5 h-3.5" />
              Pull Latest
            </button>
          </div>

          {status?.connected && (
            <form
              onSubmit={handleCreateRepo}
              className="pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center gap-2"
            >
              <input
                type="text"
                value={newRepoName}
                onChange={(e) => setNewRepoName(e.target.value)}
                placeholder="new-private-legal-repo"
                className="flex-1 px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
              />
              <button
                type="submit"
                disabled={busy}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
              >
                <FolderPlus className="w-3.5 h-3.5" />
                Create Private Repo
              </button>
            </form>
          )}

          {cfg.lastSyncedAt && (
            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400 space-y-1 font-mono">
              <div className="flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Last synced: {new Date(cfg.lastSyncedAt).toLocaleString()}</span>
              </div>
              {cfg.lastCommitSha && <div>Commit SHA: {cfg.lastCommitSha.slice(0, 12)}</div>}
              {cfg.lastChecksum && <div>SHA-256: {cfg.lastChecksum.slice(0, 20)}...</div>}
            </div>
          )}
        </div>

        {/* Version History */}
        <div className="lg:col-span-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <GitCommit className="w-4 h-4 text-[#1E3A5F] dark:text-sky-400" />
              GitHub Version Control History
            </h3>
            {status?.connected && (
              <button
                type="button"
                onClick={loadHistory}
                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                title="Refresh commit history"
              >
                <RefreshCw className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {commits.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-500 dark:text-slate-400">
              {status?.connected
                ? 'No commits found for this repository path yet.'
                : 'Connect GitHub to inspect commit snapshots and restore previous versions.'}
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-[380px] overflow-y-auto">
              {commits.map((c) => (
                <div key={c.sha} className="py-3 flex items-start justify-between gap-3 text-xs">
                  <div className="min-w-0">
                    <div className="font-medium text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      <span className="truncate">{c.message}</span>
                    </div>
                    <div className="mt-1 text-[11px] font-mono text-slate-500 dark:text-slate-400">
                      {c.sha.slice(0, 7)} · {c.author} · {new Date(c.date).toLocaleDateString()}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleRestoreSnapshot(c.sha)}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-200 dark:border-slate-700 text-[11px] font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" />
                      Restore
                    </button>
                    <a
                      href={c.htmlUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="p-1.5 rounded border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-slate-900 dark:hover:text-white"
                      title="View commit on GitHub"
                    >
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
