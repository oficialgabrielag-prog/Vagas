import React, { useEffect, useMemo, useState } from 'react';
import { Building2, RefreshCw, Search, Users, UserRound } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { UserProfile } from '../lib/types';

type DirectoryMember = {
  id: string; role: string; display_name: string | null; municipality: string | null;
  created_at: string | null; avatar_url: string | null; profession?: string | null;
  skills?: string[] | null; bio?: string | null;
};

interface Props {
  onSelectCompany: (company: UserProfile) => void;
  onSelectCandidate: (candidate: UserProfile) => void;
}

export const MembersPage: React.FC<Props> = ({ onSelectCompany, onSelectCandidate }) => {
  const [members, setMembers] = useState<DirectoryMember[]>([]);
  const [filter, setFilter] = useState<'all' | 'candidato' | 'empresa'>('all');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = async () => {
    setLoading(true); setError('');
    const { data, error: queryError } = await supabase.from('public_user_directory')
      .select('id,role,display_name,municipality,created_at,avatar_url,profession,skills,bio')
      .order('created_at', { ascending: false });
    if (queryError) setError(queryError.message);
    else setMembers((data || []) as DirectoryMember[]);
    setLoading(false);
  };

  useEffect(() => { void load(); }, []);

  const visible = useMemo(() => members.filter(member => {
    const matchesRole = filter === 'all' || member.role === filter;
    const haystack = [member.display_name, member.municipality, member.profession, ...(member.skills || [])].join(' ').toLocaleLowerCase();
    return matchesRole && haystack.includes(search.toLocaleLowerCase().trim());
  }), [members, filter, search]);

  const openMember = (member: DirectoryMember) => {
    const isCompany = member.role === 'empresa' || member.role === 'employer';
    const profile: UserProfile = {
      id: member.id, email: '', full_name: member.display_name || 'Novo membro',
      role: isCompany ? 'employer' : 'candidate', avatar_url: member.avatar_url || '',
      municipality: member.municipality || 'Cunene', profession: member.profession || 'Profissão não informada',
      skills: member.skills || [], bio: member.bio || '', created_at: member.created_at || new Date().toISOString(),
      company_name: isCompany ? (member.display_name || 'Empresa') : undefined,
      company_logo: isCompany ? (member.avatar_url || '') : undefined
    };
    if (isCompany) onSelectCompany(profile); else onSelectCandidate(profile);
  };

  return <div className="min-h-screen bg-white pb-24 text-slate-900">
    <div className="bg-gradient-to-r from-[#0866FF] to-[#0B57D0] text-white">
      <div className="mx-auto max-w-6xl px-4 py-9">
        <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-[.16em] text-blue-100"><Users className="h-4 w-4" /> Comunidade</div>
        <h1 className="mt-2 text-3xl font-black sm:text-4xl">Todos os membros</h1>
        <p className="mt-2 text-sm text-blue-50">Directório de contas públicas registadas na CuneneVagas.</p>
        <div className="mt-5 flex flex-wrap gap-2 text-xs font-bold"><span className="rounded-full bg-white/15 px-3 py-1.5">{members.length} membros encontrados</span><span className="rounded-full bg-white/15 px-3 py-1.5">Candidatos e empresas</span></div>
      </div>
    </div>
    <div className="mx-auto max-w-6xl space-y-5 px-4 py-6">
      <div className="flex flex-col gap-3 sm:flex-row">
        <label className="relative flex-1"><span className="sr-only">Pesquisar membros</span><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" /><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Pesquisar por nome, município ou profissão" className="w-full rounded-xl border border-slate-200 bg-white py-3 pl-10 pr-3 text-sm outline-none focus:border-[#0866FF] focus:ring-2 focus:ring-blue-100" /></label>
        <button onClick={() => void load()} className="inline-flex items-center justify-center gap-2 rounded-xl border border-blue-100 px-4 py-3 text-sm font-bold text-[#0866FF]"><RefreshCw className="h-4 w-4" /> Actualizar</button>
      </div>
      <div className="flex flex-wrap gap-2">
        {([{id:'all',label:'Todos'},{id:'candidato',label:'Candidatos'},{id:'empresa',label:'Empresas'}] as const).map(item => <button key={item.id} onClick={() => setFilter(item.id)} className={`rounded-full px-4 py-2 text-xs font-extrabold ${filter===item.id?'bg-[#0866FF] text-white':'bg-blue-50 text-[#0866FF]'}`}>{item.label}</button>)}
      </div>
      {loading ? <div className="py-16 text-center text-slate-500"><RefreshCw className="mx-auto mb-2 h-6 w-6 animate-spin text-[#0866FF]" />A carregar todos os membros...</div> :
       error ? <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">Não foi possível carregar o directório: {error}</div> :
       visible.length === 0 ? <div className="rounded-2xl border border-blue-100 bg-blue-50/50 p-10 text-center text-sm text-slate-600">Nenhum membro corresponde à pesquisa.</div> :
       <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
         {visible.map(member => <button key={member.id} onClick={() => openMember(member)} className="flex min-w-0 items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-sm transition hover:border-blue-300 hover:shadow-md">
           <span className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-blue-100 bg-blue-50 text-base font-black text-[#0866FF]">{member.avatar_url ? <img src={member.avatar_url} alt="" loading="lazy" className="h-full w-full object-cover" /> : (member.display_name || 'M').trim().charAt(0).toUpperCase()}</span>
           <span className="min-w-0 flex-1"><span className="block truncate text-sm font-extrabold text-slate-900">{member.display_name || 'Novo membro'}</span><span className="mt-1 flex items-center gap-1 text-xs font-semibold text-[#0866FF]">{member.role==='empresa'?<Building2 className="h-3.5 w-3.5"/>:<UserRound className="h-3.5 w-3.5"/>}{member.role==='empresa'?'Empresa':'Candidato'}</span><span className="mt-1 block truncate text-[11px] text-slate-500">{member.municipality || 'Cunene'}{member.profession ? ' · '+member.profession : ''}</span></span>
         </button>)}
       </div>}
    </div>
  </div>;
};
