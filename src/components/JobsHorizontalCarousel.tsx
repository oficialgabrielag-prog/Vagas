import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Briefcase, ChevronLeft, ChevronRight, MapPin, ArrowRight } from 'lucide-react';
import { Job } from '../lib/types';

interface JobsHorizontalCarouselProps {
  jobs: Job[];
  onSelectJob: (job: Job) => void;
  onViewAll?: () => void;
  title?: string;
  subtitle?: string;
}

export const JobsHorizontalCarousel: React.FC<JobsHorizontalCarouselProps> = ({
  jobs, onSelectJob, onViewAll,
  title = 'Todas as Vagas Ativas',
  subtitle = 'Oportunidades profissionais e contratações abertas no Cunene'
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
    return () => {
      el.removeEventListener('scroll', updateScrollButtons);
      observer?.disconnect();
    };
  }, [jobs, updateScrollButtons]);

  const scroll = (direction: 'left' | 'right') => {
    const el = scrollRef.current;
    if (!el) return;
    const card = el.querySelector<HTMLElement>('[data-carousel-card]');
    const amount = card ? card.offsetWidth + 16 : Math.round(el.clientWidth * 0.85);
    el.scrollBy({ left: direction === 'left' ? -amount : amount, behavior: 'smooth' });
  };

  const activeJobs = jobs.filter(j => !['closed', 'fechada', 'inactive', 'inativa'].includes(String(j.status || '').toLowerCase()));
  const displayJobs = activeJobs.length ? activeJobs : jobs;
  if (!displayJobs.length) return null;

  return (
    <section aria-label="Carrossel de vagas de emprego" className="max-w-7xl mx-auto px-4 sm:px-6 my-9 space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-2xl bg-[#EFF6FF] border border-[#D8E7FA] text-[#1877F2] flex items-center justify-center shrink-0"><Briefcase className="w-5 h-5" /></div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-base sm:text-lg font-extrabold text-[#111827] tracking-tight">{title}</h2>
              <span className="text-[10px] font-bold text-[#1877F2] bg-[#EFF6FF] px-2.5 py-1 rounded-full">{displayJobs.length} vagas</span>
            </div>
            <p className="text-xs text-[#667085] mt-0.5 hidden sm:block">{subtitle}</p>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {onViewAll && <button type="button" onClick={onViewAll} className="text-xs font-bold text-[#1877F2] hover:underline min-h-10 px-1">Ver todas</button>}
          <button type="button" onClick={() => scroll('left')} disabled={!canScrollLeft} aria-label="Vagas anteriores" className="w-9 h-9 rounded-full border border-[#D8E7FA] bg-white text-[#1877F2] grid place-items-center hover:bg-[#EFF6FF] disabled:opacity-35 disabled:cursor-not-allowed"><ChevronLeft size={18}/></button>
          <button type="button" onClick={() => scroll('right')} disabled={!canScrollRight} aria-label="Mais vagas" className="w-9 h-9 rounded-full border border-[#D8E7FA] bg-white text-[#1877F2] grid place-items-center hover:bg-[#EFF6FF] disabled:opacity-35 disabled:cursor-not-allowed"><ChevronRight size={18}/></button>
        </div>
      </div>
      <div ref={scrollRef} className="flex gap-4 overflow-x-auto snap-x snap-mandatory scroll-smooth pb-3 -mx-1 px-1" style={{ scrollbarWidth: 'thin', scrollbarColor: '#BFDBFE transparent' }}>
        {displayJobs.map(job => (
          <button key={job.id} data-carousel-card type="button" onClick={() => onSelectJob(job)} className="text-left w-[min(82vw,310px)] sm:w-[300px] shrink-0 snap-start rounded-2xl border border-[#E5EAF1] bg-white p-4 shadow-[0_3px_14px_rgba(16,24,40,.05)] hover:border-[#93C5FD] hover:shadow-[0_10px_26px_rgba(24,119,242,.10)] transition-all focus-visible:outline-2 focus-visible:outline-[#1877F2]">
            <div className="flex items-start justify-between gap-3">
              <div className="w-12 h-12 rounded-xl border border-[#E5EAF1] bg-[#F5F8FC] overflow-hidden grid place-items-center text-[#1877F2] font-extrabold shrink-0">
                {job.company_logo ? <img src={job.company_logo} alt={job.company_name || 'Empresa'} className="w-full h-full object-cover"/> : (job.company_name?.charAt(0) || 'C').toUpperCase()}
              </div>
              <span className="text-[10px] font-bold text-[#1877F2] bg-[#EFF6FF] rounded-full px-2.5 py-1 max-w-[145px] truncate">{job.category || 'Oportunidade'}</span>
            </div>
            <h3 className="mt-4 text-sm font-extrabold text-[#111827] line-clamp-2 min-h-10">{job.title}</h3>
            <p className="text-xs text-[#667085] mt-1 truncate">{job.company_name || 'Empresa anunciante'}</p>
            <div className="mt-4 pt-3 border-t border-[#EEF1F5] flex items-center justify-between gap-2 text-xs">
              <span className="flex items-center gap-1.5 text-[#667085] min-w-0"><MapPin size={14} className="text-[#1877F2] shrink-0"/><span className="truncate">{job.municipality || 'Cunene'}</span></span>
              <strong className="text-[#1877F2] whitespace-nowrap">{job.salary_min && job.salary_max ? `${job.salary_min.toLocaleString()} ${job.salary_currency || 'AOA'}` : 'A combinar'}</strong>
            </div>
            <div className="mt-4 flex items-center justify-between text-xs font-bold text-[#1877F2]"><span>Ver oportunidade</span><ArrowRight size={15}/></div>
          </button>
        ))}
      </div>
    </section>
  );
};
