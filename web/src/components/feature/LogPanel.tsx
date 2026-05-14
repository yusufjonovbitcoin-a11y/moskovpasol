import { useState, useCallback, useRef, useEffect } from "react";
import { getLogs, clearLogs, exportLogsCSV, downloadCSV } from "@/hooks/useAuthStore";

export default function LogPanel() {
  const [isOpen, setIsOpen] = useState(false);
  const [logs, setLogs] = useState(getLogs());
  const panelRef = useRef<HTMLDivElement>(null);

  const refreshLogs = useCallback(() => setLogs(getLogs()), []);

  useEffect(() => {
    if (isOpen) refreshLogs();
  }, [isOpen, refreshLogs]);

  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    if (isOpen) {
      document.addEventListener("mousedown", handleClick);
      return () => document.removeEventListener("mousedown", handleClick);
    }
  }, [isOpen]);

  const handleClear = () => {
    clearLogs();
    refreshLogs();
  };

  const handleExport = () => {
    const csv = exportLogsCSV();
    const date = new Date().toISOString().split("T")[0];
    downloadCSV(`auth-logs-${date}.csv`, csv);
  };

  return (
    <>
      {/* Gear icon trigger */}
      <button
        onClick={() => setIsOpen(true)}
        className="fixed bottom-6 right-6 w-10 h-10 rounded-full bg-bg-card border border-white/10 flex items-center justify-center cursor-pointer z-40 hover:border-accent/40 transition-all duration-300 hover:scale-110"
        title="View Logs"
      >
        <i className="ri-settings-3-line text-text-muted text-sm" />
      </button>

      {/* Slide-in panel */}
      {isOpen && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div
            className="absolute inset-0 bg-black/40 backdrop-blur-sm"
            onClick={() => setIsOpen(false)}
          />
          <div
            ref={panelRef}
            className="relative w-full max-w-lg bg-bg-card border-l border-white/10 overflow-y-auto"
            style={{
              animation: "slideInRight 0.3s ease-out forwards",
            }}
          >
            <div className="sticky top-0 bg-bg-card/95 backdrop-blur-md border-b border-white/10 p-5 flex items-center justify-between z-10">
              <div>
                <h3 className="font-grotesk text-lg font-semibold text-text-primary">Registration Logs</h3>
                <p className="text-xs text-text-muted mt-0.5">{logs.length} total entries</p>
              </div>
              <button
                onClick={() => setIsOpen(false)}
                className="w-8 h-8 rounded-full bg-white/5 border border-white/10 flex items-center justify-center cursor-pointer hover:bg-white/10 transition-colors"
              >
                <i className="ri-close-line text-text-secondary" />
              </button>
            </div>

            <div className="p-5">
              {logs.length === 0 ? (
                <div className="text-center py-16">
                  <i className="ri-file-list-3-line text-4xl text-text-muted/40 mb-3" />
                  <p className="text-text-muted text-sm">No registration logs yet</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-white/10">
                        <th className="text-left py-2.5 pr-3 text-text-muted font-medium text-xs uppercase tracking-wider">#</th>
                        <th className="text-left py-2.5 pr-3 text-text-muted font-medium text-xs uppercase tracking-wider">Time</th>
                        <th className="text-left py-2.5 pr-3 text-text-muted font-medium text-xs uppercase tracking-wider">Email</th>
                        <th className="text-left py-2.5 pr-3 text-text-muted font-medium text-xs uppercase tracking-wider">User</th>
                        <th className="text-left py-2.5 text-text-muted font-medium text-xs uppercase tracking-wider">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {logs.map((log, idx) => (
                        <tr key={log.id} className="border-b border-white/5 hover:bg-white/[0.02] transition-colors">
                          <td className="py-2.5 pr-3 text-text-muted text-xs">{idx + 1}</td>
                          <td className="py-2.5 pr-3 text-text-secondary text-xs whitespace-nowrap">
                            {new Date(log.timestamp).toLocaleString()}
                          </td>
                          <td className="py-2.5 pr-3 text-text-secondary text-xs max-w-[120px] truncate">{log.email}</td>
                          <td className="py-2.5 pr-3 text-text-secondary text-xs">{log.username}</td>
                          <td className="py-2.5">
                            <span
                              className={`
                                inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wide
                                ${
                                  log.otpVerified
                                    ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/20"
                                    : "bg-amber-500/15 text-amber-400 border border-amber-500/20"
                                }
                              `}
                            >
                              {log.otpVerified ? (
                                <>
                                  <i className="ri-check-line mr-1 text-[10px]" />
                                  Verified
                                </>
                              ) : (
                                <>
                                  <i className="ri-time-line mr-1 text-[10px]" />
                                  Pending
                                </>
                              )}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="sticky bottom-0 bg-bg-card/95 backdrop-blur-md border-t border-white/10 p-5 flex gap-3">
              <button
                onClick={handleClear}
                className="flex-1 px-4 py-2.5 rounded-xl border border-red-500/30 text-red-400 text-sm font-medium cursor-pointer hover:bg-red-500/10 transition-all whitespace-nowrap"
              >
                <i className="ri-delete-bin-line mr-1.5" />
                Clear Logs
              </button>
              <button
                onClick={handleExport}
                className="flex-1 px-4 py-2.5 rounded-xl btn-primary text-sm font-medium cursor-pointer whitespace-nowrap"
              >
                <i className="ri-download-2-line mr-1.5" />
                Export CSV
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}