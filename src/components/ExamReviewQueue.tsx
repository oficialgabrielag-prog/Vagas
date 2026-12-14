import React, { useEffect, useState } from 'react';
import { CheckCircle2, ClipboardCheck, Clock, RefreshCw, AlertCircle } from 'lucide-react';
import { supabase } from '../lib/supabase';

type PendingAttempt = { id:string; exam_id:string; candidate_id:string; answers:Record<string,string>; provisional_percentage:number; created_at:string; title:string; passing_score:number };
type WrittenQuestion = { id:string; question_text:string; points:number; position:number; criteria?:string };

export const ExamReviewQueue: React.FC = () => {
  const [items,setItems]=useState<PendingAttempt[]>([]);
  const [selected,setSelected]=useState<PendingAttempt|null>(null);
  const [questions,setQuestions]=useState<WrittenQuestion[]>([]);
  const [scores,setScores]=useState<Record<string,string>>({});
  const [note,setNote]=useState('');
  const [loading,setLoading]=useState(true);
  const [saving,setSaving]=useState(false);
  const [error,setError]=useState('');
  const [feedback,setFeedback]=useState('');

  const load=async()=>{
    setLoading(true);setError('');
    try{
      const {data,error:attemptError}=await supabase.from('recruitment_exam_attempts').select('*').eq('status','submitted').eq('review_status','pending_manual_review').order('submitted_at',{ascending:true});
      if(attemptError)throw attemptError;
      const rows=data||[];
      const ids=[...new Set(rows.map((r:any)=>r.exam_id))];
      let examRows:any[]=[];
      if(ids.length){const {data:exams,error:examError}=await supabase.from('recruitment_exams').select('id,title,passing_score').in('id',ids);if(examError)throw examError;examRows=exams||[];}
      setItems(rows.map((r:any)=>({id:r.id,exam_id:r.exam_id,candidate_id:r.candidate_id,answers:r.answers||{},provisional_percentage:Number(r.percentage??0),created_at:r.submitted_at||r.started_at,title:examRows.find(e=>e.id===r.exam_id)?.title||'Exame',passing_score:Number(examRows.find(e=>e.id===r.exam_id)?.passing_score||70)})));
    }catch(err:any){setError(err?.message||'Não foi possível carregar as avaliações pendentes.');}
    finally{setLoading(false);}
  };
  useEffect(()=>{
    void load();
    const channel = supabase.channel('exam-review-queue-realtime')
      .on('postgres_changes',{event:'*',schema:'public',table:'recruitment_exam_attempts'},()=>{ void load(); })
      .subscribe();
    return ()=>{ void supabase.removeChannel(channel); };
  },[]);

  const open=async(item:PendingAttempt)=>{
    setSelected(item);setScores({});setNote('');setFeedback('');setError('');
    const {data,error:qError}=await supabase.from('recruitment_exam_questions').select('id,question_text,points,position').eq('exam_id',item.exam_id).eq('question_type','short_answer').eq('question_type','short_answer').order('position',{ascending:true});
    if(qError){setError(qError.message);return;}
    const questionRows=(data||[]) as WrittenQuestion[];
    const {data:keyRows,error:keyError}=await supabase.from('recruitment_exam_answer_keys').select('question_id,correct_text').in('question_id',questionRows.map(q=>q.id));
    if(keyError){setError(keyError.message);return;}
    setQuestions(questionRows.map(q=>({...q,criteria:keyRows?.find(k=>k.question_id===q.id)?.correct_text||''})));
  };

  const publish=async()=>{
    if(!selected)return;
    if(questions.some(q=>scores[q.id]===undefined||scores[q.id]==='')){setError('Atribui uma pontuação a todas as respostas escritas.');return;}
    const manualScores:Record<string,number>={};
    for(const q of questions){const value=Number(scores[q.id]);if(!Number.isFinite(value)||value<0||value>Number(q.points)){setError('Confirma as pontuações: cada uma deve ficar entre zero e o máximo de pontos.');return;}manualScores[q.id]=value;}
    setSaving(true);setError('');setFeedback('');
    try{
      const {data,error:rpcError}=await supabase.rpc('review_recruitment_exam_attempt',{p_attempt_id:selected.id,p_manual_scores:manualScores,p_reviewer_note:note.trim()||null,p_publish:true});
      if(rpcError)throw rpcError;
      setFeedback('Resultado final publicado: '+Number(data?.percentage||0)+'%.');
      setSelected(null);await load();
    }catch(err:any){setError(err?.message||'Não foi possível publicar a avaliação.');}
    finally{setSaving(false);}
  };

  return <section className="space-y-4 rounded-3xl border border-blue-100 bg-white p-5">
    <div className="flex items-center justify-between gap-3">
      <div className="flex items-center gap-2"><div className="rounded-xl bg-blue-50 p-2 text-[#1877F2]"><ClipboardCheck className="h-5 w-5"/></div><div><h3 className="font-black text-slate-900">Correção de respostas escritas</h3><p className="text-xs text-slate-500">Avalia e publica as notas finais dos candidatos.</p></div></div>
      <button onClick={()=>void load()} className="rounded-lg border border-blue-100 p-2 text-[#1877F2]" aria-label="Atualizar"><RefreshCw className="h-4 w-4"/></button>
    </div>
    {error&&<div className="rounded-xl bg-red-50 p-3 text-xs text-red-700 flex gap-2"><AlertCircle className="h-4 w-4 shrink-0"/>{error}</div>}
    {feedback&&<div className="rounded-xl bg-green-50 p-3 text-xs text-green-800 flex gap-2"><CheckCircle2 className="h-4 w-4 shrink-0"/>{feedback}</div>}
    {loading?<p className="py-4 text-center text-xs text-slate-500">A carregar avaliações...</p>:items.length===0?<p className="rounded-xl bg-slate-50 p-4 text-xs text-slate-500">Não existem respostas escritas pendentes de correção.</p>:<div className="space-y-2">{items.map(item=><button key={item.id} onClick={()=>void open(item)} className="flex w-full items-center justify-between gap-3 rounded-xl border border-slate-200 p-3 text-left hover:border-[#1877F2]"><span className="min-w-0"><strong className="block truncate text-sm text-slate-800">{item.title}</strong><span className="text-[11px] text-slate-500">Candidato {item.candidate_id.slice(-8)} · Nota provisória {item.provisional_percentage}%</span></span><span className="shrink-0 rounded-lg bg-blue-50 px-2 py-1 text-[11px] font-bold text-[#1877F2]">Avaliar</span></button>)}</div>}
    {selected&&<div className="space-y-4 border-t border-slate-100 pt-4">
      <div><h4 className="font-black text-slate-900">{selected.title}</h4><p className="text-xs text-slate-500">Resposta do candidato · Nota provisória {selected.provisional_percentage}%</p></div>
      {questions.map((q,index)=><div key={q.id} className="space-y-2 rounded-xl bg-slate-50 p-3"><p className="text-xs font-bold text-slate-800">{index+1}. {q.question_text} <span className="text-slate-400">({q.points} pts)</span></p><div className="rounded-lg border border-slate-200 bg-white p-3 text-sm text-slate-700 whitespace-pre-wrap">{selected.answers[q.id]||'Sem resposta'}</div>{q.criteria&&<p className="text-[11px] text-blue-800"><strong>Critérios:</strong> {q.criteria}</p>}<label className="block text-xs font-bold text-slate-600">Pontuação atribuída
        <input type="number" min="0" max={q.points} step="0.5" value={scores[q.id]??''} onChange={e=>setScores(prev=>({...prev,[q.id]:e.target.value}))} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"/>
      </label></div>)}
      <textarea value={note} onChange={e=>setNote(e.target.value)} rows={2} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs" placeholder="Observação para o candidato (opcional)"/>
      <div className="flex flex-col gap-2 sm:flex-row"><button disabled={saving} onClick={()=>void publish()} className="flex-1 rounded-xl bg-[#1877F2] py-3 text-xs font-black text-white disabled:opacity-60">{saving?'A publicar...':'Validar e publicar resultado final'}</button><button disabled={saving} onClick={()=>setSelected(null)} className="rounded-xl bg-slate-100 px-4 py-3 text-xs font-bold text-slate-700">Cancelar</button></div>
    </div>}
  </section>;
};
