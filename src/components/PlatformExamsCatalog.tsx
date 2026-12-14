import React, { useEffect, useState } from 'react';
import { ClipboardList, Clock, FileText, RefreshCw } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { Exam, ExamQuestion, Job } from '../lib/types';

export const PlatformExamsCatalog: React.FC<{ onOpenExam: (exam: Exam, applicationId?: string, job?: Job) => void }> = ({ onOpenExam }) => {
  const [exams,setExams]=useState<Exam[]>([]);
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState('');

  const load = async () => {
    setLoading(true); setError('');
    try {
      const {data,error:examError}=await supabase.from('recruitment_exams').select('*').eq('exam_scope','platform').eq('status','published').order('created_at',{ascending:false});
      if(examError) throw examError;
      const rows=data||[];
      if(!rows.length){setExams([]);return;}
      const ids=rows.map((row:any)=>row.id);
      const {data:questionRows,error:questionError}=await supabase.from('recruitment_exam_questions').select('*').in('exam_id',ids).order('position',{ascending:true});
      if(questionError) throw questionError;
      const mapped=rows.map((row:any)=>{
        const questions:ExamQuestion[]=(questionRows||[]).filter((q:any)=>q.exam_id===row.id).map((q:any)=>({
          id:q.id,exam_id:q.exam_id,question_text:q.question_text,question_type:q.question_type,
          options:Array.isArray(q.options)?q.options:[],correct_answer:'',points:Number(q.points||1),is_required:true
        }));
        return {id:row.id,job_id:'platform',title:row.title,description:row.description||'',time_limit_minutes:row.duration_minutes,passing_score:Number(row.passing_score),max_attempts:row.max_attempts,is_required:true,questions,created_at:row.created_at} as Exam;
      }).filter((exam:Exam)=>exam.questions.length>0);
      setExams(mapped);
    } catch(err:any){setError(err?.message||'Não foi possível carregar os exames.');}
    finally{setLoading(false);}
  };

  useEffect(()=>{void load();},[]);

  return (
    <section className="mb-8 space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div><span className="text-xs font-black uppercase tracking-widest text-[#1877F2]">Avaliações da plataforma</span><h2 className="text-xl font-black text-slate-900">Exames gerais CuneneVagas</h2><p className="text-xs text-slate-500">Provas de competências publicadas pela administração.</p></div>
        <button onClick={()=>void load()} className="rounded-xl border border-blue-100 p-2 text-[#1877F2]" aria-label="Atualizar exames"><RefreshCw className="h-4 w-4"/></button>
      </div>
      {loading ? <div className="py-6 text-center text-sm text-slate-500">A carregar exames...</div> : error ? <div className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</div> : exams.length===0 ? <div className="rounded-2xl border border-dashed border-blue-200 bg-blue-50/40 p-5 text-sm text-slate-600">Ainda não existem exames gerais publicados.</div> : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {exams.map(exam=>{
            const job:Job={id:'',employer_id:'',title:exam.title,company_name:'CuneneVagas',municipality:'Cunene',category:'Avaliação',contract_type:'Avaliação',experience_level:'Todos',salary_currency:'AOA',description:exam.description,requirements:[],benefits:[],vacancies_count:0,status:'active',has_exam:true,exam,created_at:exam.created_at};
            return <article key={exam.id} className="rounded-2xl border border-blue-100 bg-white p-5 shadow-sm">
              <div className="flex items-start gap-3"><div className="rounded-xl bg-blue-50 p-3 text-[#1877F2]"><ClipboardList className="h-5 w-5"/></div><div className="min-w-0 flex-1"><h3 className="font-black text-slate-900">{exam.title}</h3><p className="mt-1 line-clamp-2 text-xs text-slate-500">{exam.description}</p></div></div>
              <div className="mt-4 flex flex-wrap gap-3 text-[11px] font-semibold text-slate-500"><span className="flex items-center gap-1"><FileText className="h-3.5 w-3.5"/>{exam.questions.length} perguntas</span><span className="flex items-center gap-1"><Clock className="h-3.5 w-3.5"/>{exam.time_limit_minutes} min</span><span>Nota mínima: {exam.passing_score}%</span></div>
              <button onClick={()=>onOpenExam(exam,undefined,job)} className="mt-4 w-full rounded-xl bg-[#1877F2] py-3 text-sm font-bold text-white hover:bg-blue-700">Começar exame</button>
            </article>;
          })}
        </div>
      )}
    </section>
  );
};
