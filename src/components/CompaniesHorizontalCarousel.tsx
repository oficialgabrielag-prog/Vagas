import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Building2, ChevronLeft, ChevronRight, ShieldCheck, MapPin, Briefcase, ArrowRight, Star } from 'lucide-react';
import { UserProfile } from '../lib/types';
import { StoreService } from '../lib/store';

interface CompaniesHorizontalCarouselProps {
  companies: UserProfile[];
  onSelectCompany: (company: UserProfile) => void;
  onViewAll?: () => void;
  title?: string;
  subtitle?: string;
}

export const CompaniesHorizontalCarousel: React.FC<CompaniesHorizontalCarouselProps> = ({
  companies, onSelectCompany, onViewAll,
  title = 'Empresas Registadas na Plataforma',
  subtitle = 'Conheça as empresas, produtores e empregadores locais no Cunene'
}) => {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);
  const updateScrollButtons = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 4);
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  }, []);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    updateScrollButtons();
    el.addEventListener('scroll', updateScrollButtons, { passive: true });
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(updateScrollButtons) : null;
    observer?.observe(el);
    return () => { el.removeEventListener('scroll', updateScrollButtons); observer?.disconnect(); };
  }, [companies, updateScrollButtons]);

  const scroll = (direction: 'left' | 'right') => {
    const el = scrollRef.current;
    if (!el) return;
    const card = el.querySelector<HTMLElement>('[data-carousel-card]');
    const amount = card ? card.offsetWidth + 16 : Math.round(el.clientWidth * 0.85);
    el.scrollBy({ left: direction === 'left' ? -amount : amount, behavior: 'smooth' });
  };

  if (!companies?.length) return null;
  return (
    <section aria-label="Carrossel de empresas registadas" className="max-w-7xl mx-auto px-4 sm:px-6 my-9 space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-2xl bg-[#EFF6FF] border border-[#D8E7FA] text-[#1877F2] flex items-center justify-center shrink-0"><Building2 className="w-5 h-5"/></div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap"><h2 className="text-base sm:text-lg font-extrabold text-[#111827] tracking-tight">{title}</h2><span className="text-[10px] font-bold text-[#1877F2] bg-[#EFF6FF] px-2.5 py-1 rounded-full">{companies.length} empresas</span></div>
            <p className="text-xs text-[#667085] mt-0.5 hidden sm:block">{subtitle}</p>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {onViewAll && <button type="button" onClick={onViewAll} className="text-xs font-bold text-[#1877F2] hover:underline min-h-10 px-1">Ver todas</button>}
          <button type="button" onClick={() => scroll('left')} disabled={!canScrollLeft} aria-label="Empresas anteriores" className="w-9 h-9 rounded-full border border-[#D8E7FA] bg-white text-[#1877F2] grid place-items-center hover:bg-[#EFF6FF] disabled:opacity-35 disabled:cursor-not-allowed"><ChevronLeft size={18}/></button>
          <button type="button" onClick={() => scroll('right')} disabled={!canScrollRight} aria-label="Mais empresas" className="w-9 h-9 rounded-full border border-[#D8E7FA] bg-white text-[#1877F2] grid place-items-center hover:bg-[#EFF6FF] disabled:opacity-35 disabled:cursor-not-allowed"><ChevronRight size={18}/></button>
        </div>
      </div>
      <div ref={scrollRef} className="flex gap-4 overflow-x-auto snap-x snap-mandatory scroll-smooth pb-3 -mx-1 px-1" style={{ scrollbarWidth: 'thin', scrollbarColor: '#BFDBFE transparent' }}>
        {companies.map(company => {
          const name = company.company_name || company.company?.name || company.full_name || 'Empresa';
          const logo = company.company?.logo_url || company.company_logo || company.avatar_url;
          const cover = company.company?.cover_url || company.cover_url;
          const municipality = company.municipality || company.company?.municipality || 'Cunene';
          const industry = company.industry || company.company?.industry || 'Comércio e serviços';
          const rating = StoreService.getCompanyRatingStats(company.id);
          const partner = StoreService.isUserPartner(company.id).isPartner;
          return (
            <button key={company.id} data-carousel-card type="button" onClick={() => onSelectCompany(company)} className="text-left w-[min(78vw,280px)] sm:w-[270px] shrink-0 snap-start overflow-hidden rounded-2xl border border-[#E5EAF1] bg-white shadow-[0_3px_14px_rgba(16,24,40,.05)] hover:border-[#93C5FD] hover:shadow-[0_10px_26px_rgba(24,119,242,.10)] transition-all focus-visible:outline-2 focus-visible:outline-[#1877F2]">
              <div className="h-20 bg-gradient-to-r from-[#EAF3FF] to-[#F5F8FC] relative overflow-hidden">
                {cover && <img src={cover} alt="" className="w-full h-full object-cover" onError={e => { e.currentTarget.style.display = 'none'; }}/>}
                <span className="absolute top-2 right-2 rounded-full bg-white/95 border border-[#E5EAF1] text-[#475467] text-[10px] font-semibold px-2 py-1 flex items-center gap-1"><MapPin size={11} className="text-[#1877F2]"/>{municipality}</span>
              </div>
              <div className="px-4 pb-4">
                <div className="-mt-7 mb-3 w-14 h-14 rounded-2xl border-4 border-white bg-[#EFF6FF] shadow-sm overflow-hidden grid place-items-center text-lg font-extrabold text-[#1877F2]">{logo ? <img src={logo} alt={name} className="w-full h-full object-cover"/> : name.charAt(0).toUpperCase()}</div>
                <div className="flex items-center gap-1.5"><h3 className="text-sm font-extrabold text-[#111827] truncate">{name}</h3><ShieldCheck size={15} className="text-[#1877F2] shrink-0"/></div>
                <p className="mt-1 text-xs text-[#667085] flex items-center gap-1.5 truncate"><Briefcase size={13} className="text-[#1877F2] shrink-0"/>{industry}</p>
                <div className="mt-3 flex items-center justify-between gap-2">
                  <span className="text-[11px] flex items-center gap-1 text-[#667085]"><Star size={12} className="fill-[#F5B942] text-[#F5B942]"/><strong className="text-[#344054]">{rating.average.toFixed(1)}</strong><span>({rating.count})</span></span>
                  {partner && <span className="text-[10px] font-bold text-[#1877F2] bg-[#EFF6FF] px-2 py-1 rounded-full">Parceiro</span>}
                </div>
                {company.bio && <p className="mt-2 text-[11px] leading-relaxed text-[#667085] line-clamp-2">{company.bio}</p>}
                <div className="mt-4 pt-3 border-t border-[#EEF1F5] flex items-center justify-between text-xs font-bold text-[#1877F2]"><span>Ver empresa</span><ArrowRight size={15}/></div>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
};
