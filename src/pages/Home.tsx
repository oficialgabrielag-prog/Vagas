import React, { useState, useMemo, useEffect } from 'react';
import { 
  Briefcase, Search, MapPin, Building2, TrendingUp, Sparkles, 
  ArrowRight, Plus, ShoppingBag, ShieldCheck, CheckCircle2, 
  DollarSign, Clock, ChevronRight, Bell, Filter, Star, GraduationCap, Newspaper, UserRound
} from 'lucide-react';
import { Job, MarketplaceProduct, CommunityPost, UserProfile, PlatformStats, ExamAttempt, CUNENE_MUNICIPALITIES } from '../lib/types';
import { StoreService } from '../lib/store';
import { GiantCinematicCarousel } from '../components/GiantCinematicCarousel';
import { StoriesBar } from '../components/StoriesBar';
import { CompaniesHorizontalCarousel } from '../components/CompaniesHorizontalCarousel';
import { JobsHorizontalCarousel } from '../components/JobsHorizontalCarousel';
import { ProductsHorizontalCarousel } from '../components/ProductsHorizontalCarousel';
import { CandidatesHorizontalCarousel } from '../components/CandidatesHorizontalCarousel';
import '../components/platform-modules.css';

interface HomeProps {
  jobs: Job[];
  products: MarketplaceProduct[];
  posts?: CommunityPost[];
  companies: UserProfile[];
  featuredCandidates?: UserProfile[];
  isLoading?: boolean;
  setCurrentTab: (tab: string) => void;
  onSelectJob: (job: Job) => void;
  onSelectCompany: (company: UserProfile) => void;
  onSelectCandidate?: (candidate: UserProfile) => void;
  onSelectPost?: (post: CommunityPost) => void;
  onSelectProduct?: (product: MarketplaceProduct) => void;
  currentUser: UserProfile | null;
  onOpenAuth?: () => void;
}

