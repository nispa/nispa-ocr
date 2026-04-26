import { useState } from "react";
import UploadZone from "./components/UploadZone";
import JobStatusCard from "./components/JobStatus";
import MarkdownPreview from "./components/MarkdownPreview";
import ConfirmNewJobModal from "./components/ConfirmNewJobModal";
import { useJob } from "./hooks/useJob";

const STORAGE_KEY = "nispa_ocr_job_id";

export default function App() {
  const [jobId, setJobId] = useState<string | null>(
    () => localStorage.getItem(STORAGE_KEY)
  );
  const [showConfirm, setShowConfirm] = useState(false);
  const job = useJob(jobId);

  const handleJobCreated = (id: string) => {
    localStorage.setItem(STORAGE_KEY, id);
    setJobId(id);
  };

  const reset = () => {
    localStorage.removeItem(STORAGE_KEY);
    setJobId(null);
  };

  const handleNewConversion = () => {
    if (jobId) {
      setShowConfirm(true);
    } else {
      reset();
    }
  };

  const handleConfirmDelete = async () => {
    setShowConfirm(false);
    if (jobId) {
      try {
        await fetch(`/jobs/${jobId}`, { method: "DELETE" });
      } catch {
        // ignora errori di rete — reset comunque
      }
    }
    reset();
  };

  return (
    <div className="min-h-screen flex flex-col">
      {showConfirm && job && (
        <ConfirmNewJobModal
          filename={job.filename}
          onConfirm={handleConfirmDelete}
          onCancel={() => setShowConfirm(false)}
        />
      )}

      <header className="border-b border-slate-800 px-6 py-4 flex items-center justify-between">
        <h1 className="text-xl font-bold tracking-tight">
          nispa<span className="text-indigo-400">-ocr</span>
        </h1>
        {jobId && (
          <button
            onClick={handleNewConversion}
            className="text-sm text-slate-400 hover:text-slate-200 transition-colors"
          >
            ← Nuova conversione
          </button>
        )}
      </header>

      <main className="flex-1 max-w-4xl mx-auto w-full px-6 py-12 flex flex-col gap-8">
        {!jobId && (
          <>
            <div className="text-center">
              <h2 className="text-3xl font-bold mb-2">PDF → Markdown</h2>
              <p className="text-slate-400">
                Alimentato da{" "}
                <span className="text-indigo-400 font-mono">dots.mocr</span>
                {" "}· layout, tabelle, formule
              </p>
            </div>
            <UploadZone onJobCreated={handleJobCreated} />
          </>
        )}

        {job && job.status !== "done" && (
          <JobStatusCard job={job} />
        )}

        {job && job.status === "done" && (
          <MarkdownPreview jobId={job.id} filename={job.filename} />
        )}

        {/* Job ID non trovato sul backend (es. backend riavviato) */}
        {jobId && !job && (
          <div className="text-center text-slate-400">
            <p>Job non trovato — potrebbe essere scaduto.</p>
            <button
              onClick={reset}
              className="mt-4 px-4 py-2 rounded-lg bg-slate-700 hover:bg-slate-600 text-sm transition-colors"
            >
              Inizia da capo
            </button>
          </div>
        )}
      </main>
    </div>
  );
}
