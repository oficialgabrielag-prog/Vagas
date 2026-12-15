import React, { useState, useEffect } from "react";
import { FileText } from 'lucide-react';
import { supabase } from "../lib/supabase";
import { toUserErrorMessage } from "../lib/errorMessages";
import { soundEffects } from "../lib/soundEffects";
import "./platform-modules.css";

// ========================================================
// 1. EMPRESAS (COMPANIES BROWSER)
// ========================================================
export function CompaniesBrowser({ onSelectCompany }: { onSelectCompany?: (company: any) => void }) {
  const [companies, setCompanies] = useState<any[]>([]);
  const [selected, setSelected] = useState<any>(null);
  const [search, setSearch] = useState("");
  const [municipality, setMunicipality] = useState("Todos");
  const [loading, setLoading] = useState(true);

  const MUNICIPALITIES = ["Todos", "Ondjiva", "Namacunde", "Cuanhama", "Ombadja", "Cuvelai", "Cahama"];

  useEffect(() => {
    let alive = true;

    async function loadCompanies() {
      setLoading(true);
      try {
        const [companiesResult, directoryResult] = await Promise.all([
          supabase.from("companies").select("*").order("created_at", { ascending: false }),
          supabase.from("public_user_directory")
            .select("id,role,display_name,municipality,created_at,avatar_url,bio,email_verified")
            .eq("role", "empresa")
            .order("created_at", { ascending: false })
        ]);
        if (companiesResult.error) console.warn("Empresas registadas:", companiesResult.error.message);
        if (directoryResult.error) console.warn("Diretório de empresas:", directoryResult.error.message);
        const publicEmployerIds = new Set((directoryResult.data || []).map((profile: any) => profile.id));
        const merged = new Map<string, any>();
        (companiesResult.data || []).filter((company: any) => publicEmployerIds.has(company.user_id || company.id)).forEach((company: any) => {
          const key = company.user_id || company.id;
          if (key) merged.set(key, {
            ...company,
            name: company.name || company.full_name,
            municipio: company.municipality || company.municipio || "",
            setor: company.industry || company.setor || "",
            verified: false
          });
        });
        (directoryResult.data || []).forEach((profile: any) => {
          const existing = merged.get(profile.id) || {};
          const name = profile.display_name || existing.name || "Novo membro";
          merged.set(profile.id, {
            ...existing,
            id: profile.id,
            user_id: profile.id,
            name,
            slogan: existing.slogan || profile.bio || "",
            logo_url: existing.logo_url || profile.avatar_url || "",
            municipio: profile.municipality || existing.municipio || "",
            setor: existing.setor || existing.industry || "",
            email_verified: profile.email_verified === true,
            verified: false
          });
        });
        if (alive) setCompanies(Array.from(merged.values()).filter((company: any) => {
          if (!search.trim()) return true;
          const term = search.toLowerCase().trim();
          return [company.name, company.slogan, company.industry, company.setor]
            .some(value => String(value || "").toLowerCase().includes(term));
        }));
      } catch (err) {
        console.warn("Erro ao buscar empresas reais:", err);
        if (alive) setCompanies([]);
      } finally {
        if (alive) setLoading(false);
      }
    }
    loadCompanies();
    return () => {
      alive = false;
    };
  }, [search]);

  const filteredCompanies = companies.filter((c) => {
    const loc = (c.municipio || c.location || "").toLowerCase();
    return municipality === "Todos" || loc.includes(municipality.toLowerCase());
  });

  return (
    <section className="cv-module">
      <div className="cv-module-heading">
        <div>
          <span className="cv-kicker">EMPREGADORES & NEGÓCIOS</span>
          <h1>Empresas no Cunene</h1>
          <p className="cv-muted">Organizações, comércios e empresas cadastradas na província.</p>
        </div>
        <input
          className="cv-search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Pesquisar por nome ou setor..."
        />
      </div>

      {/* Filtros de Municípios */}
      <div className="cv-category-row">
        {MUNICIPALITIES.map((mun) => (
          <button
            key={mun}
            className={municipality === mun ? "selected" : ""}
            onClick={() => setMunicipality(mun)}
          >
            {mun}
          </button>
        ))}
      </div>

      {loading && <p className="cv-muted">A carregar empresas...</p>}

      <div className="cv-companies-grid">
        {filteredCompanies.map((comp) => {
          const compName = comp.name || comp.slogan || comp.full_name || "Empresa Local";
          const compDesc = comp.description || comp.slogan || "Sem descrição.";
          const compLoc = comp.municipio || comp.location || "Localização não informada";
          const compSector = comp.setor || comp.industry || "Setor não informado";

          return (
            <article className="cv-company-card" key={comp.id}>
              <div className="cv-card-header">
                {comp.logo_url ? (
                  <img src={comp.logo_url} alt={compName} />
                ) : (
                  <div className="cv-avatar cv-avatar-fallback">
                    {compName.charAt(0).toUpperCase()}
                  </div>
                )}
                <div className="cv-card-header-info">
                  <h3>{compName}</h3>
                  <p>{compSector} · {compLoc}</p>
                </div>
              </div>

              <p style={{ margin: "6px 0", fontSize: 13, color: "#d1c8b8", lineHeight: 1.45 }}>
                {compDesc ? String(compDesc).slice(0, 140) : "Sem descrição"}
              </p>

              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: "auto", paddingTop: 8 }}>
                <span className={comp.verified ? "cv-badge-blue" : "cv-badge-neutral"}>{comp.email_verified ? "Email confirmado" : "Email por confirmar"}</span>
                <button
                  className="cv-outline-button"
                  style={{ padding: "6px 12px", fontSize: 11 }}
                  onClick={() => {
                    setSelected(comp);
                    if (onSelectCompany) onSelectCompany(comp);
                  }}
                >
                  Ver Perfil →
                </button>
              </div>
            </article>
          );
        })}
      </div>

      {/* Modal de Detalhes da Empresa */}
      {selected && (
        <div className="cv-modal-backdrop" onMouseDown={() => setSelected(null)}>
          <section className="cv-detail-modal" onMouseDown={(e) => e.stopPropagation()} style={{ maxWidth: 640 }}>
            <button className="cv-modal-close" onClick={() => setSelected(null)}>×</button>

            {/* Capa e Logo */}
            <div style={{ height: 180, background: "#EFF6FF", borderRadius: 14, overflow: "hidden", marginBottom: 16 }}>
              {selected.cover_url ? <img src={selected.cover_url} alt="Capa" style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : null}
            </div>
            
            <div style={{ display: "flex", alignItems: "flex-end", gap: 16, marginTop: -60, paddingLeft: 20, marginBottom: 16 }}>
              {selected.logo_url ? (
                <img
                  src={selected.logo_url}
                  alt={selected.name}
                  style={{ width: 80, height: 80, borderRadius: 14, objectFit: "cover", border: "4px solid #FFFFFF" }}
                />
              ) : (
                <div className="cv-avatar cv-avatar-fallback" style={{ width: 80, height: 80, fontSize: 32, border: "4px solid #FFFFFF" }}>
                  {(selected.name || "E").charAt(0).toUpperCase()}
                </div>
              )}
              <h2 style={{ margin: "0 0 10px", color: "#172033", fontSize: 24 }}>{selected.name || "Empresa"}</h2>
            </div>

            <p style={{ color: "#667085", fontSize: 14, lineHeight: 1.6, padding: "0 20px" }}>
              {selected.description || selected.slogan || "Sem descrição disponível."}
            </p>

            <div style={{ background: "#EFF6FF", border: "1px solid #BFDBFE", borderRadius: 10, padding: 14, margin: "14px 20px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, marginBottom: 6 }}>
                <span className="cv-muted">Município:</span>
                <strong>{selected.municipio || "Ondjiva"}</strong>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12 }}>
                <span className="cv-muted">Contacto:</span>
                <strong>{selected.phone || selected.whatsapp || "Sob consulta"}</strong>
              </div>
            </div>

            {selected.whatsapp && (
              <div style={{ padding: "0 20px" }}>
                <a
                  className="cv-gold-button cv-whatsapp"
                  style={{ textAlign: "center", textDecoration: "none", display: "block" }}
                  href={`https://wa.me/${String(selected.whatsapp).replace(/\D/g, "")}?text=${encodeURIComponent(`Olá! Encontrei a vossa empresa no portal CuneneVagas.`)}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  Contactar Empresa no WhatsApp
                </a>
              </div>
            )}
          </section>
        </div>
      )}
    </section>
  );
}

// ========================================================
// 2. CANDIDATOS (TALENTS BROWSER)
// ========================================================
export function CandidatesBrowser({ onSelectCandidate }: { onSelectCandidate?: (candidate: any) => void }) {
  const [candidates, setCandidates] = useState<any[]>([]);
  const [selected, setSelected] = useState<any>(null);
  const [search, setSearch] = useState("");
  const [municipality, setMunicipality] = useState("Todos");
  const [loading, setLoading] = useState(true);

  const MUNICIPALITIES = ["Todos", "Ondjiva", "Namacunde", "Cuanhama", "Ombadja", "Cuvelai", "Cahama"];

  useEffect(() => {
    let alive = true;

    async function loadCandidates() {
      setLoading(true);
      try {
        const { data, error } = await supabase
          .from("public_user_directory")
          .select("id,role,display_name,municipality,created_at,avatar_url,profession,skills,bio,email_verified")
          .eq("role", "candidato")
          .order("created_at", { ascending: false });
        if (error) throw error;
        if (alive) setCandidates((data || []).map((p: any) => ({
          ...p, full_name: p.display_name, municipio: p.municipality,
          verified: false, email_verified: p.email_verified === true
        })));
      } catch (err) {
        console.warn("Erro ao buscar candidatos:", err);
      } finally {
        if (alive) setLoading(false);
      }
    }

    loadCandidates();
    return () => {
      alive = false;
    };
  }, []);

  const filtered = candidates.filter((c) => {
    const name = (c.full_name || "").toLowerCase();
    const prof = (c.profession || c.bio || "").toLowerCase();
    const loc = (c.municipio || "").toLowerCase();
    const matchSearch = !search.trim() || name.includes(search.toLowerCase()) || prof.includes(search.toLowerCase());
    const matchMun = municipality === "Todos" || loc.includes(municipality.toLowerCase());
    return matchSearch && matchMun;
  });

  return (
    <section className="cv-module">
      <div className="cv-module-heading">
        <div>
          <span className="cv-kicker">TALENTOS & PROFISSIONAIS</span>
          <h1>Candidatos no Cunene</h1>
          <p className="cv-muted">Profissionais com competências verificadas prontos para contratação.</p>
        </div>
        <input
          className="cv-search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Pesquisar por profissão ou nome..."
        />
      </div>

      <div className="cv-category-row">
        {MUNICIPALITIES.map((mun) => (
          <button
            key={mun}
            className={municipality === mun ? "selected" : ""}
            onClick={() => setMunicipality(mun)}
          >
            {mun}
          </button>
        ))}
      </div>

      {loading && <p className="cv-muted">A carregar profissionais...</p>}

      <div className="cv-candidates-grid">
        {filtered.map((cand) => {
          const name = cand.full_name || "Candidato";
          const prof = cand.profession || "Profissão não informada";
          const loc = cand.municipio || "Localização não informada";
          const skills = Array.isArray(cand.skills) ? cand.skills : [];

          return (
            <article className="cv-candidate-card" key={cand.id}>
              <div className="cv-card-header">
                {cand.avatar_url ? (
                  <img src={cand.avatar_url} alt={name} />
                ) : (
                  <div className="cv-avatar cv-avatar-fallback">
                    {name.charAt(0).toUpperCase()}
                  </div>
                )}
                <div className="cv-card-header-info">
                  <h3>{name}</h3>
                  <p>{prof}</p>
                </div>
              </div>

              <div style={{ fontSize: 12, color: "var(--muted)", margin: "4px 0" }}>
                ⌖ {loc}, Angola {cand.exam_passed && <span style={{ color: "var(--gold-light)", marginLeft: 6 }}>★ Exame Aprovado</span>}
              </div>

              <p style={{ margin: "4px 0 8px", fontSize: 12, color: "#d1c8b8", lineHeight: 1.45 }}>
                {String(cand.bio || "Sem resumo profissional.").slice(0, 110)}
              </p>

              <div className="cv-skills-row">
                {skills.slice(0, 3).map((sk: string, i: number) => (
                  <span className="cv-skill-pill" key={i}>
                    {sk}
                  </span>
                ))}
              </div>

              <div style={{ marginTop: "auto", paddingTop: 10, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span className="cv-badge-neutral">{cand.email_verified ? "Email confirmado" : "Conta registada"}</span>
                <button
                  className="cv-outline-button"
                  style={{ padding: "6px 12px", fontSize: 11 }}
                  onClick={() => {
                    setSelected(cand);
                    if (onSelectCandidate) onSelectCandidate(cand);
                  }}
                >
                  Ver Perfil →
                </button>
              </div>
            </article>
          );
        })}
      </div>

      {selected && (
        <div className="cv-modal-backdrop" onMouseDown={() => setSelected(null)}>
          <section className="cv-detail-modal" onMouseDown={(e) => e.stopPropagation()} style={{ maxWidth: 520 }}>
            <button className="cv-modal-close" onClick={() => setSelected(null)}>×</button>

            <div style={{ display: "flex", alignItems: "center", gap: 16, marginBottom: 16 }}>
              {selected.avatar_url ? (
                <img
                  src={selected.avatar_url}
                  alt={selected.full_name}
                  style={{ width: 68, height: 68, borderRadius: "50%", objectFit: "cover", border: "2px solid var(--gold)" }}
                />
              ) : (
                <div className="cv-avatar cv-avatar-fallback" style={{ width: 68, height: 68, fontSize: 26 }}>
                  {(selected.full_name || "C").charAt(0).toUpperCase()}
                </div>
              )}
              <div>
                <span className="cv-badge-neutral">{selected.email_verified ? "Email confirmado" : "Conta registada"}</span>
                <h2 style={{ margin: "4px 0 2px", color: "var(--gold-light)", fontSize: 20 }}>
                  {selected.full_name || "Candidato"}
                </h2>
                <p className="cv-muted" style={{ margin: 0 }}>
                  {selected.profession || "Profissão não informada"} · {selected.municipio || "Localização não informada"}
                </p>
              </div>
            </div>

            <p style={{ color: "#667085", fontSize: 13, lineHeight: 1.6 }}>
              {selected.bio || "Sem resumo profissional disponível."}
            </p>

            {selected.exam_title && (
              <div style={{ background: "#EFF6FF", border: "1px solid var(--gold)", borderRadius: 10, padding: 12, margin: "14px 0" }}>
                <div style={{ fontSize: 11, textTransform: "uppercase", color: "var(--gold)", fontWeight: 700 }}>
                  ✦ Certificação Técnica CuneneVagas
                </div>
                <div style={{ fontSize: 14, fontWeight: 700, color: "#172033", marginTop: 4 }}>
                  {selected.exam_title}
                </div>
              </div>
            )}

            {selected.whatsapp && (
              <a
                className="cv-gold-button cv-whatsapp"
                style={{ textAlign: "center", textDecoration: "none", display: "block", marginTop: 14 }}
                href={`https://wa.me/${String(selected.whatsapp).replace(/\D/g, "")}?text=${encodeURIComponent(`Olá ${selected.full_name}! Vi o seu perfil de talento na plataforma CuneneVagas.`)}`}
                target="_blank"
                rel="noreferrer"
              >
                Contactar Candidato no WhatsApp
              </a>
            )}
          </section>
        </div>
      )}
    </section>
  );
}

