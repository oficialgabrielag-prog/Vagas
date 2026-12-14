import React, { useState } from 'react';
import { Download, X, Share, Smartphone } from 'lucide-react';
import { usePWAInstall } from '../lib/usePWAInstall';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled || (!isInstallable && !isIOS)) return null;

  const handleInstall = async () => {
    if (isIOS) { setShowGuide(true); return; }
    const success = await install();
    if (!success) setShowGuide(true);
  };

  return (
    <>
      <button type="button" onClick={handleInstall}
        className="cv-pwa-install inline-flex min-h-10 items-center gap-2 rounded-xl border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-extrabold text-[#0866FF] shadow-sm transition hover:bg-[#0866FF] hover:text-white active:scale-[.98]"
        title="Instalar CuneneVagas no dispositivo" aria-label="Instalar aplicação CuneneVagas">
        <Download size={17} strokeWidth={2.5}/>
        <span className="hidden sm:inline">Instalar app</span>
      </button>

      {showGuide && (
        <div className="fixed inset-0 z-[10000] flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-labelledby="pwa-guide-title">
          <div className="w-full max-w-sm rounded-3xl border border-blue-100 bg-white p-6 text-slate-800 shadow-2xl">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <span className="grid h-11 w-11 place-items-center rounded-2xl bg-blue-50 text-[#0866FF]"><Smartphone size={22}/></span>
                <div><h3 id="pwa-guide-title" className="font-black text-slate-900">Instalar CuneneVagas</h3><p className="text-xs text-slate-500">Acesso rápido no ecrã inicial</p></div>
              </div>
              <button type="button" onClick={() => setShowGuide(false)} aria-label="Fechar" className="rounded-full p-2 text-slate-500 hover:bg-blue-50 hover:text-[#0866FF]"><X size={19}/></button>
            </div>
            {isIOS ? (
              <ol className="space-y-3 rounded-2xl bg-blue-50 p-4 text-sm text-slate-700">
                <li className="flex gap-2"><Share size={17} className="shrink-0 text-[#0866FF]"/> Toque em Partilhar no Safari.</li>
                <li>2. Escolha “Adicionar ao ecrã principal”.</li>
                <li>3. Confirme em “Adicionar”.</li>
              </ol>
            ) : (
              <ol className="list-decimal space-y-2 rounded-2xl bg-blue-50 p-4 pl-8 text-sm text-slate-700">
                <li>Abra o menu do navegador (três pontos).</li>
                <li>Escolha “Instalar aplicação” ou “Adicionar ao ecrã principal”.</li>
                <li>Confirme a instalação.</li>
              </ol>
            )}
            <button type="button" onClick={() => setShowGuide(false)} className="mt-5 w-full rounded-xl bg-[#0866FF] px-4 py-3 text-sm font-bold text-white hover:bg-blue-700">Entendi</button>
          </div>
        </div>
      )}
    </>
  );
};
