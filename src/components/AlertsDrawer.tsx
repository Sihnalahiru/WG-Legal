import React from 'react';
import {AlertTriangle, Bell, CheckCheck, Clock, RefreshCw, X} from 'lucide-react';
import type {LegalAlert} from '../types/legal';

interface AlertsDrawerProps {
  alerts: LegalAlert[];
  onClose: () => void;
  onMarkAllRead: () => void;
  onSelectAlertCase: (alert: LegalAlert) => void;
  onRefreshReminders: () => void;
}

export const AlertsDrawer: React.FC<AlertsDrawerProps> = ({
  alerts,
  onClose,
  onMarkAllRead,
  onSelectAlertCase,
  onRefreshReminders,
}) => {
  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/50 backdrop-blur-xs">
      <div className="w-full max-w-md h-full flex flex-col bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 shadow-2xl">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <Bell className="w-4 h-4 text-[#1E3A5F] dark:text-sky-400" />
              Hearing &amp; Status Alerts
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Upcoming dates, overdue warnings &amp; handler transfers
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            aria-label="Close alerts"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-5 py-2.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
          <button
            type="button"
            onClick={onRefreshReminders}
            className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Scan Upcoming Dates
          </button>
          <button
            type="button"
            onClick={onMarkAllRead}
            className="inline-flex items-center gap-1.5 text-[#1E3A5F] dark:text-sky-400 font-medium cursor-pointer"
          >
            <CheckCheck className="w-3.5 h-3.5" />
            Mark All Read
          </button>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
          {alerts.length === 0 ? (
            <div className="py-16 px-6 text-center text-xs text-slate-500 dark:text-slate-400">
              No active notifications. Automated hearing checks run when dates approach.
            </div>
          ) : (
            alerts.map((a) => (
              <button
                key={a.id}
                type="button"
                onClick={() => onSelectAlertCase(a)}
                className={`w-full text-left p-4 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors cursor-pointer ${
                  !a.read ? 'bg-sky-50/40 dark:bg-sky-950/20' : ''
                }`}
              >
                <div className="flex items-start gap-3">
                  {a.type === 'hearing_overdue' ? (
                    <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                  ) : (
                    <Clock className="w-4 h-4 text-[#1E3A5F] dark:text-sky-400 shrink-0 mt-0.5" />
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {a.title}
                      </span>
                      {!a.read && (
                        <span className="text-[10px] font-semibold text-[#1E3A5F] dark:text-sky-400">
                          New
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                      {a.message}
                    </p>
                    <div className="mt-1.5 font-mono text-[10px] text-slate-400 tabular-nums">
                      {a.caseNo} · {new Date(a.createdAt).toLocaleString()}
                    </div>
                  </div>
                </div>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
