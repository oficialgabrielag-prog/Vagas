import React from 'react';
import { Award, ShieldCheck } from 'lucide-react';
import { MarketplaceProduct, UserProfile } from '../lib/types';
import { MarketplaceMonetizationPanel } from '../components/MarketplaceMonetizationPanel';

interface PlansPageProps {
  currentUser: UserProfile | null;
  products: MarketplaceProduct[];
}

export const PlansPage: React.FC<PlansPageProps> = ({ currentUser, products }) => (
  <main className="cv-light-page cv-plans-page min-h-[100dvh] w-full bg-white px-3 py-6 text-slate-900 sm:px-6 lg:px-8 sm:py-9">
    <div className="mx-auto w-full max-w-[1600px] space-y-5">
      <header className="cv-plans-hero rounded-3xl border border-blue-100 bg-gradient-to-r from-white to-blue-50/70 p-6 sm:p-8 lg:p-10">
        <div className="flex items-start gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#0866FF] text-white"><Award size={22}/></div>
          <div>
            <p className="text-xs font-black uppercase tracking-[.16em] text-[#0866FF]">CuneneVagas</p>
            <h1 className="mt-1 text-2xl font-black tracking-tight sm:text-3xl">Planos e divulgação</h1>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-600">Escolhe o benefício que melhor serve o teu negócio. Os pedidos são analisados e activados manualmente após confirmação do pagamento.</p>
          </div>
        </div>
        <div className="mt-4 flex items-center gap-2 text-xs font-semibold text-slate-500"><ShieldCheck size={15} className="text-[#0866FF]"/> Pagamento verificado antes da activação</div>
      </header>
      <MarketplaceMonetizationPanel currentUser={currentUser} products={products}/>
    </div>
  </main>
);