export const Home: React.FC<HomeProps> = ({
  jobs = [],
  products = [],
  posts = [],
  companies = [],
  featuredCandidates = [],
  isLoading = false,
  setCurrentTab,
  onSelectJob,
  onSelectCompany,
  onSelectCandidate,
  onSelectProduct,
  onSelectPost,
  currentUser,
  onOpenAuth
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedMunicipality, setSelectedMunicipality] = useState('Todos');
  const [failedProductImages, setFailedProductImages] = useState<Record<string, boolean>>({});
  const [failedCandidateImages, setFailedCandidateImages] = useState<Record<string, boolean>>({});

  const visibleFeaturedCandidates = useMemo(() => {
    return featuredCandidates
      .filter((c) => c && c.full_name && c.full_name.trim().length > 1)
      ;
  }, [featuredCandidates]);

  // Attempts for merit ranking
  const [attempts, setAttempts] = useState<ExamAttempt[]>(() => StoreService.getExamAttempts());

  React.useEffect(() => {
    setAttempts(StoreService.getExamAttempts());
  }, []);

  // Real canonical platform statistics from Supabase
  const [platformStats, setPlatformStats] = useState<PlatformStats | null>(null);

  useEffect(() => {
    let isMounted = true;
    const fetchStats = () => {
      StoreService.getPlatformUserStats().then(stats => {
        if (isMounted) setPlatformStats(stats);
      });
    };
    fetchStats();

    const handleStatsUpdate = (e: any) => {
      if (e.detail?.stats && isMounted) {
        setPlatformStats(e.detail.stats);
      } else {
        fetchStats();
      }
    };

    window.addEventListener('cunene_user_stats_updated', handleStatsUpdate);

    return () => {
      isMounted = false;
      window.removeEventListener('cunene_user_stats_updated', handleStatsUpdate);
    };
  }, []);

  // Featured active jobs (up to 3)
  const featuredJobs = useMemo(() => {
    const active = jobs.filter(j => !['closed', 'fechada', 'inactive', 'inativa'].includes(String(j.status || '').toLowerCase()));
    return (active.length > 0 ? active : jobs).slice(0, 3);
  }, [jobs]);

  const [activeCampaigns, setActiveCampaigns] = useState<any[]>(() => StoreService.getFeaturedCampaigns().filter(c => c.status === 'active'));

  useEffect(() => {
    const handleCampaignsUpdate = (e: any) => {
      const all = e.detail?.campaigns || StoreService.getFeaturedCampaigns();
      setActiveCampaigns(all.filter((c: any) => c.status === 'active'));
    };
    window.addEventListener('cunene_campaigns_updated', handleCampaignsUpdate);
    return () => window.removeEventListener('cunene_campaigns_updated', handleCampaignsUpdate);
  }, []);

  // Featured products (up to 4) - aceita qualquer produto não vendido/inativo
  const featuredProducts = useMemo(() => {
    const isAvailableProd = (p: MarketplaceProduct) => {
      if (p.is_active === false) return false;
      const st = String(p.status || '').toLowerCase().trim();
      return !['sold', 'vendido', 'inactive', 'inativo'].includes(st);
    };
    const sponsoredProdIds = activeCampaigns.filter(c => c.type === 'product').map(c => c.target_id);
    const sponsored = products.filter(p => sponsoredProdIds.includes(p.id) && isAvailableProd(p));
    const others = products.filter(p => !sponsoredProdIds.includes(p.id) && isAvailableProd(p));
    const combined = [...sponsored, ...others];
    return (combined.length > 0 ? combined : products).slice(0, 4);
  }, [products, activeCampaigns]);

  // Featured companies (up to 4)
  const featuredCompanies = useMemo(() => {
    const sponsoredCompIds = activeCampaigns.filter(c => c.type === 'company').map(c => c.target_id);
    const sponsored = companies.filter(c => sponsoredCompIds.includes(c.id));
    const others = companies.filter(c => !sponsoredCompIds.includes(c.id));
    return [...sponsored, ...others].slice(0, 4);
  }, [companies, activeCampaigns]);

  return (
    <div className="cv-light-page cv-home-page min-h-screen bg-[#FFFFFF] font-sans antialiased text-[#17233B] pb-32 space-y-10 pt-0">

      {/* Cabeçalho editorial da plataforma */}
      <div className="bg-[#FFFFFF] pt-6 pb-4 px-6 max-w-5xl mx-auto border-b border-[#1877F2]/20">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-1">
            <span className="text-[11px] font-black uppercase tracking-widest text-[#1877F2]">
              EMPREGO • NEGÓCIOS • OPORTUNIDADES
            </span>
            <h1 className="text-3xl sm:text-5xl font-black text-[#1877F2] tracking-tight font-display">
              Oportunidades do Cunene
            </h1>
          </div>
          <p className="text-xs sm:text-sm text-[#667085] max-w-md leading-relaxed">
            Encontra oportunidades de trabalho, conhece empresas locais e acompanha o que acontece na comunidade.
          </p>
        </div>
      </div>

      {/* CARROSSEL GIGANTE CINEMATOGRÁFICO EDITORIAL */}
      <div className="w-full overflow-hidden shadow-2xl border-y border-[#1877F2]/25">
        <GiantCinematicCarousel 
          jobs={jobs}
          products={products}
          companies={companies}
          posts={posts}
          onSelectJob={onSelectJob}
          onSelectProduct={prod => onSelectProduct && onSelectProduct(prod)}
          onSelectCompany={onSelectCompany}
          onNavigateTab={setCurrentTab}
        />
      </div>

      {/* BARRA DE STORIES */}
      <div className="max-w-5xl mx-auto px-4">
        <StoriesBar
          onNavigateTab={setCurrentTab}
          jobs={jobs}
          products={products}
          companies={companies}
          featuredCandidates={featuredCandidates}
          posts={posts}
        />
      </div>

      {/* Acesso rápido às principais áreas da plataforma */}
      <div className="max-w-5xl mx-auto px-4">
        <div className="cv-home-shortcuts grid grid-cols-3 sm:grid-cols-3 md:grid-cols-6 gap-2 sm:gap-4">
          <button 
            onClick={() => setCurrentTab('jobs')}
            className="cv-card-pressable bg-[#FFFFFF] hover:bg-[#F5F8FC] border border-[#1877F2]/25 hover:border-[#1877F2] p-3 sm:p-4 rounded-2xl flex flex-col items-center text-center gap-2 transition-all shadow-md hover:shadow-[#1877F2]/15 group cursor-pointer active:scale-[0.96]"
          >
            <div className="w-10 h-10 rounded-xl bg-[#EAF3FF] text-[#1877F2] border border-[#1877F2]/30 flex items-center justify-center group-hover:scale-110 transition">
              <Briefcase className="w-5 h-5 text-[#1877F2]" />
            </div>
            <div>
              <div className="text-[11px] sm:text-xs font-bold text-[#1877F2] leading-tight">Vagas</div>
              <div className="text-[9px] text-[#A89D8B] hidden sm:block">Emprego</div>
            </div>
          </button>

          <button 
            onClick={() => setCurrentTab('marketplace')}
            className="cv-card-pressable bg-[#FFFFFF] hover:bg-[#F5F8FC] border border-[#1877F2]/25 hover:border-[#1877F2] p-3 sm:p-4 rounded-2xl flex flex-col items-center text-center gap-2 transition-all shadow-md hover:shadow-[#1877F2]/15 group cursor-pointer active:scale-[0.96]"
          >
            <div className="w-10 h-10 rounded-xl bg-[#EAF3FF] text-[#1877F2] border border-[#1877F2]/30 flex items-center justify-center group-hover:scale-110 transition">
              <ShoppingBag className="w-5 h-5 text-[#1877F2]" />
            </div>
            <div>
              <div className="text-[11px] sm:text-xs font-bold text-[#1877F2] leading-tight">Marketplace</div>
              <div className="text-[9px] text-[#A89D8B] hidden sm:block">Negócios</div>
            </div>
          </button>

          <button 
            onClick={() => setCurrentTab('companies')}
            className="cv-card-pressable bg-[#FFFFFF] hover:bg-[#F5F8FC] border border-[#1877F2]/25 hover:border-[#1877F2] p-3 sm:p-4 rounded-2xl flex flex-col items-center text-center gap-2 transition-all shadow-md hover:shadow-[#1877F2]/15 group cursor-pointer active:scale-[0.96]"
          >
            <div className="w-10 h-10 rounded-xl bg-[#EAF3FF] text-[#1877F2] border border-[#1877F2]/30 flex items-center justify-center group-hover:scale-110 transition">
              <Building2 className="w-5 h-5 text-[#1877F2]" />
            </div>
            <div>
              <div className="text-[11px] sm:text-xs font-bold text-[#1877F2] leading-tight">Empresas</div>
              <div className="text-[9px] text-[#A89D8B] hidden sm:block">Parceiras</div>
            </div>
          </button>

          <button 
            onClick={() => setCurrentTab('exams')}
            className="cv-card-pressable bg-[#FFFFFF] hover:bg-[#F5F8FC] border border-[#1877F2]/25 hover:border-[#1877F2] p-3 sm:p-4 rounded-2xl flex flex-col items-center text-center gap-2 transition-all shadow-md hover:shadow-[#1877F2]/15 group cursor-pointer active:scale-[0.96]"
          >
            <div className="w-10 h-10 rounded-xl bg-[#EAF3FF] text-[#1877F2] border border-[#1877F2]/30 flex items-center justify-center group-hover:scale-110 transition">
              <GraduationCap className="w-5 h-5 text-[#1877F2]" />
            </div>
            <div>
              <div className="text-[11px] sm:text-xs font-bold text-[#1877F2] leading-tight">Exames</div>
              <div className="text-[9px] text-[#A89D8B] hidden sm:block">Certificados</div>
            </div>
          </button>

          <button 
            onClick={() => setCurrentTab('community')}
            className="cv-card-pressable bg-[#FFFFFF] hover:bg-[#F5F8FC] border border-[#1877F2]/25 hover:border-[#1877F2] p-3 sm:p-4 rounded-2xl flex flex-col items-center text-center gap-2 transition-all shadow-md hover:shadow-[#1877F2]/15 group cursor-pointer active:scale-[0.96]"
          >
            <div className="w-10 h-10 rounded-xl bg-[#EAF3FF] text-[#1877F2] border border-[#1877F2]/30 flex items-center justify-center group-hover:scale-110 transition">
              <Newspaper className="w-5 h-5 text-[#1877F2]" />
            </div>
            <div>
              <div className="text-[11px] sm:text-xs font-bold text-[#1877F2] leading-tight">Comunidade</div>
              <div className="text-[9px] text-[#A89D8B] hidden sm:block">Notícias</div>
            </div>
          </button>
        </div>
      </div>

      {/* CARROSSEL DE TODAS AS VAGAS */}
      <JobsHorizontalCarousel
        jobs={jobs}
        onSelectJob={onSelectJob}
        onViewAll={() => setCurrentTab('jobs')}
        title="Todas as Vagas no Cunene"
        subtitle="Oportunidades profissionais e contratações abertas em toda a província"
      />

      {/* CARROSSEL DE TODAS AS EMPRESAS */}
      <CompaniesHorizontalCarousel 
        companies={companies}
        onSelectCompany={onSelectCompany}
        onViewAll={() => setCurrentTab('companies')}
        title="Todas as Empresas Registadas no Cunene"
        subtitle="Conheça todos os nossos parceiros, lojas e empregadores locais"
      />

      {/* CARROSSEL DE PROFISSIONAIS */}
      <CandidatesHorizontalCarousel
        candidates={visibleFeaturedCandidates}
        onSelectCandidate={onSelectCandidate}
      />

      {/* CARROSSEL DE TODOS OS PRODUTOS DO MARKETPLACE */}
      <ProductsHorizontalCarousel
        products={products}
        onSelectProduct={prod => onSelectProduct && onSelectProduct(prod)}
        onViewAll={() => setCurrentTab('marketplace')}
        title="Todos os Produtos no Marketplace"
        subtitle="Catálogo completo de artigos, equipamentos e serviços disponíveis"
      />



      {/* TODAS AS PUBLICAÇÕES REAIS DA COMUNIDADE */}
      {posts.length > 0 && (
        <section className="max-w-5xl mx-auto w-full px-4 space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-[10px] font-black uppercase tracking-[.16em] text-[#0866FF]">Comunidade CuneneVagas</p>
              <h2 className="mt-1 text-xl sm:text-2xl font-black text-slate-900">Publicações dos membros</h2>
              <p className="mt-1 text-xs sm:text-sm text-slate-500">{posts.length} publicação(ões) carregadas da plataforma</p>
            </div>
            <button onClick={() => setCurrentTab('community')} className="inline-flex items-center gap-2 rounded-xl bg-[#0866FF] px-4 py-2.5 text-xs font-extrabold text-white hover:bg-blue-700">
              Ver comunidade <ArrowRight className="h-4 w-4" />
            </button>
          </div>
          <div className="grid gap-3 md:grid-cols-2">
            {[...posts].sort((a,b) => new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime()).map(post => (
              <button key={post.id} type="button" onClick={() => onSelectPost?.(post)} className="overflow-hidden rounded-2xl border border-blue-100 bg-white text-left shadow-sm transition hover:border-blue-300 hover:shadow-md">
                {post.image_url && <img src={post.image_url} alt="" loading="lazy" className="max-h-64 w-full object-cover" />}
                <div className="p-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-xs font-extrabold text-[#0866FF]">{post.author_name || 'Membro da comunidade'}</span>
                    <span className="shrink-0 text-[10px] text-slate-400">{post.created_at ? new Date(post.created_at).toLocaleDateString('pt-AO') : ''}</span>
                  </div>
                  <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-slate-700 line-clamp-4">{post.content}</p>
                  <span className="mt-3 inline-block rounded-full bg-blue-50 px-2.5 py-1 text-[10px] font-bold text-[#0866FF]">{post.category || 'Comunidade'}</span>
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Novidades no mercado */}
      <div className="max-w-5xl mx-auto px-4">
        <div className="rounded-3xl bg-gradient-to-r from-[#EAF3FF] via-[#F5F8FC] to-[#FFFFFF] text-white p-6 sm:p-8 flex flex-col sm:flex-row items-center justify-between gap-6 shadow-2xl border border-[#1877F2]/30">
          <div className="flex items-center gap-5 text-center sm:text-left">
            <div className="w-14 h-14 rounded-2xl bg-[#1877F2] text-white flex items-center justify-center font-black shrink-0 shadow-lg shadow-[#1877F2]/20">
              <TrendingUp className="w-7 h-7" />
            </div>
            <div className="space-y-1">
              <h3 className="font-black text-lg sm:text-xl text-[#1877F2]">Novidades no Mercado de Cunene</h3>
              <p className="text-xs text-[#667085] font-medium">Acompanhe as últimas oportunidades, produtos e tendências da província.</p>
            </div>
          </div>

          <button 
            onClick={() => setCurrentTab('community')}
            className="bg-[#1877F2] hover:bg-[#1877F2] text-white font-black px-6 py-3 rounded-2xl text-xs transition shadow-lg shadow-[#1877F2]/20 flex items-center gap-2.5 shrink-0 cursor-pointer active:scale-[0.96]"
          >
            <span>Aceder ao Feed</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>

    </div>
  );
};
