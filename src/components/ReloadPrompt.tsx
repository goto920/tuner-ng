import { useState } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { RefreshCw, X } from 'lucide-react';
import { translations, type Language } from '../i18n';

interface Props {
  lang: Language;
}

export function ReloadPrompt({ lang }: Props) {
  const t = translations[lang];
  const [updating, setUpdating] = useState(false);
  const [needsRestart, setNeedsRestart] = useState(false);

  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegistered(r) {
      if (!r) return;
      setInterval(() => {
        if (navigator.onLine) r.update().catch(() => {});
      }, 60 * 60 * 1000);
      const onVis = () => {
        if (document.visibilityState === 'visible' && navigator.onLine) {
          r.update().catch(() => {});
        }
      };
      document.addEventListener('visibilitychange', onVis);
    },
    onRegisterError(error) {
      console.error('SW registration error', error);
    },
  });

  if (!needRefresh) return null;

  const handleUpdateClick = async () => {
    if (updating) return;
    setUpdating(true);
    setNeedsRestart(false);

    if (!('serviceWorker' in navigator)) {
      await updateServiceWorker(true).catch(() => {});
      setNeedRefresh(false);
      window.location.reload();
      return;
    }

    const container = navigator.serviceWorker;
    let settled = false;
    let timer: number | undefined;

    const cleanup = () => {
      if (timer !== undefined) window.clearTimeout(timer);
      container.removeEventListener('controllerchange', onControllerChange);
    };

    const reloadNow = () => {
      if (settled) return;
      settled = true;
      cleanup();
      setNeedRefresh(false);
      window.location.reload();
    };

    const onControllerChange = () => reloadNow();
    container.addEventListener('controllerchange', onControllerChange);

    try {
      // 押した瞬間の登録情報を取り直し、待機中の SW に直接 SKIP_WAITING を送る
      const reg = await container.getRegistration();
      if (reg?.waiting) {
        reg.waiting.postMessage({ type: 'SKIP_WAITING' });
      }
      // ライブラリ側の更新処理も併用
      await updateServiceWorker(true).catch(() => {});
    } catch {
      // タイムアウト判定に任せる
    }

    // controllerchange を取りこぼした場合のフォールバック確認
    timer = window.setTimeout(async () => {
      if (settled) return;
      const latest = await container.getRegistration().catch(() => undefined);
      if (!latest?.waiting) {
        reloadNow();
      } else {
        settled = true;
        cleanup();
        setUpdating(false);
        setNeedsRestart(true);
      }
    }, 1500);
  };

  return (
    <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 w-[92%] max-w-md">
      <div className="bg-slate-900 border border-indigo-500/50 text-slate-100 p-4 rounded-2xl shadow-2xl shadow-indigo-950/80 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-full bg-indigo-600/20 text-indigo-400 flex items-center justify-center shrink-0">
            <RefreshCw className={`w-4 h-4 ${updating ? 'animate-spin' : ''}`} />
          </div>
          <div>
            <p className="text-xs font-semibold text-white">{t.updateAvailableTitle}</p>
            <p className="text-[11px] text-slate-400">
              {needsRestart ? t.updateNeedsRestart : t.updateAvailableDesc}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={updating}
            onClick={handleUpdateClick}
            className="bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white text-xs font-bold px-3 py-1.5 rounded-lg transition active:scale-95 cursor-pointer shadow"
          >
            {updating ? t.btnUpdating : t.btnUpdateNow}
          </button>
          <button
            type="button"
            onClick={() => setNeedRefresh(false)}
            aria-label={t.helpClose}
            className="text-slate-400 hover:text-slate-200 p-1.5 rounded-lg hover:bg-slate-800 transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
