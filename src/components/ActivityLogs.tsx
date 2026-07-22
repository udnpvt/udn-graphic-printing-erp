import React, { useState, useMemo } from "react";
import { History, Search, RefreshCw, Trash2 } from "lucide-react";
import { ActivityLog, AppLanguage } from "../types";
import { translations } from "../translations";

interface ActivityLogsProps {
  language: AppLanguage;
  logs: ActivityLog[];
  onClearLogs: () => void;
}

export default function ActivityLogs({
  language,
  logs,
  onClearLogs,
}: ActivityLogsProps) {
  const t = translations[language];
  const [search, setSearch] = useState("");

  const filteredLogs = useMemo(() => {
    return logs
      .filter((log) => 
        log.action.toLowerCase().includes(search.toLowerCase()) ||
        log.details.toLowerCase().includes(search.toLowerCase()) ||
        log.timestamp.includes(search)
      )
      .sort((a, b) => b.timestamp.localeCompare(a.timestamp));
  }, [logs, search]);

  return (
    <div className="bg-zinc-900/40 border border-zinc-800/60 p-6 rounded-2xl space-y-6 animate-fade-in max-w-5xl mx-auto">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h3 className="text-md font-display font-semibold text-white flex items-center">
            <History className="w-5 h-5 text-blue-400 mr-2" />
            {t.activityLog}
          </h3>
          <p className="text-zinc-500 text-xs mt-0.5">
            Audit logging trace of admin alterations, balance changes, and billing
          </p>
        </div>

        <button
          onClick={() => {
            if (confirm("Clear all activity logs from data records?")) {
              onClearLogs();
            }
          }}
          className="px-3.5 py-1.5 bg-zinc-950 hover:bg-red-950/20 text-xs text-zinc-500 hover:text-red-400 border border-zinc-800 hover:border-red-950/40 rounded-xl transition-colors cursor-pointer"
        >
          Clear Ledger Logs
        </button>
      </div>

      {/* Search */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-zinc-500 w-4 h-4" />
        <input
          type="text"
          placeholder="Filter audit log records..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full bg-zinc-950 border border-zinc-800 rounded-xl pl-9 pr-4 py-2.5 text-xs text-white focus:outline-none"
        />
      </div>

      {/* Log Feed */}
      <div className="space-y-2 max-h-[500px] overflow-y-auto pr-1">
        {filteredLogs.length > 0 ? (
          filteredLogs.map((log) => (
            <div 
              key={log.id} 
              className="bg-zinc-950/50 p-4 rounded-xl border border-zinc-850 flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs"
            >
              <div className="space-y-1">
                <span className="bg-zinc-900 px-2 py-0.5 rounded text-blue-400 font-mono font-semibold">
                  {log.action}
                </span>
                <p className="text-zinc-300 font-sans mt-1.5">{log.details}</p>
              </div>

              <span className="text-[10px] text-zinc-500 font-mono shrink-0 whitespace-nowrap self-end md:self-auto">
                {log.timestamp}
              </span>
            </div>
          ))
        ) : (
          <p className="text-center text-zinc-600 py-10 font-sans text-xs">
            {t.noResults}
          </p>
        )}
      </div>
    </div>
  );
}
