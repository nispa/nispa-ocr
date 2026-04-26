import type { JobState } from "../hooks/useJob";

interface Props {
  job: JobState;
}

export default function JobStatus({ job }: Props) {
  const { status, filename, pages_total, pages_done, error } = job;

  const percent =
    pages_total > 0 ? Math.round((pages_done / pages_total) * 100) : 0;

  const statusLabel =
    status === "pending" ? "In attesa..." :
    status === "processing" ? `Pagina ${pages_done} di ${pages_total || "?"}` :
    status === "done" ? "Completato" :
    "Errore";

  const statusColor =
    status === "done" ? "text-emerald-400" :
    status === "error" ? "text-red-400" :
    "text-indigo-400";

  return (
    <div className="rounded-xl border border-slate-700 bg-slate-900 p-6 flex flex-col gap-4">
      <div className="flex items-center gap-3">
        {(status === "pending" || status === "processing") && (
          <div className="w-4 h-4 border-2 border-indigo-400 border-t-transparent rounded-full animate-spin shrink-0" />
        )}
        <div>
          <p className={`font-semibold text-lg ${statusColor}`}>{statusLabel}</p>
          <p className="text-slate-400 text-sm truncate">{filename}</p>
        </div>
      </div>

      {/* Progressbar — visibile solo durante la conversione */}
      {status === "processing" && pages_total > 0 && (
        <div className="flex flex-col gap-1">
          <div className="w-full bg-slate-700 rounded-full h-2.5">
            <div
              className="bg-indigo-500 h-2.5 rounded-full transition-all duration-500"
              style={{ width: `${percent}%` }}
            />
          </div>
          <div className="flex justify-between text-xs text-slate-400">
            <span>{percent}%</span>
            <span>{pages_done} / {pages_total} pagine</span>
          </div>
        </div>
      )}

      {/* Progressbar indeterminata — quando non sappiamo ancora quante pagine */}
      {status === "processing" && pages_total === 0 && (
        <div className="w-full bg-slate-700 rounded-full h-2.5 overflow-hidden">
          <div className="h-2.5 bg-indigo-500 rounded-full animate-[progress_1.5s_ease-in-out_infinite] w-1/3" />
        </div>
      )}

      {error && (
        <pre className="text-red-400 text-xs bg-red-950/30 rounded p-3 overflow-auto max-h-40">
          {error}
        </pre>
      )}
    </div>
  );
}
