import React, { useEffect, useMemo, useState } from 'react';
import { AlertCircle, CheckCircle2, ClipboardCheck, Clock3, FileText, Loader2 } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { StoreService } from '../lib/store';
import { UserProfile, ExamAttempt } from '../lib/types';

type ExamRow = { id: string; title: string; job_id: string | null; company_id: string | null; owner_type?: string; passing_score: number };
type QuestionRow = { id: string; question_text: string; question_type: 'multiple_choice' | 'true_false' | 'short_answer'; options: string[]; points: number; position: number };

export function ExamManagementPanel({ currentUser }: { currentUser: UserProfile }) {
  const isAdmin = StoreService.isAdmin(currentUser);
  const [attempts, setAttempts] = useState<ExamAttempt[]>([]);
  const [exams, setExams] = useState<ExamRow[]>([]);
  const [candidateNames, setCandidateNames] = useState<Record<string, string>>({});
  const [selected, setSelected] = useState<ExamAttempt | null>(null);
  const [questions, setQuestions] = useState<QuestionRow[]>([]);
  const [scores, setScores] = useState<Record<string, string>>({});
  const [note, setNote] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const [attemptRows, examResult] = await Promise.all([
        StoreService.fetchRecruitmentExamAttempts(),
        supabase.from('recruitment_exams').select('id,title,job_id,company_id,owner_type,passing_score').order('created_at', { ascending: false })
      ]);
      if (examResult.error) throw examResult.error;
      setAttempts(attemptRows.filter(a => a.status === 'completed'));
      setExams((examResult.data || []) as ExamRow[]);
      const ids = Array.from(new Set(attemptRows.map(a => a.candidate_id).filter(Boolean)));
      if (ids.length) {
        const { data } = await supabase.from('public_user_directory').select('id,display_name').in('id', ids);
        const names: Record<string, string> = {};
        (data || []).forEach((row: any) => { names[row.id] = row.display_name || 'Candidato'; });
        setCandidateNames(names);
      }
    } catch (e: any) {
      setError(e?.message || 'Não foi possível carregar os resultados dos exames.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void load(); }, [currentUser.id]);

  const examById = useMemo(() => new Map(exams.map(e => [e.id, e])), [exams]);
  const pending = attempts.filter(a => a.review_status !== 'released');
  const released = attempts.filter(a => a.review_status === 'released');

  const openReview = async (attempt: ExamAttempt) => {
    setError('');
    setSuccess('');
    setSelected(attempt);
    setScores({});
    setNote('');
    const { data, error: questionError } = await supabase
      .from('recruitment_exam_questions')
      .select('id,question_text,question_type,options,points,position')
      .eq('exam_id', attempt.exam_id)
      .order('position', { ascending: true });
    if (questionError) {
      setError(questionError.message);
      return;
    }
    setQuestions((data || []) as QuestionRow[]);
  };

  const publish = async () => {
    if (!selected) return;
    const written = questions.filter(q => q.question_type === 'short_answer');
    const manualScores: Record<string, number> = {};
    for (const q of written) {
      const raw = scores[q.id];
      if (raw === undefined || raw.trim() === '') {
        setError('Atribui uma pontuação a todas as respostas escritas.');
        return;
      }
      const value = Number(raw);
      if (!Number.isFinite(value) || value < 0 || value > Number(q.points)) {
        setError(`A pontuação da pergunta deve estar entre 0 e ${q.points}.`);
        return;
      }
      manualScores[q.id] = value;
    }
    setSaving(true);
    setError('');
    try {
      await StoreService.reviewRecruitmentExamAttempt(selected.id, manualScores, note);
      setSuccess('Resultado final validado e publicado.');
      setSelected(null);
      await load();
    } catch (e: any) {
      setError(e?.message || 'Não foi possível publicar o resultado.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <div className="p-8 text-center text-slate-500"><Loader2 className="w-6 h-6 animate-spin mx-auto mb-2" />A carregar exames...</div>;

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-black text-slate-900">{isAdmin ? 'Gestão de avaliações' : 'Avaliações dos candidatos'}</h2>
          <p className="text-sm text-slate-500">Valida as respostas escritas e publica a classificação final.</p>
        </div>
        <button onClick={() => void load()} className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-bold text-[#1877F2]">Atualizar</button>
      </div>

      {error && <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>}
      {success && <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700">{success}</div>}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-blue-100 bg-blue-50 p-4"><span className="text-xs font-bold text-blue-700">Aguardam validação</span><strong className="mt-1 block text-2xl text-blue-900">{pending.length}</strong></div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4"><span className="text-xs font-bold text-slate-500">Resultados publicados</span><strong className="mt-1 block text-2xl text-slate-900">{released.length}</strong></div>
        <div className="col-span-2 rounded-2xl border border-slate-200 bg-white p-4 sm:col-span-1"><span className="text-xs font-bold text-slate-500">Exames disponíveis</span><strong className="mt-1 block text-2xl text-slate-900">{exams.length}</strong></div>
      </div>

      {selected ? (
        <div className="rounded-2xl border border-blue-100 bg-white p-4 shadow-sm sm:p-6 space-y-5">
          <div className="flex items-start justify-between gap-3">
            <div><p className="text-xs font-bold uppercase tracking-wide text-[#1877F2]">Validação de resultado</p><h3 className="text-lg font-black text-slate-900">{examById.get(selected.exam_id)?.title || 'Exame'}</h3><p className="text-xs text-slate-500">{candidateNames[selected.candidate_id] || selected.candidate_id}</p></div>
            <button onClick={() => setSelected(null)} className="rounded-lg px-3 py-2 text-sm font-bold text-slate-500 hover:bg-slate-100">Fechar</button>
          </div>
          <div className="rounded-xl bg-blue-50 p-3 text-sm text-blue-900">Nota automática: <strong>{selected.percentage}%</strong>. Esta nota é provisória; a publicação abaixo fixa a nota final.</div>
          <div className="space-y-4">
            {questions.map((q, i) => (
              <div key={q.id} className="rounded-xl border border-slate-200 p-4 space-y-2">
                <div className="flex items-center justify-between gap-3"><span className="text-xs font-bold text-slate-500">Questão {i + 1} · {q.question_type === 'short_answer' ? 'Resposta escrita' : 'Correção automática'}</span><span className="text-xs font-bold text-slate-600">{q.points} pts</span></div>
                <p className="text-sm font-semibold text-slate-900">{q.question_text}</p>
                <p className="rounded-lg bg-slate-50 p-3 text-sm text-slate-700 whitespace-pre-wrap">{String(selected.answers?.[q.id] || 'Sem resposta')}</p>
                {q.question_type === 'short_answer' && <label className="block text-xs font-bold text-slate-700">Pontuação atribuída (0–{q.points})<input type="number" min="0" max={q.points} step="0.5" value={scores[q.id] ?? ''} onChange={e => setScores(prev => ({ ...prev, [q.id]: e.target.value }))} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" /></label>}
              </div>
            ))}
          </div>
          <label className="block text-xs font-bold text-slate-700">Observação da avaliação (opcional)<textarea value={note} onChange={e => setNote(e.target.value)} rows={3} maxLength={2000} className="mt-1 w-full rounded-xl border border-slate-300 p-3 text-sm" /></label>
          <button onClick={() => void publish()} disabled={saving} className="w-full rounded-xl bg-[#1877F2] px-5 py-3 text-sm font-black text-white disabled:opacity-50">{saving ? 'A publicar...' : 'Validar e publicar resultado final'}</button>
        </div>
      ) : (
        <div className="space-y-3">
          {pending.length === 0 ? <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center"><CheckCircle2 className="mx-auto mb-2 h-8 w-8 text-emerald-500" /><p className="font-bold text-slate-800">Não existem resultados pendentes de validação.</p></div> :
            pending.map(attempt => (
              <div key={attempt.id} className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0"><p className="truncate font-bold text-slate-900">{examById.get(attempt.exam_id)?.title || 'Exame'}</p><p className="text-xs text-slate-500">{candidateNames[attempt.candidate_id] || 'Candidato'} · {new Date(attempt.created_at).toLocaleString('pt-AO')}</p><p className="mt-1 text-xs font-semibold text-blue-700">{attempt.review_status === 'pending_manual_review' ? 'Respostas escritas por avaliar' : 'A aguardar validação final'} · Nota provisória {attempt.percentage}%</p></div>
                <button onClick={() => void openReview(attempt)} className="shrink-0 rounded-xl bg-[#1877F2] px-4 py-2.5 text-xs font-black text-white">Avaliar resultado</button>
              </div>
            ))
          }
        </div>
      )}
    </section>
  );
}
