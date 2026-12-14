import React, { useMemo } from 'react';
import { ArrowRight, Briefcase, Building2, MapPin, ShoppingBag, ImageOff } from 'lucide-react';
import { Job, MarketplaceProduct, UserProfile, CommunityPost } from '../lib/types';

interface GiantCinematicCarouselProps {
  jobs: Job[];
  products: MarketplaceProduct[];
  companies: UserProfile[];
  posts?: CommunityPost[];
  onSelectJob: (job: Job) => void;
  onSelectProduct: (product: MarketplaceProduct) => void;
  onSelectCompany: (company: UserProfile) => void;
  onNavigateTab: (tab: string) => void;
}

type Slide = {
  id: string;
  type: 'job' | 'product' | 'company';
  title: string;
  subtitle: string;
  location: string;
  image?: string;
  status?: string;
  action: () => void;
};

export const GiantCinematicCarousel: React.FC<GiantCinematicCarouselProps> = ({
  jobs = [], products = [], companies = [], onSelectJob, onSelectProduct, onSelectCompany
}) => {
  const slides = useMemo<Slide[]>(() => {
    const items: Slide[] = [];
    jobs.forEach(job => items.push({
      id: 'job-' + job.id, type: 'job', title: job.title || 'Vaga de emprego',
      subtitle: job.company_name || 'Empresa anunciante',
      location: job.municipality || 'Cunene',
      image: job.company_logo || undefined,
      status: job.status || 'Oportunidade',
      action: () => onSelectJob(job)
    }));
    companies.forEach(company => {
      const name = company.company_name || company.company?.name || company.full_name || 'Empresa registada';
      items.push({
        id: 'company-' + company.id, type: 'company', title: name,
        subtitle: company.industry || 'Empresa local',
        location: company.municipality || 'Cunene',
        image: company.cover_url || company.company?.cover_url || company.company_logo || company.avatar_url || undefined,
        status: 'Empresa',
        action: () => onSelectCompany(company)
      });
    });
    products.forEach(product => items.push({
      id: 'product-' + product.id, type: 'product', title: product.title || 'Produto',
      subtitle: product.price ? Number(product.price).toLocaleString('pt-AO') + ' Kz' : 'Preço sob consulta',
      location: product.municipality || 'Cunene',
      image: product.image_url || undefined,
      status: product.status || 'Disponível',
      action: () => onSelectProduct(product)
    }));
    return items;
  }, [jobs, products, companies, onSelectJob, onSelectProduct, onSelectCompany]);

  if (!slides.length) return null;
  const renderCard = (slide: Slide, duplicate = false) => {
    const Icon = slide.type === 'job' ? Briefcase : slide.type === 'company' ? Building2 : ShoppingBag;
    return (
      <button key={(duplicate ? 'copy-' : '') + slide.id} type="button" onClick={slide.action}
        aria-label={slide.title} tabIndex={duplicate ? -1 : 0}
        className="cv-loop-card group shrink-0 w-[270px] sm:w-[310px] h-[174px] sm:h-[190px] overflow-hidden rounded-2xl border border-[#E5EAF1] bg-white text-left shadow-[0_3px_14px_rgba(16,24,40,.06)] hover:border-[#93C5FD] hover:shadow-[0_8px_24px_rgba(24,119,242,.12)] transition-all">
        <div className="flex h-full">
          <div className="relative w-[104px] sm:w-[120px] shrink-0 bg-[#EFF6FF] overflow-hidden grid place-items-center">
            {slide.image ? <img src={slide.image} alt="" loading="lazy" decoding="async" className="w-full h-full object-cover" onError={e => { e.currentTarget.style.display = 'none'; }}/> : <Icon size={34} className="text-[#1877F2]"/>}
            <span className="absolute left-2 top-2 rounded-full bg-white/95 text-[#1877F2] text-[9px] font-extrabold px-2 py-1 uppercase">{slide.type === 'job' ? 'Vaga' : slide.type === 'company' ? 'Empresa' : 'Produto'}</span>
          </div>
          <div className="min-w-0 flex-1 p-3.5 flex flex-col">
            <span className="text-[10px] font-semibold text-[#1877F2] truncate">{slide.status}</span>
            <h3 className="mt-1 text-sm font-extrabold text-[#111827] leading-snug line-clamp-2">{slide.title}</h3>
            <p className="mt-1 text-xs text-[#667085] line-clamp-2">{slide.subtitle}</p>
            <div className="mt-auto flex items-center justify-between gap-2 pt-2">
              <span className="flex items-center gap-1 text-[10px] text-[#667085] truncate"><MapPin size={12} className="text-[#1877F2]"/>{slide.location}</span>
              <ArrowRight size={15} className="text-[#1877F2] shrink-0"/>
            </div>
          </div>
        </div>
      </button>
    );
  };

  return (
    <section aria-label="Empresas, produtos e vagas em destaque" className="w-full bg-white py-5 sm:py-6">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 mb-3 flex items-center justify-between gap-3">
        <div><h2 className="text-base sm:text-lg font-extrabold text-[#111827]">Descubra no CuneneVagas</h2><p className="text-xs text-[#667085] mt-0.5">Empresas, produtos e oportunidades da região</p></div>
        <span className="text-[10px] font-bold text-[#1877F2] bg-[#EFF6FF] rounded-full px-3 py-1.5">{slides.length} publicações</span>
      </div>
      <div className="cv-horizontal-loop overflow-hidden w-full" role="region" aria-label="Carrossel horizontal contínuo">
        <div className="cv-horizontal-loop-track flex w-max gap-3 sm:gap-4 px-3 py-2">
          {slides.map(slide => renderCard(slide))}
          {slides.map(slide => renderCard(slide, true))}
        </div>
      </div>
    </section>
  );
};
