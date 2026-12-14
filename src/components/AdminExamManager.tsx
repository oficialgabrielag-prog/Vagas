import React, { useState } from 'react';
import { Plus, Trash2, ShieldCheck, CheckCircle2, AlertCircle } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { ExamReviewQueue } from './ExamReviewQueue';

type QuestionDraft = {
  question_text: string;
  question_type: 'multiple_choice' | 'true_false' | 'short_answer';
  options: string[];
  correct_option: number;
  correct_text: string;
  points: number;
  explanation: string;
};

const blankQuestion = (): QuestionDraft => ({
  question_text: '',
  question_type: 'multiple_choice',
  options: ['Opção A', 'Opção B', 'Opção C', 'Opção D'],
  correct_option: 0,
  correct_text: '',
  points: 10,
  explanation: ''
});

export const AdminExamManager: React.FC = () => {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('Conhecimentos Gerais');
  const [duration, setDuration] = useState('30');
  const [passing, setPassing] = useState('70');
  const [maxAttempts, setMaxAttempts] = useState('1');
  const [questions, setQuestions] = useState<QuestionDraft[]>([blankQuestion()]);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');

  const updateQuestion = (index: number, patch: Partial<QuestionDraft>) => {
    setQuestions(current => current.map((question, i) => i === index ? { ...question, ...patch } : question));
  };

  const handleCreate = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    setFeedback('');
    if (!title.trim() || questions.some(q => !q.question_text.trim())) {
      setError('Preenche o título e o enunciado de todas as perguntas.');
      return;
    }
    if (questions.some(q => q.question_type !== 'short_answer' && q.options.filter(o => o.trim()).length < 2)) {
      setError('Cada pergunta objetiva precisa de pelo menos duas opções.');
      return;
    }
    setSaving(true);
    try {
      const payload = questions.map(q => ({
        question_text: q.question_text.trim(),
        question_type: q.question_type,
        options: q.question_type === 'short_answer' ? [] : q.options.filter(o => o.trim()),
        correct_option: q.correct_option,
        correct_text: q.correct_text.trim(),
        points: Math.max(1, Number(q.points) || 1),
        explanation: q.explanation.trim()
      }));
      const { data, error: rpcError } = await supabase.rpc('create_platform_recruitment_exam', {
        p_title: title.trim(),
        p_description: description.trim(),
        p_duration_minutes: Number(duration) || 30,
        p_passing_score: Number(passing) || 70,
        p_max_attempts: Number(maxAttempts) || 1,
        p_category: category,
        p_questions: payload
      });
      if (rpcError) throw rpcError;
      setFeedback('Exame geral publicado com sucesso. ID: ' + data);
      setTitle('');
      setDescription('');
      setQuestions([blankQuestion()]);
    } catch (err: any) {
      setError(err?.message || 'Não foi possível publicar o exame.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="space-y-6">
      <div className="rounded-3xl bg-[#1877F2] p-6 sm:p-8 text-white">
        <div className="flex items-center gap-3">
          <ShieldCheck className="w-7 h-7" />
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-blue-100">Administração</p>
            <h2 className="text-2xl font-black">Criar exame geral</h2>
          </div>
        </div>
        <p className="mt-2 max-w-2xl text-sm text-blue-50">Publica avaliações de competências do CuneneVagas, independentes de uma vaga e disponíveis aos candidatos elegíveis.</p>
      </div>

      <form onSubmit={handleCreate} className="space-y-5 rounded-3xl border border-blue-100 bg-white p-5 sm:p-7">
        {error && <div className="rounded-xl bg-red-50 p-3 text-sm text-red-700 flex gap-2"><AlertCircle className="w-4 h-4 shrink-0"/>{error}</div>}
        {feedback && <div className="rounded-xl bg-green-50 p-3 text-sm text-green-800 flex gap-2"><CheckCircle2 className="w-4 h-4 shrink-0"/>{feedback}</div>}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className="text-xs font-bold text-slate-700 sm:col-span-2">Título do exame
            <input value={title} onChange={e=>setTitle(e.target.value)} required className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-3 text-sm font-normal" placeholder="Ex.: Avaliação de Competências Digitais"/>
          </label>
          <label className="text-xs font-bold text-slate-700 sm:col-span-2">Descrição
            <textarea value={description} onChange={e=>setDescription(e.target.value)} rows={2} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-3 text-sm font-normal" placeholder="Objetivo e instruções do exame"/>
          </label>
          <label className="text-xs font-bold text-slate-700">Categoria
            <input value={category} onChange={e=>setCategory(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-3 text-sm font-normal"/>
          </label>
          <label className="text-xs font-bold text-slate-700">Duração (minutos)
            <input type="number" min="1" max="300" value={duration} onChange={e=>setDuration(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-3 text-sm font-normal"/>
          </label>
          <label className="text-xs font-bold text-slate-700">Nota mínima (%)
            <input type="number" min="0" max="100" value={passing} onChange={e=>setPassing(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-3 text-sm font-normal"/>
          </label>
          <label className="text-xs font-bold text-slate-700">Tentativas permitidas
            <input type="number" min="1" max="10" value={maxAttempts} onChange={e=>setMaxAttempts(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-3 text-sm font-normal"/>
          </label>
        </div>

        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div><h3 className="font-black text-slate-900">Perguntas</h3><p className="text-xs text-slate-500">Questões escritas são corrigidas pela administração.</p></div>
          <button type="button" onClick={()=>setQuestions(q=>[...q,blankQuestion()])} className="inline-flex items-center gap-1 rounded-xl bg-blue-50 px-3 py-2 text-xs font-bold text-[#1877F2]"><Plus className="h-4 w-4"/> Adicionar</button>
        </div>

        {questions.map((q,index)=>(
          <div key={index} className="space-y-3 rounded-2xl border border-slate-200 p-4">
            <div className="flex items-center justify-between">
              <strong className="text-sm text-slate-800">Pergunta {index+1}</strong>
              {questions.length>1 && <button type="button" onClick={()=>setQuestions(all=>all.filter((_,i)=>i!==index))} className="rounded-lg p-2 text-red-500 hover:bg-red-50"><Trash2 className="h-4 w-4"/></button>}
            </div>
            <input value={q.question_text} onChange={e=>updateQuestion(index,{question_text:e.target.value})} className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm" placeholder="Escreve o enunciado"/>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <select value={q.question_type} onChange={e=>{
                const type=e.target.value as QuestionDraft['question_type'];
                updateQuestion(index,{question_type:type,options:type==='true_false'?['Verdadeiro','Falso']:type==='short_answer'?[]:['Opção A','Opção B','Opção C','Opção D'],correct_option:0,correct_text:''});
              }} className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm">
                <option value="multiple_choice">Escolha múltipla</option><option value="true_false">Verdadeiro/Falso</option><option value="short_answer">Resposta escrita</option>
              </select>
              <label className="text-xs font-bold text-slate-600">Pontos
                <input type="number" min="1" value={q.points} onChange={e=>updateQuestion(index,{points:Number(e.target.value)})} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"/>
              </label>
            </div>
            {q.question_type!=='short_answer' ? (
              <div className="space-y-2">
                {q.options.map((option,optIndex)=>(
                  <div key={optIndex} className="flex items-center gap-2">
                    <input type="radio" name={'correct-'+index} checked={q.correct_option===optIndex} onChange={()=>updateQuestion(index,{correct_option:optIndex})}/>
                    <input value={option} onChange={e=>updateQuestion(index,{options:q.options.map((v,i)=>i===optIndex?e.target.value:v)})} className="flex-1 rounded-lg border border-slate-200 px-3 py-2 text-xs"/>
                  </div>
                ))}
                <p className="text-[11px] text-slate-500">Seleciona o círculo da resposta correta.</p>
              </div>
            ) : (
              <div className="rounded-xl bg-blue-50 p-3 text-xs text-blue-800">A resposta será corrigida manualmente. Define os critérios de avaliação na área de revisão de tentativas.</div>
            )}
            <textarea value={q.explanation} onChange={e=>updateQuestion(index,{explanation:e.target.value})} rows={2} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs" placeholder="Explicação / orientação para o avaliador (opcional)"/>
          </div>
        ))}
        <button disabled={saving} type="submit" className="w-full rounded-xl bg-[#1877F2] px-5 py-3.5 text-sm font-black text-white hover:bg-blue-700 disabled:opacity-60">{saving?'A publicar...':'Publicar exame geral'}</button>
      </form>
      <ExamReviewQueue />
    </section>
  );
};
