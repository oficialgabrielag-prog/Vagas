import React, { useState } from 'react';
import { Building2, MapPin, Globe, Phone, Briefcase, ChevronRight, MessageCircle, Search } from 'lucide-react';
import { UserProfile, Job, CUNENE_MUNICIPALITIES } from '../lib/types';
import { GiantCinematicCarousel } from '../components/GiantCinematicCarousel';
import { SeoHelmet } from '../components/SeoHelmet';

interface CompaniesPageProps {
  jobs: Job[];
  companies: UserProfile[];
  onSelectCompany: (company: UserProfile) => void;
}

export const CompaniesPage: React.FC<CompaniesPageProps> = ({ jobs, companies, onSelectCompany }) => {
  const [selectedMunicipality, setSelectedMunicipality] = useState('Todos');

  const filteredCompanies = companies.filter(emp => {
    return selectedMunicipality === 'Todos' || (emp.municipality && emp.municipality.toLowerCase().includes(selectedMunicipality.toLowerCase()));
  });

  return (
    <div className="cv-light-page cv-companies-page max-w-6xl mx-auto py-5 sm:py-6 space-y-5 sm:space-y-6 pb-20 px-4 bg-white text-[#111827] min-h-screen">
      <SeoHelmet
        title={`Empresas e Empregadores no Cunene (${filteredCompanies.length}) | CuneneVagas`}
        description={`Descubra ${filteredCompanies.length} empresas registadas, parceiros comerciais e empregadores ativos em Ondjiva e em toda a província do Cunene, Angola.`}
      />
      
      {/* Carrossel Cinemático */}
      <GiantCinematicCarousel 
        jobs={jobs}
        products={[]}
        companies={companies}
        onSelectJob={() => {}}
        onSelectProduct={() => {}}
        onSelectCompany={onSelectCompany}
        onNavigateTab={() => {}}
      />

      {/* Page Header */}
      <div className="bg-white border border-[#D8E7FA]/30 text-[#111827] p-4 sm:p-5 rounded-2xl shadow-sm space-y-2">
        <span className="text-xs uppercase tracking-widest font-bold text-[#1877F2]">
          Tecido Empresarial & Empregadores
        </span>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-[#111827]">Empresas no Cunene</h1>
        <p className="text-[#667085] text-xs sm:text-sm font-light">
          Conheça as empresas, lojas e organizações cadastradas na província do Cunene.
        </p>
      </div>

      {/* Search Bar & Municipality filter pills */}
      <div className="space-y-3">
        <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
          <button
            onClick={() => setSelectedMunicipality('Todos')}
            className={`px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition cursor-pointer ${
              selectedMunicipality === 'Todos'
                ? 'bg-[#1877F2] text-white shadow-md'
                : 'bg-white border border-[#D8E7FA]/30 text-[#667085] hover:text-[#111827]'
            }`}
          >
            Todo o Cunene ({companies.length})
          </button>
          {CUNENE_MUNICIPALITIES.map(m => {
            const count = companies.filter(c => c.municipality && c.municipality.toLowerCase().includes(m.toLowerCase())).length;
            return (
              <button
                key={m}
                onClick={() => setSelectedMunicipality(m)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition cursor-pointer ${
                  selectedMunicipality === m
                    ? 'bg-[#1877F2] text-white shadow-md'
                    : 'bg-white border border-[#D8E7FA]/30 text-[#667085] hover:text-[#111827]'
                }`}
              >
                📍 {m} {count > 0 && `(${count})`}
              </button>
            );
          })}
        </div>
      </div>

      {filteredCompanies.length === 0 ? (
        <div className="bg-white rounded-3xl p-12 text-center border border-[#D8E7FA]/20 space-y-2">
          <Building2 className="w-10 h-10 text-[#1877F2] mx-auto" />
          <h3 className="text-sm font-bold text-[#111827]">Nenhuma empresa encontrada</h3>
          <p className="text-xs text-[#667085]">
            As empresas que criarem perfil na plataforma aparecerão nesta listagem.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
          {filteredCompanies.map(emp => {
            const companyJobs = jobs.filter(j => j.employer_id === emp.id || j.company_name === emp.company_name);
            const displayLogo = emp.company?.logo_url || emp.company_logo || emp.avatar_url;
            return (
              <div
                key={emp.id}
                onClick={() => onSelectCompany(emp)}
                className="cv-card-pressable bg-white border border-[#D8E7FA]/25 hover:border-[#D8E7FA] p-5 rounded-2xl hover:shadow-xl hover:shadow-[#1877F2]/10 transition cursor-pointer flex flex-col justify-between space-y-4 group active:scale-[0.96]"
              >
                <div className="space-y-3">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-2xl bg-[#EFF6FF] overflow-hidden border border-[#D8E7FA]/30 shrink-0">
                      {displayLogo ? (
                        <img src={displayLogo} alt={emp.company_name || emp.full_name} className="w-full h-full object-cover" />
                      ) : (
                        <div className="w-full h-full bg-[#1877F2] text-white flex items-center justify-center font-bold text-base">
                          {(emp.company_name || emp.full_name)?.charAt(0)}
                        </div>
                      )}
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-[#111827] group-hover:text-[#111827] transition">
                        {emp.company_name || emp.full_name}
                      </h3>
                      <span className="text-[10px] text-[#667085] font-semibold block">{emp.industry || 'Empresa'}</span>
                    </div>
                  </div>

                  {emp.bio && (
                    <p className="text-[#667085] text-xs leading-relaxed line-clamp-2">{emp.bio}</p>
                  )}

                  <div className="flex items-center gap-1.5 text-xs text-[#667085]">
                    <MapPin className="w-3.5 h-3.5 text-[#1877F2]" />
                    <span>{emp.municipality || 'Ondjiva'}, Cunene</span>
                  </div>
                </div>

                <div className="pt-3 border-t border-[#E5EAF1] flex items-center justify-between text-xs">
                  <span className="font-bold text-[#475569] flex items-center gap-1">
                    <Briefcase className="w-3.5 h-3.5 text-[#1877F2]" /> {companyJobs.length} Vagas
                  </span>
                  <span className="font-bold text-[#1877F2] flex items-center gap-0.5 group-hover:translate-x-0.5 transition">
                    Ver vitrine <ChevronRight className="w-3.5 h-3.5" />
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
