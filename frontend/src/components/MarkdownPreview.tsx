import { useEffect, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

interface Props {
  jobId: string;
  filename: string;
}

export default function MarkdownPreview({ jobId, filename }: Props) {
  const [content, setContent] = useState<string | null>(null);
  const [imageCount, setImageCount] = useState(0);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    fetch(`/jobs/${jobId}/preview`)
      .then((r) => r.json())
      .then((d) => {
        setContent(d.content);
        setImageCount(d.image_count ?? 0);
      })
      .catch(() => setContent("Errore nel caricamento della preview."));
  }, [jobId]);

  const [downloading, setDownloading] = useState(false);

  const download = async () => {
    setDownloading(true);
    try {
      const res = await fetch(`/jobs/${jobId}/result`);
      if (!res.ok) {
        const text = await res.text();
        alert(`Errore download: ${res.status} — ${text}`);
        return;
      }
      const disposition = res.headers.get("content-disposition") ?? "";
      const match = disposition.match(/filename="?([^"]+)"?/);
      const fname = match ? match[1] : `${stem}.zip`;
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = fname;
      a.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      alert(`Errore di rete durante il download.`);
    } finally {
      setDownloading(false);
    }
  };

  const copy = async () => {
    if (!content) return;
    await navigator.clipboard.writeText(content);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const stem = filename.replace(/\.pdf$/i, "");

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h2 className="text-lg font-semibold text-slate-200">{stem}.md</h2>
          {imageCount > 0 && (
            <p className="text-sm text-slate-400">
              + {imageCount} {imageCount === 1 ? "immagine estratta" : "immagini estratte"} in <code className="text-indigo-400">assets/</code>
            </p>
          )}
        </div>
        <div className="flex gap-2">
          <button
            onClick={copy}
            className="px-4 py-2 rounded-lg bg-slate-700 hover:bg-slate-600 text-sm transition-colors"
          >
            {copied ? "Copiato ✓" : "Copia testo"}
          </button>
          <button
            onClick={download}
            disabled={downloading}
            className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-sm font-semibold transition-colors"
          >
            {downloading ? "Download..." : imageCount > 0 ? "Scarica .zip" : "Scarica .md"}
          </button>
        </div>
      </div>

      <div className="rounded-xl border border-slate-700 bg-slate-900 p-6 overflow-auto max-h-[65vh]">
        {content === null ? (
          <p className="text-slate-400 animate-pulse">Caricamento preview...</p>
        ) : (
          <div className="prose prose-invert prose-sm max-w-none">
            <ReactMarkdown remarkPlugins={[remarkGfm]}>{content}</ReactMarkdown>
          </div>
        )}
      </div>
    </div>
  );
}
