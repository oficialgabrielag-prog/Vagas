import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, MapPin, UserRound, ArrowRight, Briefcase } from 'lucide-react';
import { UserProfile } from '../lib/types';

interface CandidatesHorizontalCarouselProps {
  candidates: UserProfile[];
  onSelectCandidate?: (candidate: UserProfile) => void;
  onViewAll?: () => void;
}

export const CandidatesHorizontalCarousel: React.FC<CandidatesHorizontalCarouselProps> = ({ candidates, onSelectCandidate, onViewAll }) => {
  const ref = useRef<HTMLDivElement>(null);
  const [left, setLeft] = useState(false);
  const [right, setRight] = useState(false);
  const update = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    setLeft(el.scrollLeft > 4);
    setRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  }, []);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    update();
    el.addEventListener('scroll', update, { passive: true });
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(update) : null;
    observer?.observe(el);
    return () => { el.removeEventListener('scroll', update); observer?.disconnect(); };
  }, [candidates, update]);
  const scroll = (direction: 'left' | 'right') => {
    const el = ref.current;
    if (!el) return;
    const card = el.querySelector<HTMLElement>('[data-carousel-card]');
    el.scrollBy({ left: (direction === 'left' ? -1 : 1) * (card ? card.offsetWidth + 16 : el.clientWidth * .85), behavior: 'smooth' });
  };
  const visible = candidates.filter(c => c && c.full_name?.trim()).slice(0, 12);
  if (!visible.length) return null;
  return (
    <section aria-label="Carrossel de profissionais" className="max-w-7xl mx-auto px-4 sm:px-6 my-9 space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-2xl bg-[#EFF6FF] border border-[#D8E7FA] text-[#1877F2] grid place-items-center shrink-0"><UserRound size={20}/></div>
          <div className="min-w-0"><h2 className="text-base sm:text-lg font-extrabold text-[#111827]">Profissionais em destaque</h2><p className="text-xs text-[#667085] mt-0.5 hidden sm:block">Conheça talentos e competências da região</p></div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {onViewAll && <button type="button" onClick={onViewAll} className="text-xs font-bold text-[#1877F2] min-h-10 px-1 hover:underline">Ver todos</button>}
          <button type="button" onClick={() => scroll('left')} disabled={!left} aria-label="Profissionais anteriores" className="w-9 h-9 rounded-full border border-[#D8E7FA] bg-white text-[#1877F2] grid place-items-center disabled:opacity-35"><ChevronLeft size={18}/></button>
          <button type="button" onClick={() => scroll('right')} disabled={!right} aria-label="Mais profissionais" className="w-9 h-9 rounded-full border border-[#D8E7FA] bg-white text-[#1877F2] grid place-items-center disabled:opacity-35"><ChevronRight size={18}/></button>
        </div>
      </div>
      <div ref={ref} className="flex gap-4 overflow-x-auto snap-x snap-mandatory scroll-smooth pb-3 -mx-1 px-1" style={{ scrollbarWidth: 'thin', scrollbarColor: '#BFDBFE transparent' }}>
        {visible.map(person => (
          <button key={person.id} data-carousel-card type="button" onClick={() => onSelectCandidate?.(person)} disabled={!onSelectCandidate} className="text-left w-[min(78vw,275px)] sm:w-[260px] shrink-0 snap-start rounded-2xl border border-[#E5EAF1] bg-white p-4 shadow-[0_3px_14px_rgba(16,24,40,.05)] hover:border-[#93C5FD] hover:shadow-[0_10px_26px_rgba(24,119,242,.10)] transition-all disabled:cursor-default">
            <div className="flex items-center gap-3">
              <div className="w-14 h-14 rounded-full border-2 border-[#D8E7FA] bg-[#EFF6FF] overflow-hidden grid place-items-center text-[#1877F2] font-extrabold text-lg shrink-0">{person.avatar_url ? <img src={person.avatar_url} alt={person.full_name} loading="lazy" className="w-full h-full object-cover"/> : person.full_name.charAt(0).toUpperCase()}</div>
              <div className="min-w-0"><h3 className="text-sm font-extrabold text-[#111827] truncate">{person.full_name}</h3><p className="text-xs text-[#1877F2] font-semibold truncate">{person.headline || person.profession || 'Profissional'}</p></div>
            </div>
            <p className="mt-4 text-xs text-[#667085] flex items-center gap-1.5"><MapPin size={13} className="text-[#1877F2]"/>{person.municipality || 'Cunene'}</p>
            {person.skills?.length ? <div className="mt-3 flex flex-wrap gap-1.5">{person.skills.slice(0,3).map(skill => <span key={skill} className="text-[10px] font-semibold rounded-full bg-[#EFF6FF] text-[#245B9B] px-2.5 py-1">{skill}</span>)}</div> : <div className="mt-3 flex items-center gap-1.5 text-[11px] text-[#667085]"><Briefcase size={13} className="text-[#1877F2]"/>Perfil profissional</div>}
            <div className="mt-4 pt-3 border-t border-[#EEF1F5] flex items-center justify-between text-xs font-bold text-[#1877F2]"><span>Consultar perfil</span><ArrowRight size={15}/></div>
          </button>
        ))}
      </div>
    </section>
  );
};
