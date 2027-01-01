import { HelpCircle, X } from 'lucide-react';
import { translations, type Language } from '../i18n';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  lang: Language;
}

export function HelpModal({ isOpen, onClose, lang }: Props) {
  if (!isOpen) return null;
  const t = translations[lang];

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-slate-900 border border-slate-800 w-full max-w-lg rounded-2xl p-6 shadow-2xl space-y-5 max-h-[90vh] overflow-y-auto"
      >
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2">
            <HelpCircle className="w-5 h-5 text-indigo-400" />
            <h2 className="text-base font-bold text-white">{t.helpTitle}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.helpClose}
            className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-3 text-xs leading-relaxed">
          <div className="bg-slate-950/60 border border-slate-800/80 rounded-xl p-3.5 space-y-1">
            <h3 className="font-bold text-emerald-400">{t.helpUsageTitle}</h3>
            <p className="text-slate-300">{t.helpUsageBody}</p>
          </div>

          <div className="bg-amber-500/10 border border-amber-500/20 rounded-xl p-3.5 space-y-1">
            <h3 className="font-bold text-amber-300">{t.helpWarnTitle}</h3>
            <p className="text-amber-300/90">{t.helpWarnBody}</p>
          </div>

          <div className="bg-slate-950/40 border border-slate-800/60 rounded-xl p-3.5 space-y-1">
            <h3 className="font-bold text-indigo-300">{t.helpModesTitle}</h3>
            <p className="text-slate-300">{t.helpModesBody}</p>
          </div>

          <div className="bg-slate-950/40 border border-slate-800/60 rounded-xl p-3.5 space-y-1">
            <h3 className="font-bold text-indigo-300">{t.helpDiffTitle}</h3>
            <p className="text-slate-300">{t.helpDiffBody}</p>
          </div>

          <div className="bg-slate-950/40 border border-slate-800/60 rounded-xl p-3.5 space-y-1">
            <h3 className="font-bold text-indigo-300">{t.helpSmoothTitle}</h3>
            <p className="text-slate-300">{t.helpSmoothBody}</p>
          </div>

          <div className="bg-slate-950/40 border border-slate-800/60 rounded-xl p-3.5 space-y-1">
            <h3 className="font-bold text-indigo-300">{t.helpEngineTitle}</h3>
            <p className="text-slate-300">{t.helpEngineBody}</p>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="w-full bg-slate-800 hover:bg-slate-700 text-white text-sm font-medium py-2.5 rounded-xl transition cursor-pointer"
        >
          {t.helpClose}
        </button>
      </div>
    </div>
  );
}