// ========================================================
// 3. EXAMES TÉCNICOS & CERTIFICAÇÃO (EXAMS CENTER)
// ========================================================
export function ExamsCenter({ session, onOpenExam, canManage = false }: { session: any; onOpenExam?: (exam: any) => void; canManage?: boolean }) {
  const [exams, setExams] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [showCreator, setShowCreator] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [duration, setDuration] = useState('30');
  const [passing, setPassing] = useState('70');
  const [questions, setQuestions] = useState<Array<{text:string;type:'multiple_choice'|'true_false'|'short_answer';options:string;correct:string;points:string}>>([
    { text: '', type: 'multiple_choice', options: 'Opção A, Opção B, Opção C', correct: 'Opção A', points: '10' }
  ]);

  const loadExams = async () => {
    setLoading(true);
    setError('');
    try {
      const { data: examRows, error: examError } = await supabase
        .from('recruitment_exams')
        .select('id,title,description,duration_minutes,passing_score,max_attempts,job_id,opens_at,closes_at')
        .or('owner_type.eq.platform,exam_scope.eq.platform')
        .eq('status', 'published')
        .is('job_id', null)
        .order('created_at', { ascending: false });
      if (examError) throw examError;
      const ids = (examRows || []).map((row:any) => row.id);
      let questionRows:any[] = [];
      if (ids.length) {
        const { data, error: questionError } = await supabase
          .from('recruitment_exam_questions')
          .select('id,exam_id,question_text,question_type,options,points,position')
          .in('exam_id', ids)
          .order('position', { ascending: true });
        if (questionError) throw questionError;
        questionRows = data || [];
      }
      setExams((examRows || []).map((row:any) => ({
        id: row.id,
        job_id: '',
        title: row.title,
        description: row.description || '',
        time_limit_minutes: row.duration_minutes,
        passing_score: Number(row.passing_score || 70),
        max_attempts: Number(row.max_attempts || 1),
        is_required: true,
        created_at: new Date().toISOString(),
        questions: questionRows.filter(q => q.exam_id === row.id).map(q => ({
          id: q.id, exam_id: q.exam_id, question_text: q.question_text,
          question_type: q.question_type, options: q.options || [], points: Number(q.points || 1),
          correct_answer: '', explanation: '', is_required: true
        }))
      })));
    } catch (e:any) {
      setError(e?.message || 'Não foi possível carregar os exames publicados.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void loadExams(); }, []);

  const updateQuestion = (index:number, patch:Partial<typeof questions[number]>) => {
    setQuestions(prev => prev.map((q,i) => i === index ? { ...q, ...patch } : q));
  };

  const createPlatformExam = async (event:React.FormEvent) => {
    event.preventDefault();
    if (!session?.user?.id) { setError('Inicia sessão como administrador para criar um exame.'); return; }
    if (!title.trim() || title.trim().length < 3 || questions.some(q => !q.text.trim())) {
      setError('Preenche um título válido e o enunciado de todas as perguntas.');
      return;
    }
    setSaving(true); setError('');
    const examId = crypto.randomUUID();
    try {
      const { error: examError } = await supabase.from('recruitment_exams').insert({
        id: examId,
        company_id: null,
        created_by: session.user.id,
        owner_type: 'platform',
        exam_scope: 'platform',
        result_mode: 'mixed',
        job_id: null,
        title: title.trim(),
        description: description.trim(),
        duration_minutes: Math.max(5, Math.min(240, Number(duration) || 30)),
        passing_score: Math.max(0, Math.min(100, Number(passing) || 70)),
        max_attempts: 1,
        status: 'published'
      });
      if (examError) throw examError;

      const rows = questions.map((q,index) => {
        const manual = q.type === 'short_answer';
        const options = q.type === 'true_false'
          ? ['Verdadeiro','Falso']
          : manual
            ? ['Resposta escrita','Não aplicável']
            : q.options.split(',').map(v => v.trim()).filter(Boolean);
        if (!manual && (options.length < 2 || options.length > 8)) {
          throw new Error('Cada pergunta de escolha múltipla deve ter entre 2 e 8 opções.');
        }
        const correctIndex = manual ? null : options.findIndex(v => v.toLowerCase() === q.correct.trim().toLowerCase());
        if (!manual && (correctIndex === null || correctIndex < 0)) {
          throw new Error('Seleciona uma resposta correta válida em cada pergunta objetiva.');
        }
        const questionId = crypto.randomUUID();
        return {
          question: {
            id: questionId,
            exam_id: examId,
            question_text: q.text.trim(),
            question_type: q.type,
            options,
            points: Math.max(1, Number(q.points) || 1),
            position: index
          },
          key: {
            question_id: questionId,
            correct_option: correctIndex,
            correct_text: null,
            accepted_answers: [],
            requires_manual_review: manual,
            accepted_text_answers: [],
            manual_review: manual,
            explanation: null
          }
        };
      });

      const { error: questionError } = await supabase.from('recruitment_exam_questions').insert(rows.map(row => row.question));
      if (questionError) throw questionError;
      const { error: keyError } = await supabase.from('recruitment_exam_answer_keys').insert(rows.map(row => row.key));
      if (keyError) throw keyError;

      setTitle(''); setDescription('');
      setQuestions([{text:'',type:'multiple_choice',options:'Opção A, Opção B, Opção C',correct:'Opção A',points:'10'}]);
      setShowCreator(false);
      await loadExams();
    } catch (e:any) {
      await supabase.from('recruitment_exams').delete().eq('id', examId);
      setError(e?.message || 'Não foi possível criar o exame.');
    } finally { setSaving(false); }
  };

  return (
    <section className="cv-exams-page space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><span className="text-[10px] font-black uppercase tracking-widest text-[#1877F2]">Centro oficial de avaliação</span><h1 className="text-2xl font-black text-slate-900">Exames e Certificação</h1><p className="mt-1 text-sm text-slate-500">Provas oficiais publicadas pela administração do CuneneVagas.</p></div>
        {canManage && <button onClick={()=>setShowCreator(v=>!v)} className="rounded-xl bg-[#1877F2] px-4 py-3 text-sm font-black text-white">{showCreator ? 'Fechar formulário' : 'Criar exame da plataforma'}</button>}
      </div>
      {error && <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>}
      {showCreator && canManage && <form onSubmit={createPlatformExam} className="space-y-4 rounded-2xl border border-blue-100 bg-white p-5 shadow-sm">
        <h2 className="text-lg font-black text-slate-900">Novo exame oficial</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-xs font-bold text-slate-700">Título<input required value={title} onChange={e=>setTitle(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"/></label>
          <label className="text-xs font-bold text-slate-700">Duração (minutos)<input type="number" min="5" max="240" value={duration} onChange={e=>setDuration(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"/></label>
          <label className="text-xs font-bold text-slate-700 sm:col-span-2">Descrição<textarea value={description} onChange={e=>setDescription(e.target.value)} rows={2} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"/></label>
          <label className="text-xs font-bold text-slate-700">Nota mínima (%)<input type="number" min="0" max="100" value={passing} onChange={e=>setPassing(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"/></label>
        </div>
        <div className="space-y-3">{questions.map((q,index)=><div key={index} className="space-y-2 rounded-xl border border-slate-200 p-3">
          <div className="flex items-center justify-between gap-2"><strong className="text-sm text-slate-800">Pergunta {index+1}</strong><select value={q.type} onChange={e=>updateQuestion(index,{type:e.target.value as any,correct:e.target.value==='true_false'?'Verdadeiro':'',options:'Opção A, Opção B, Opção C'})} className="rounded-lg border border-slate-300 px-2 py-1 text-xs"><option value="multiple_choice">Escolha múltipla</option><option value="true_false">Verdadeiro/Falso</option><option value="short_answer">Resposta escrita</option></select></div>
          <input required value={q.text} onChange={e=>updateQuestion(index,{text:e.target.value})} placeholder="Enunciado da pergunta" className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"/>
          {q.type==='multiple_choice' && <><input value={q.options} onChange={e=>updateQuestion(index,{options:e.target.value})} placeholder="Opções separadas por vírgula" className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"/><input value={q.correct} onChange={e=>updateQuestion(index,{correct:e.target.value})} placeholder="Resposta correta exata" className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"/></>}
          {q.type==='true_false' && <select value={q.correct} onChange={e=>updateQuestion(index,{correct:e.target.value})} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"><option>Verdadeiro</option><option>Falso</option></select>}
          {q.type==='short_answer' && <p className="rounded-lg bg-blue-50 p-3 text-xs text-blue-800">A resposta escrita será avaliada manualmente antes da publicação da nota final.</p>}
          <label className="block text-xs font-bold text-slate-700">Pontuação<input type="number" min="1" value={q.points} onChange={e=>updateQuestion(index,{points:e.target.value})} className="mt-1 w-28 rounded-lg border border-slate-300 px-3 py-2 text-sm"/></label>
          {questions.length>1 && <button type="button" onClick={()=>setQuestions(prev=>prev.filter((_,i)=>i!==index))} className="text-xs font-bold text-red-600">Remover pergunta</button>}
        </div>)}</div>
        <div className="flex flex-wrap gap-2"><button type="button" onClick={()=>setQuestions(prev=>[...prev,{text:'',type:'multiple_choice',options:'Opção A, Opção B, Opção C',correct:'Opção A',points:'10'}])} className="rounded-xl border border-blue-200 px-4 py-2 text-xs font-bold text-[#1877F2]">Adicionar pergunta</button><button disabled={saving} className="rounded-xl bg-[#1877F2] px-5 py-2.5 text-xs font-black text-white disabled:opacity-50">{saving?'A publicar...':'Publicar exame'}</button></div>
      </form>}
      {loading ? <p className="py-10 text-center text-sm text-slate-500">A carregar exames publicados...</p> : exams.length===0 ? <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center"><FileText className="mx-auto mb-3 h-9 w-9 text-slate-300"/><p className="font-bold text-slate-800">Ainda não existem exames oficiais publicados.</p><p className="mt-1 text-sm text-slate-500">Quando a administração publicar um exame, ele aparecerá aqui.</p></div> : <div className="grid gap-4 sm:grid-cols-2">{exams.map(exam=><article key={exam.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><div className="flex items-start justify-between gap-3"><div><span className="text-[10px] font-black uppercase tracking-widest text-[#1877F2]">Exame oficial</span><h2 className="mt-1 text-lg font-black text-slate-900">{exam.title}</h2></div><span className="rounded-full bg-blue-50 px-2.5 py-1 text-[10px] font-bold text-blue-700">{exam.questions.length} questões</span></div><p className="mt-2 line-clamp-2 text-sm text-slate-500">{exam.description || 'Avaliação oficial de competências.'}</p><div className="mt-4 flex flex-wrap gap-3 text-xs font-semibold text-slate-600"><span>{exam.time_limit_minutes} min</span><span>Nota mínima {exam.passing_score}%</span><span>{exam.max_attempts} tentativa(s)</span></div><button disabled={!session?.user?.id || !onOpenExam} onClick={()=>onOpenExam?.(exam)} className="mt-5 w-full rounded-xl bg-[#1877F2] px-4 py-3 text-sm font-black text-white disabled:opacity-50">Iniciar exame</button></article>)}</div>}
    </section>
  );
}

export function NotificationsCenter({ session }: { session: any }) {
  const [notifications, setNotifications] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState("");
  const userId = session?.user?.id;

  async function loadNotifs() {
    setLoading(true);
    try {
      let query = supabase
        .from("notifications")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(40);

      if (userId) {
        query = query.or(`user_id.eq.${userId},user_id.is.null`);
      }

      const { data } = await query;
      setNotifications(data || []);
    } catch (err) {
      console.warn("Erro ao carregar notificações:", err);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadNotifs();

    const channel = supabase
      .channel("notifications-center-live")
      .on("postgres_changes", { event: "*", schema: "public", table: "notifications" }, loadNotifs)
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [userId]);

  async function markAllAsRead() {
    if (!userId) return;
    try {
      await supabase.from("notifications").update({ read: true, lida: true }).eq("user_id", userId);
      setNotifications((prev) => prev.map((n) => ({ ...n, read: true, lida: true })));
      setNotice("Todas as notificações foram marcadas como lidas.");
      setTimeout(() => setNotice(""), 3000);
    } catch (e: any) {
      console.warn(e);
    }
  }

  async function sendTestNotification() {
    try {
      const testItem = {
        user_id: userId || null,
        title: "🔔 Alerta em Tempo Real CuneneVagas",
        message: "Notificação emitida via Supabase Realtime para a província do Cunene.",
        read: false,
        link: "Vagas",
      };
      await supabase.from("notifications").insert(testItem);
      setNotice("Alerta de teste emitido com sucesso!");
      setTimeout(() => setNotice(""), 3000);
      loadNotifs();
    } catch (e: any) {
      console.warn(e);
    }
  }

  return (
    <section className="cv-module">
      <div className="cv-module-heading">
        <div>
          <span className="cv-kicker">CENTRO DE ALERTAS</span>
          <h1>Notificações</h1>
          <p className="cv-muted">Alertas em tempo real sobre vagas, mensagens, exames e novidades.</p>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <button className="cv-gold-button" onClick={sendTestNotification}>
            + Testar Alerta em Tempo Real
          </button>
          {notifications.some((n) => !n.read && !n.lida) && (
            <button className="cv-outline-button" onClick={markAllAsRead}>
              Marcar Todas Lidas
            </button>
          )}
        </div>
      </div>

      {notice && <div className="notice">{notice}</div>}
      {loading && <p className="cv-muted">A carregar notificações...</p>}

      <div style={{ display: "grid", gap: 12 }}>
        {notifications.length === 0 && !loading && (
          <div className="empty-state">
            <span>✦</span>
            <h3>Sem notificações no momento</h3>
            <p>Quando surgirem novidades sobre as tuas candidaturas ou publicações, elas aparecerão aqui.</p>
          </div>
        )}

        {notifications.map((notif) => {
          const isUnread = !notif.read && !notif.lida;
          return (
            <article
              key={notif.id}
              style={{
                background: isUnread ? "#1f180d" : "#11100d",
                border: isUnread ? "1px solid var(--gold)" : "1px solid #BFDBFE",
                borderRadius: 12,
                padding: "16px 20px",
                display: "flex",
                alignItems: "flex-start",
                gap: 14,
                transition: "all 0.2s",
              }}
            >
              <div style={{ fontSize: 20 }}>{isUnread ? "🔔" : "✓"}</div>
              <div style={{ flex: 1 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <strong style={{ color: isUnread ? "var(--gold-light)" : "#fff", fontSize: 14 }}>
                    {notif.title || notif.titulo || "Notificação"}
                  </strong>
                  <small style={{ color: "var(--muted)", fontSize: 11 }}>
                    {notif.created_at ? new Date(notif.created_at).toLocaleString("pt-PT") : "Recente"}
                  </small>
                </div>
                <p style={{ margin: "4px 0 0", color: "#ddd", fontSize: 13, lineHeight: 1.45 }}>
                  {notif.message || notif.mensagem || notif.content || "Tens uma nova atualização."}
                </p>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}

// ========================================================
// 5. PERFIL & DASHBOARD DO UTILIZADOR
// ========================================================
export function UserProfileDashboard({
  session,
  onLogout,
}: {
  session: any;
  onLogout: () => void;
}) {
  const user = session?.user;
  const [profile, setProfile] = useState<any>(null);
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [municipio, setMunicipio] = useState("Ondjiva");
  const [bio, setBio] = useState("");
  const [role, setRole] = useState("candidato");
  const [avatarUrl, setAvatarUrl] = useState("");
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");
  const [activeTab, setActiveTab] = useState<"info" | "edit" | "role">("info");

  useEffect(() => {
    if (!user) return;

    async function loadUserProfile() {
      const { data } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", user.id)
        .maybeSingle();

      if (data) {
        setProfile(data);
        setFullName(data.full_name || "");
        setPhone(data.phone || "");
        setWhatsapp(data.whatsapp || "");
        setMunicipio(data.municipio || "Ondjiva");
        setBio(data.bio || "");
        setRole(data.role || "candidato");
        setAvatarUrl(data.avatar_url || "");
      } else {
        const meta = user.user_metadata || {};
        setFullName(meta.full_name || meta.name || "");
        setRole(meta.role || "candidato");
      }
    }

    loadUserProfile();
  }, [user]);

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;

    setSaving(true);
    setNotice("");

    try {
      const { data: { user: authUser }, error: authError } = await supabase.auth.getUser();
      if (authError || !authUser) throw new Error("Utilizador não autenticado.");

      const updates = {
        id: authUser.id,
        full_name: fullName,
        phone,
        whatsapp,
        municipio,
        bio,
        role,
        avatar_url: avatarUrl,
        updated_at: new Date().toISOString(),
      };

      const { error } = await supabase
        .from("profiles")
        .upsert(updates, { onConflict: "id" });

      if (error) throw error;
      setNotice("Perfil atualizado com sucesso!");
      setActiveTab("info");
    } catch (err: unknown) {
      console.warn("Erro ao atualizar perfil:", err);
      setNotice(toUserErrorMessage(err, "Não foi possível atualizar o perfil. Tenta novamente."));
    } finally {
      setSaving(false);
    }
  }

  async function handleSwitchRole() {
    setSaving(true);
    try {
      const { data: { user: authUser }, error: authError } = await supabase.auth.getUser();
      if (authError || !authUser) throw new Error("Inicia sessão para continuar.");

      const newRole = role === "empresa" ? "candidato" : "empresa";
      
      const { error } = await supabase
        .from("profiles")
        .update({ role: newRole })
        .eq("id", authUser.id);

      if (error) throw error;

      setRole(newRole);
      setNotice(`Conta alternada para: ${newRole === "empresa" ? "Empresa / Empregador" : "Candidato / Profissional"}`);
    } catch (err: unknown) {
      console.warn("Erro ao alternar perfil:", err);
      setNotice(toUserErrorMessage(err, "Não foi possível alternar o tipo de conta. Tenta novamente."));
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="cv-module" style={{ maxWidth: 680, margin: "0 auto" }}>
      <div className="cv-module-heading">
        <div>
          <span className="cv-kicker">GESTÃO DE CONTA</span>
          <h1>Painel do Utilizador</h1>
          <p className="cv-muted">Configura os teus dados de perfil, preferências e presença no Cunene.</p>
        </div>
      </div>

      {notice && <div className="notice">{notice}</div>}

      <div style={{ display: "flex", gap: 8, marginBottom: 16 }}>
        <button
          className={activeTab === "info" ? "cv-gold-button" : "cv-outline-button"}
          onClick={() => setActiveTab("info")}
        >
          Visão Geral
        </button>
        <button
          className={activeTab === "edit" ? "cv-gold-button" : "cv-outline-button"}
          onClick={() => setActiveTab("edit")}
        >
          Editar Dados
        </button>
        <button
          className={activeTab === "role" ? "cv-gold-button" : "cv-outline-button"}
          onClick={() => setActiveTab("role")}
        >
          Tipo de Conta ({role === "empresa" ? "Empresa" : "Candidato"})
        </button>
      </div>

      {activeTab === "info" && (
        <div className="panel">
          <div style={{ display: "flex", alignItems: "center", gap: 16, marginBottom: 20 }}>
            {avatarUrl ? (
              <img
                src={avatarUrl}
                alt={fullName}
                style={{ width: 72, height: 72, borderRadius: "50%", objectFit: "cover", border: "2px solid var(--gold)" }}
              />
            ) : (
              <div className="cv-avatar cv-avatar-fallback" style={{ width: 72, height: 72, fontSize: 26 }}>
                {(fullName || user?.email || "U").charAt(0).toUpperCase()}
              </div>
            )}
            <div>
              <span className="cv-badge-gold">
                {role === "empresa" ? "Conta Empresa" : "Conta Candidato"}
              </span>
              <h2 style={{ margin: "4px 0 2px", color: "#172033", fontSize: 22 }}>
                {fullName || "Utilizador CuneneVagas"}
              </h2>
              <p className="cv-muted" style={{ margin: 0 }}>{user?.email}</p>
            </div>
          </div>

          <div style={{ display: "grid", gap: 12 }}>
            <div className="profile-line">
              <span>Município</span><strong>{municipio}</strong>
            </div>
            <div className="profile-line">
              <span>Telefone</span><strong>{phone || "Não indicado"}</strong>
            </div>
            <div className="profile-line">
              <span>WhatsApp</span><strong>{whatsapp || "Não indicado"}</strong>
            </div>
            <div className="profile-line">
              <span>Biografia / Apresentação</span>
              <p style={{ margin: 0, textAlign: "right", maxWidth: 300, fontSize: 12, color: "#ccc" }}>
                {bio || "Sem apresentação definida."}
              </p>
            </div>
          </div>

          <div style={{ marginTop: 24, display: "flex", gap: 12 }}>
            <button className="cv-gold-button" onClick={() => setActiveTab("edit")}>
              Editar Perfil
            </button>
            <button className="cv-outline-button" onClick={onLogout}>
              Terminar Sessão
            </button>
          </div>
        </div>
      )}

      {activeTab === "edit" && (
        <form className="panel" onSubmit={handleSaveProfile} style={{ display: "grid", gap: 14 }}>
          <h3>Editar Dados de Perfil</h3>

          <div className="form-group">
            <label>Nome Completo / Denominação Social</label>
            <input
              className="form-input"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Ex: Gabriel André ou Empresa Lda."
              required
            />
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
            <div className="form-group">
              <label>Telefone</label>
              <input
                className="form-input"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+244 923 000 000"
              />
            </div>
            <div className="form-group">
              <label>WhatsApp</label>
              <input
                className="form-input"
                value={whatsapp}
                onChange={(e) => setWhatsapp(e.target.value)}
                placeholder="+244 923 000 000"
              />
            </div>
          </div>

          <div className="form-group">
            <label>Município no Cunene</label>
            <select
              className="form-input"
              value={municipio}
              onChange={(e) => setMunicipio(e.target.value)}
            >
              <option value="Ondjiva">Ondjiva</option>
              <option value="Namacunde">Namacunde</option>
              <option value="Cuanhama">Cuanhama</option>
              <option value="Ombadja">Ombadja</option>
              <option value="Cuvelai">Cuvelai</option>
              <option value="Cahama">Cahama</option>
            </select>
          </div>

          <div className="form-group">
            <label>URL da Fotografia / Logótipo</label>
            <input
              className="form-input"
              value={avatarUrl}
              onChange={(e) => setAvatarUrl(e.target.value)}
              placeholder="https://exemplo.com/foto.jpg"
            />
          </div>

          <div className="form-group">
            <label>Biografia / Apresentação</label>
            <textarea
              className="form-input"
              rows={3}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Descreve a tua formação, experiências ou serviços da tua empresa no Cunene..."
            />
          </div>

          <div style={{ display: "flex", gap: 12, marginTop: 10 }}>
            <button type="submit" className="cv-gold-button" disabled={saving}>
              {saving ? "A guardar..." : "Guardar Alterações"}
            </button>
            <button type="button" className="cv-outline-button" onClick={() => setActiveTab("info")}>
              Cancelar
            </button>
          </div>
        </form>
      )}

      {activeTab === "role" && (
        <div className="panel">
          <h3>Alternar Modo de Utilizador</h3>
          <p className="cv-muted">
            Atualmente a tua conta está configurada como:{" "}
            <strong style={{ color: "var(--gold-light)" }}>
              {role === "empresa" ? "Empresa / Empregador" : "Candidato / Profissional"}
            </strong>
          </p>

          <div style={{ background: "#EFF6FF", border: "1px solid #BFDBFE", borderRadius: 12, padding: 16, margin: "14px 0" }}>
            <p style={{ margin: 0, fontSize: 13, color: "#ccc" }}>
              {role === "empresa"
                ? "Como Empresa, podes publicar ofertas de emprego, produtos no Marketplace e receber candidaturas."
                : "Como Candidato, podes candidatar-te a vagas, realizar exames de competência e ser contratado por empresas."}
            </p>
          </div>

          <button className="cv-gold-button" onClick={handleSwitchRole} disabled={saving}>
            Alternar para {role === "empresa" ? "Conta de Candidato" : "Conta de Empresa"}
          </button>
        </div>
      )}
    </section>
  );

}

// ========================================================
// 5. PRIVACIDADE & TERMOS (PRIVACY POLICY)
// ========================================================
export function PrivacyPolicy() {
  return (
    <section className="cv-module" style={{ maxWidth: 800, margin: "0 auto" }}>
      <div className="cv-module-heading">
        <div>
          <span className="cv-kicker">SEGURANÇA & TRANSPARÊNCIA</span>
          <h1>Políticas de Privacidade</h1>
          <p className="cv-muted">Última atualização: Novembro de 2026</p>
        </div>
      </div>
      
      <div className="panel" style={{ display: "grid", gap: 24 }}>
        <div>
          <h3 style={{ color: "var(--gold-light)", marginBottom: 8 }}>1. Compromisso de Privacidade</h3>
          <p className="cv-muted" style={{ lineHeight: 1.6 }}>
            A plataforma CuneneVagas está comprometida com a proteção dos dados dos cidadãos e empresas da província do Cunene. 
            Todos os dados são armazenados de forma segura utilizando a infraestrutura do Supabase.
          </p>
        </div>

        <div>
          <h3 style={{ color: "var(--gold-light)", marginBottom: 8 }}>2. Dados Coletados</h3>
          <p className="cv-muted" style={{ lineHeight: 1.6 }}>
            Recolhemos informações de perfil (nome, contacto, biografia) e dados profissionais para facilitar a ligação entre candidatos e empregadores. 
            Não partilhamos dados com terceiros sem o seu consentimento explícito.
          </p>
        </div>

        <div>
          <h3 style={{ color: "var(--gold-light)", marginBottom: 8 }}>3. Direitos do Utilizador</h3>
          <p className="cv-muted" style={{ lineHeight: 1.6 }}>
            O utilizador tem o direito de aceder, retificar ou eliminar os seus dados a qualquer momento através do seu painel de perfil.
          </p>
        </div>
      </div>
    </section>
  );
}

// ========================================================
// 6. PAINEL DE ADMINISTRADOR (ADMIN RIGHTS)
// ========================================================
export function AdminDashboard({ session }: { session: any }) {
  const [stats, setStats] = useState<any>({ users: 0, jobs: 0, posts: 0, products: 0 });
  const [loading, setLoading] = useState(true);

  const isAdmin = session?.user?.email?.includes("admin") || session?.user?.email === "oficialgabrielag@gmail.com";

  useEffect(() => {
    async function loadAdminStats() {
      if (!isAdmin) return;
      setLoading(true);
      try {
        const [u, j, p, m] = await Promise.all([
          supabase.from("profiles").select("*", { count: "exact", head: true }),
          supabase.from("jobs").select("*", { count: "exact", head: true }),
          supabase.from("community_posts").select("*", { count: "exact", head: true }),
          supabase.from("marketplace").select("*", { count: "exact", head: true }),
        ]);

        setStats({
          users: u.count || 0,
          jobs: j.count || 0,
          posts: p.count || 0,
          products: m.count || 0,
        });
      } catch (err) {
        console.error("Admin stats error:", err);
      } finally {
        setLoading(false);
      }
    }

    loadAdminStats();
  }, [isAdmin]);

  if (!isAdmin) {
    return (
      <div className="panel" style={{ textAlign: "center", padding: 60 }}>
        <h2 style={{ color: "#f28b82" }}>Acesso Restrito</h2>
        <p className="cv-muted">Apenas administradores autorizados podem aceder a este painel.</p>
      </div>
    );
  }

  return (
    <section className="cv-module">
      <div className="cv-module-heading">
        <div>
          <span className="cv-kicker">CONTROLO DE PLATAFORMA</span>
          <h1>Painel de Administrador</h1>
          <p className="cv-muted">Gestão centralizada de métricas e conteúdos do CuneneVagas.</p>
        </div>
      </div>

      <div className="stats-grid">
        <div className="panel" style={{ textAlign: "center" }}>
          <div style={{ fontSize: 32, color: "var(--gold)" }}>{stats.users}</div>
          <small className="cv-muted">Utilizadores Totais</small>
        </div>
        <div className="panel" style={{ textAlign: "center" }}>
          <div style={{ fontSize: 32, color: "var(--gold)" }}>{stats.jobs}</div>
          <small className="cv-muted">Vagas Ativas</small>
        </div>
        <div className="panel" style={{ textAlign: "center" }}>
          <div style={{ fontSize: 32, color: "var(--gold)" }}>{stats.posts}</div>
          <small className="cv-muted">Posts na Comunidade</small>
        </div>
        <div className="panel" style={{ textAlign: "center" }}>
          <div style={{ fontSize: 32, color: "var(--gold)" }}>{stats.products}</div>
          <small className="cv-muted">Produtos Marketplace</small>
        </div>
      </div>

      <div className="panel" style={{ marginTop: 20 }}>
        <h3>Log de Atividade Recente</h3>
        <p className="cv-muted">Funcionalidade de auditoria em desenvolvimento...</p>
      </div>
    </section>
  );
}

// ========================================================
// 7. ASSISTENTE DE IA (GEMINI AI)
// ========================================================
export function AIAssistant({ session }: { session: any }) {
  const [messages, setMessages] = useState<any[]>([
    { role: "ai", text: "Olá! Sou o Assistente IA do CuneneVagas. Como posso ajudar com a sua carreira ou negócios no Cunene hoje?" }
  ]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);

  async function sendMessage(e: React.FormEvent) {
    e.preventDefault();
    if (!input.trim() || busy) return;
    
    const userMsg = input.trim();
    setInput("");
    setBusy(true);
    setMessages(prev => [...prev, { role: "user", text: userMsg }]);
    
    try {
      // Simulação de resposta inteligente baseada no contexto do Cunene
      setTimeout(() => {
        setMessages(prev => [...prev, { 
          role: "ai", 
          text: `A analisar o seu pedido sobre "${userMsg}"... No Cunene, as áreas de Logística e Agricultura estão com forte crescimento. Recomendo verificar as vagas de Ondjiva.` 
        }]);
        setBusy(false);
      }, 1000);
    } catch {
      setMessages(prev => [...prev, { role: "ai", text: "Desculpe, ocorreu um erro no processamento da IA." }]);
      setBusy(false);
    }
  }

  return (
    <section className="cv-module" style={{ maxWidth: 600, margin: "0 auto" }}>
      <div className="cv-module-heading">
        <div>
          <span className="cv-kicker">INTELIGÊNCIA ARTIFICIAL</span>
          <h1>Assistente IA</h1>
        </div>
      </div>

      <div className="panel" style={{ display: "flex", flexDirection: "column", height: 500 }}>
        <div style={{ flex: 1, overflowY: "auto", paddingBottom: 16, display: "grid", gap: 12 }}>
          {messages.map((m, i) => (
            <div key={i} style={{ 
              alignSelf: m.role === "ai" ? "flex-start" : "flex-end",
              background: m.role === "ai" ? "#1a1a1a" : "var(--gold)",
              color: m.role === "ai" ? "#fff" : "#000",
              padding: "10px 16px",
              borderRadius: 14,
              maxWidth: "85%",
              fontSize: 13,
              lineHeight: 1.5,
              border: m.role === "ai" ? "1px solid #333" : "none"
            }}>
              {m.text}
            </div>
          ))}
          {busy && <div className="cv-muted" style={{ fontSize: 11 }}>A processar resposta...</div>}
        </div>

        <form onSubmit={sendMessage} style={{ display: "flex", gap: 8, paddingTop: 16, borderTop: "1px solid #222" }}>
          <input 
            className="form-input" 
            style={{ flex: 1 }}
            value={input} 
            onChange={e => setInput(e.target.value)} 
            placeholder="Pergunte algo sobre vagas ou negócios..."
            disabled={busy}
          />
          <button className="cv-gold-button" style={{ padding: "0 20px" }} disabled={busy || !input.trim()}>
            Enviar
          </button>
        </form>
      </div>
    </section>
  );
}
