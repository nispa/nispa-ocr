interface Props {
  filename: string;
  onConfirm: () => void;
  onCancel: () => void;
}

export default function ConfirmNewJobModal({ filename, onConfirm, onCancel }: Props) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
      <div className="bg-slate-800 border border-slate-700 rounded-2xl p-8 max-w-md w-full mx-4 shadow-2xl">
        <h2 className="text-lg font-semibold text-slate-100 mb-2">Nuova conversione</h2>
        <p className="text-slate-400 text-sm mb-6">
          Il lavoro corrente (<span className="text-slate-200 font-mono">{filename}</span>) verrà cancellato definitivamente dal server. Continuare?
        </p>
        <div className="flex gap-3 justify-end">
          <button
            onClick={onCancel}
            className="px-4 py-2 rounded-lg bg-slate-700 hover:bg-slate-600 text-sm transition-colors"
          >
            Annulla
          </button>
          <button
            onClick={onConfirm}
            className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-500 text-sm font-semibold transition-colors"
          >
            Sì, cancella e ricomincia
          </button>
        </div>
      </div>
    </div>
  );
}
