import { useCallback, useState } from "react";

interface Props {
  onJobCreated: (jobId: string) => void;
}

export default function UploadZone({ onJobCreated }: Props) {
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const upload = useCallback(async (file: File) => {
    if (!file.name.toLowerCase().endsWith(".pdf")) {
      setError("Solo file PDF accettati");
      return;
    }
    setError(null);
    setUploading(true);
    try {
      const form = new FormData();
      form.append("file", file);
      const res = await fetch("/convert", { method: "POST", body: form });
      if (!res.ok) throw new Error(await res.text());
      const { job_id } = await res.json();
      onJobCreated(job_id);
    } catch (e: any) {
      setError(e.message ?? "Errore durante l'upload");
    } finally {
      setUploading(false);
    }
  }, [onJobCreated]);

  const onDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) upload(file);
  }, [upload]);

  const onFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) upload(file);
  };

  return (
    <div
      onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
      onDragLeave={() => setDragging(false)}
      onDrop={onDrop}
      className={`
        border-2 border-dashed rounded-2xl p-16 text-center cursor-pointer transition-all
        ${dragging ? "border-indigo-400 bg-indigo-950/30" : "border-slate-600 hover:border-slate-400"}
        ${uploading ? "opacity-50 pointer-events-none" : ""}
      `}
    >
      <input
        type="file"
        accept=".pdf"
        className="hidden"
        id="file-input"
        onChange={onFileChange}
        disabled={uploading}
      />
      <label htmlFor="file-input" className="cursor-pointer">
        <div className="text-5xl mb-4">📄</div>
        <p className="text-xl font-semibold text-slate-200">
          {uploading ? "Caricamento..." : "Trascina un PDF qui"}
        </p>
        <p className="text-slate-400 mt-2">oppure clicca per selezionare</p>
      </label>
      {error && (
        <p className="mt-4 text-red-400 text-sm">{error}</p>
      )}
    </div>
  );
}
