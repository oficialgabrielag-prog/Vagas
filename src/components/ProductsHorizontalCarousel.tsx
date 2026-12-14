import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ShoppingBag, ChevronLeft, ChevronRight, MapPin, ArrowRight } from 'lucide-react';
import { MarketplaceProduct } from '../lib/types';

interface ProductsHorizontalCarouselProps {
  products: MarketplaceProduct[];
  onSelectProduct: (product: MarketplaceProduct) => void;
  onViewAll?: () => void;
  title?: string;
  subtitle?: string;
}

export const ProductsHorizontalCarousel: React.FC<ProductsHorizontalCarouselProps> = ({
  products, onSelectProduct, onViewAll,
  title = 'Produtos & Serviços no Marketplace',
  subtitle = 'Catálogo de artigos, equipamentos e serviços disponíveis no Cunene'
}) => {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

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
  }, [products, updateScrollButtons]);

  const scroll = (direction: 'left' | 'right') => {
    const el = scrollRef.current;
    if (!el) return;
    const card = el.querySelector<HTMLElement>('[data-carousel-card]');
    const amount = card ? card.offsetWidth + 16 : Math.round(el.clientWidth * 0.85);
    el.scrollBy({ left: direction === 'left' ? -amount : amount, behavior: 'smooth' });
  };

  const available = products.filter(p => {
    if (p.is_active === false) return false;
    return !['sold', 'vendido', 'inactive', 'inativo'].includes(String(p.status || '').toLowerCase().trim());
  });
  const displayProducts = available.length ? available : products;
  if (!displayProducts.length) return null;

  return (
    <section aria-label="Carrossel de produtos do Marketplace" className="max-w-7xl mx-auto px-4 sm:px-6 my-9 space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-2xl bg-[#EFF6FF] border border-[#D8E7FA] text-[#1877F2] flex items-center justify-center shrink-0"><ShoppingBag className="w-5 h-5"/></div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap"><h2 className="text-base sm:text-lg font-extrabold text-[#111827] tracking-tight">{title}</h2><span className="text-[10px] font-bold text-[#1877F2] bg-[#EFF6FF] px-2.5 py-1 rounded-full">{displayProducts.length} produtos</span></div>
            <p className="text-xs text-[#667085] mt-0.5 hidden sm:block">{subtitle}</p>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {onViewAll && <button type="button" onClick={onViewAll} className="text-xs font-bold text-[#1877F2] hover:underline min-h-10 px-1">Ver todos</button>}
          <button type="button" onClick={() => scroll('left')} disabled={!canScrollLeft} aria-label="Produtos anteriores" className="w-9 h-9 rounded-full border border-[#D8E7FA] bg-white text-[#1877F2] grid place-items-center hover:bg-[#EFF6FF] disabled:opacity-35 disabled:cursor-not-allowed"><ChevronLeft size={18}/></button>
          <button type="button" onClick={() => scroll('right')} disabled={!canScrollRight} aria-label="Mais produtos" className="w-9 h-9 rounded-full border border-[#D8E7FA] bg-white text-[#1877F2] grid place-items-center hover:bg-[#EFF6FF] disabled:opacity-35 disabled:cursor-not-allowed"><ChevronRight size={18}/></button>
        </div>
      </div>
      <div ref={scrollRef} className="flex gap-4 overflow-x-auto snap-x snap-mandatory scroll-smooth pb-3 -mx-1 px-1" style={{ scrollbarWidth: 'thin', scrollbarColor: '#BFDBFE transparent' }}>
        {displayProducts.map(product => {
          const hasImage = Boolean(product.image_url) && !failedImages[product.id];
          return (
            <button key={product.id} data-carousel-card type="button" onClick={() => onSelectProduct(product)} className="text-left w-[min(76vw,260px)] sm:w-[250px] shrink-0 snap-start overflow-hidden rounded-2xl border border-[#E5EAF1] bg-white shadow-[0_3px_14px_rgba(16,24,40,.05)] hover:border-[#93C5FD] hover:shadow-[0_10px_26px_rgba(24,119,242,.10)] transition-all focus-visible:outline-2 focus-visible:outline-[#1877F2]">
              <div className="relative aspect-[4/3] bg-[#F5F8FC] overflow-hidden grid place-items-center">
                {hasImage ? <img src={product.image_url} alt={product.title} loading="lazy" referrerPolicy="no-referrer" className="w-full h-full object-cover transition-transform duration-300 hover:scale-[1.03]" onError={() => setFailedImages(prev => ({...prev, [product.id]: true}))}/> : <div className="flex flex-col items-center gap-2 text-[#98A2B3]"><ShoppingBag size={30}/><span className="text-[11px]">Imagem indisponível</span></div>}
                <span className="absolute top-2 right-2 rounded-full bg-white/95 border border-[#E5EAF1] text-[#475467] text-[10px] font-semibold px-2 py-1 flex items-center gap-1"><MapPin size={11} className="text-[#1877F2]"/>{product.municipality || 'Cunene'}</span>
              </div>
              <div className="p-3.5">
                <h3 className="text-sm font-bold text-[#111827] line-clamp-2 min-h-10">{product.title}</h3>
                <strong className="block mt-2 text-base text-[#1877F2]">{product.price ? `${Number(product.price).toLocaleString('pt-AO')} Kz` : 'Sob consulta'}</strong>
                <div className="mt-3 pt-3 border-t border-[#EEF1F5] flex items-center justify-between text-xs font-bold text-[#1877F2]"><span>Ver produto</span><ArrowRight size={15}/></div>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
};
