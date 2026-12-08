import React, {useState} from 'react';
import {Bell, Plus, RotateCcw, Trash2, X} from 'lucide-react';
import {CASE_STAGES, DEFAULT_STATUS_COLORS} from '../data/seedCases';
import type {CaseStage} from '../types/legal';

interface SettingsAndColorsModalProps {
  statusColors: Record<CaseStage, string>;
  handlers: string[];
  fileSendRecipients: string[];
  reminderLeadDays: number;
  browserNotificationsEnabled: boolean;
  onUpdateStatusColors: (colors: Record<CaseStage, string>) => void;
  onUpdateHandlers: (handlers: string[]) => void;
  onUpdateRecipients: (recipients: string[]) => void;
  onUpdateReminders: (leadDays: number, enabled: boolean) => void;
  onClose: () => void;
}

export const SettingsAndColorsModal: React.FC<SettingsAndColorsModalProps> = ({
  statusColors,
  handlers,
  fileSendRecipients,
  reminderLeadDays,
  browserNotificationsEnabled,
  onUpdateStatusColors,
  onUpdateHandlers,
  onUpdateRecipients,
  onUpdateReminders,
  onClose,
}) => {
  const [newHandler, setNewHandler] = useState('');
  const [newRecipient, setNewRecipient] = useState('');

  const handleToggleNotifications = async () => {
    if (!browserNotificationsEnabled && typeof Notification !== 'undefined') {
      const perm = await Notification.requestPermission();
      onUpdateReminders(reminderLeadDays, perm === 'granted');
    } else {
      onUpdateReminders(reminderLeadDays, !browserNotificationsEnabled);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-3 sm:p-6 backdrop-blur-xs">
      <div className="w-full max-w-3xl max-h-[90vh] flex flex-col rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
              Register Settings, Custom Status Colors &amp; Alerts
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Customize stage color codes, hearing reminder lead times, and saved counsel rosters
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            aria-label="Close settings"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Automated Reminders */}
          <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-3">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <Bell className="w-4 h-4 text-[#1E3A5F] dark:text-sky-400" />
              Automated Court Date Reminders
            </h3>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Notify before Next Date / First Call
                </label>
                <select
                  value={reminderLeadDays}
                  onChange={(e) =>
                    onUpdateReminders(Number(e.target.value), browserNotificationsEnabled)
                  }
                  className="mt-1 px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                >
                  <option value={1}>1 day before</option>
                  <option value={3}>3 days before</option>
                  <option value={7}>7 days before</option>
                  <option value={14}>14 days before</option>
                </select>
              </div>
              <button
                type="button"
                onClick={handleToggleNotifications}
                className={`px-4 py-2 text-xs font-medium rounded-lg border cursor-pointer ${
                  browserNotificationsEnabled
                    ? 'border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300'
                    : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                {browserNotificationsEnabled
                  ? 'Browser Push Alerts: Enabled'
                  : 'Enable Browser Push Alerts'}
              </button>
            </div>
          </div>

          {/* Custom Case Status Color Codes */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Custom Case Status Color Codes
              </h3>
              <button
                type="button"
                onClick={() => onUpdateStatusColors(DEFAULT_STATUS_COLORS)}
                className="inline-flex items-center gap-1 text-xs text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                Reset Defaults
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {CASE_STAGES.map((stage) => (
                <label
                  key={stage}
                  className="flex items-center justify-between px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 text-xs"
                >
                  <span className="font-medium text-slate-800 dark:text-slate-200">{stage}</span>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[11px] text-slate-400">
                      {statusColors[stage]}
                    </span>
                    <input
                      type="color"
                      value={statusColors[stage] || '#475569'}
                      onChange={(e) =>
                        onUpdateStatusColors({...statusColors, [stage]: e.target.value})
                      }
                      className="w-6 h-6 rounded border-0 cursor-pointer bg-transparent"
                    />
                  </div>
                </label>
              ))}
            </div>
          </div>

          {/* Counsel & File Send To Rosters */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-2 border-t border-slate-100 dark:border-slate-800">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-2">
                Case Handle Persons Roster
              </h3>
              <div className="flex gap-2 mb-3">
                <input
                  type="text"
                  value={newHandler}
                  onChange={(e) => setNewHandler(e.target.value)}
                  placeholder="Add lawyer / officer name"
                  className="flex-1 px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!newHandler.trim()) return;
                    onUpdateHandlers(Array.from(new Set([...handlers, newHandler.trim()])));
                    setNewHandler('');
                  }}
                  className="px-3 py-1.5 text-xs font-medium rounded-lg bg-[#1E3A5F] text-white cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="space-y-1.5 max-h-40 overflow-y-auto">
                {handlers.map((h) => (
                  <div
                    key={h}
                    className="flex items-center justify-between px-2.5 py-1.5 rounded bg-slate-50 dark:bg-slate-950 text-xs"
                  >
                    <span>{h}</span>
                    <button
                      type="button"
                      onClick={() => onUpdateHandlers(handlers.filter((x) => x !== h))}
                      className="text-slate-400 hover:text-red-600 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-2">
                File Send To Recipients
              </h3>
              <div className="flex gap-2 mb-3">
                <input
                  type="text"
                  value={newRecipient}
                  onChange={(e) => setNewRecipient(e.target.value)}
                  placeholder="Add panel counsel / recipient"
                  className="flex-1 px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!newRecipient.trim()) return;
                    onUpdateRecipients(
                      Array.from(new Set([...fileSendRecipients, newRecipient.trim()]))
                    );
                    setNewRecipient('');
                  }}
                  className="px-3 py-1.5 text-xs font-medium rounded-lg bg-[#1E3A5F] text-white cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="space-y-1.5 max-h-40 overflow-y-auto">
                {fileSendRecipients.map((r) => (
                  <div
                    key={r}
                    className="flex items-center justify-between px-2.5 py-1.5 rounded bg-slate-50 dark:bg-slate-950 text-xs"
                  >
                    <span>{r}</span>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateRecipients(fileSendRecipients.filter((x) => x !== r))
                      }
                      className="text-slate-400 hover:text-red-600 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
