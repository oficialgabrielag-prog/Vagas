import React, { useState, useEffect } from 'react';
import { X, Clock, AlertCircle, CheckCircle2, ArrowRight, ArrowLeft, Award, FileText, MessageCircle } from 'lucide-react';
import { Exam, UserProfile, ExamAttempt, Job } from '../lib/types';
import { StoreService } from '../lib/store';
import { toUserErrorMessage } from '../lib/errorMessages';

interface ExamModalProps {
  exam: Exam | null;
  job?: Job | null;
  applicationId?: string;
  isOpen: boolean;
  onClose: () => void;
  currentUser: UserProfile | null;
  onExamSubmitted: () => void;
  onOpenReview?: (attempt: ExamAttempt) => void;
  onOpenCertificate?: (attempt: ExamAttempt) => void;
}

export const ExamModal: React.FC<ExamModalProps> = ({
  exam,
  job,
  applicationId,
  isOpen,
  onClose,
  currentUser,
  onExamSubmitted,
  onOpenReview,
  onOpenCertificate
}) => {
  const [currentStep, setCurrentStep] = useState<'instructions' | 'taking' | 'result'>('instructions');
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [timeLeft, setTimeLeft] = useState(0);
  const [attemptResult, setAttemptResult] = useState<ExamAttempt | null>(null);
  const [remoteAttempts, setRemoteAttempts] = useState<ExamAttempt[]>([]);

  useEffect(() => {
    if (exam && isOpen) {
      setCurrentStep('instructions');
      setCurrentQuestionIndex(0);
      setAnswers({});
      setTimeLeft((exam.time_limit_minutes || 15) * 60);
      setAttemptResult(null);
    }
  }, [exam, isOpen]);

  useEffect(() => {
    const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    if (!isOpen || !exam || !currentUser || !uuidPattern.test(exam.id)) {
      setRemoteAttempts([]);
      return;
    }
    let active = true;
    StoreService.fetchRecruitmentExamAttempts(currentUser.id, exam.id)
      .then(items => { if (active) setRemoteAttempts(items); })
      .catch(() => { if (active) setRemoteAttempts([]); });
    return () => { active = false; };
  }, [exam?.id, isOpen, currentUser?.id]);

  useEffect(() => {
    let timer: any;
    if (currentStep === 'taking' && timeLeft > 0) {
      timer = setInterval(() => {
        setTimeLeft(prev => {
          if (prev <= 1) {
            clearInterval(timer);
            handleSubmitExam();
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }
    return () => clearInterval(timer);
  }, [currentStep, timeLeft]);

  if (!isOpen || !exam || !currentUser) return null;

  const previousAttemptsMap = new Map<string, ExamAttempt>();
  [...StoreService.getExamAttempts(), ...remoteAttempts].forEach(attempt => {
    if (attempt.candidate_id === currentUser.id && (attempt.exam_id === exam.id || (exam.title && attempt.exam?.title === exam.title))) {
      previousAttemptsMap.set(attempt.id, attempt);
    }
  });
  const previousAttempts = Array.from(previousAttemptsMap.values());
  // Regra oficial CuneneVagas: Uma vez feito o exame, não é permitido repetir
  const completedAttempts = previousAttempts.filter(attempt => attempt.status === 'completed');
  const hasReachedLimit = completedAttempts.length >= Math.max(1, exam.max_attempts || 1);
  const bestAttempt = completedAttempts.length > 0
    ? [...completedAttempts].sort((a, b) => b.percentage - a.percentage)[0]
    : null;

  const handleSelectAnswer = (questionId: string, answer: string) => {
    setAnswers({ ...answers, [questionId]: answer });
  };

  const handleStartExam = async () => {
    try {
      const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      const durationSeconds = (exam.time_limit_minutes || 15) * 60;
      let startedAt = Date.now();
      if (!exam.is_simulated && uuidPattern.test(exam.id)) {
        const started = await StoreService.startRecruitmentExamAttempt(exam.id, applicationId);
        startedAt = new Date(started.started_at).getTime();
      }
      const elapsed = Math.max(0, Math.floor((Date.now() - startedAt) / 1000));
      setTimeLeft(Math.max(1, durationSeconds - elapsed));
      setCurrentStep('taking');
    } catch (err: unknown) {
      console.warn('Não foi possível iniciar o exame:', err);
      alert(toUserErrorMessage(err, 'Não foi possível iniciar o exame. Confirma a candidatura e tenta novamente.'));
    }
  };

  const handleSubmitExam = async () => {
    try {
      // Find job through prop, by id, by embedded exam id, or fallback
      let targetJob = job || StoreService.getJobs().find(j => 
        (exam.job_id && exam.job_id !== 'pending' && exam.job_id !== 'platform' && j.id === exam.job_id) || 
        (j.exam && j.exam.id === exam.id) ||
        (exam.title && j.exam && j.exam.title === exam.title)
      );
      if (!targetJob && (!exam.job_id || exam.job_id === 'platform')) {
        targetJob = { id: '', title: exam.title, exam, employer_id: '', company_name: 'CuneneVagas' } as Job;
      }
      if (!targetJob && (!exam.job_id || exam.job_id === 'pending')) {
        targetJob = {
          id: 'platform-exam',
          title: exam.title,
          exam,
          employer_id: '',
          company_name: 'CuneneVagas',
          municipality: '',
          category: 'Avaliação',
          contract_type: 'Avaliação',
          experience_level: 'Todos',
          salary_currency: 'AOA',
          description: exam.description || '',
          requirements: [],
          benefits: [],
          vacancies_count: 0,
          status: 'active',
          has_exam: true,
          created_at: exam.created_at
        } as Job;
      }
      if (!targetJob) throw new Error('A vaga associada a este exame já não está disponível.');

      const effectiveJobId = targetJob.id;

      const isSimulatedExam = !!(
        exam.is_simulated ||
        exam.id?.startsWith('free-') ||
        exam.job_id === 'practice-general' ||
        (!job && !applicationId && exam.id?.startsWith('free-'))
      );

      const attempt = await StoreService.submitExamAttempt({
        exam_id: exam.id,
        job_id: effectiveJobId,
        candidate_id: currentUser.id,
        application_id: isSimulatedExam ? undefined : applicationId,
        time_spent_seconds: (exam.time_limit_minutes || 15) * 60 - timeLeft,
        status: 'completed',
        is_simulated: isSimulatedExam
      }, answers, targetJob);

      // Resultados com resposta escrita aguardam avaliação; não publicar nota final na candidatura.
      if (!isSimulatedExam && attempt.review_status === 'released') {
        if (applicationId) {
          StoreService.updateApplicationExamResult(applicationId, attempt.score, attempt.percentage, attempt.passed === true);
        } else {
          // Fallback: find application by job_id & candidate_id
          const apps = StoreService.getApplications();
          const app = apps.find(a => (a.job_id === effectiveJobId || a.job_id === exam.job_id) && a.candidate_id === currentUser.id);
          if (app) {
            StoreService.updateApplicationExamResult(app.id, attempt.score, attempt.percentage, attempt.passed === true);
          }
        }
      }

      setAttemptResult(attempt);
      setCurrentStep('result');
      onExamSubmitted();
    } catch (err: unknown) {
      console.warn('Erro ao submeter exame:', err);
      alert(toUserErrorMessage(err, 'Não foi possível submeter o exame. Tenta novamente.'));
    }
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
  };

  const currentQ = exam.questions[currentQuestionIndex];

  return (
    <div className="fixed inset-0 z-50 bg-white flex flex-col overflow-y-auto">
      {/* Top Bar / Header */}
      <div className="bg-[#1877F2] px-6 py-4 text-white flex items-center justify-between shadow-sm shrink-0">
        <div>
          <span className="text-[10px] uppercase tracking-widest font-black text-white">
            Avaliação Profissional Oficial
          </span>
          <h2 className="text-lg sm:text-xl font-black">{exam.title}</h2>
        </div>

        <button
          onClick={() => {
            onClose();
          }}
          className="text-slate-300 hover:text-white p-2 rounded-xl hover:bg-white/10 transition flex items-center gap-1.5 text-xs font-bold"
        >
          <X className="w-5 h-5" />
          <span className="hidden sm:inline">Sair do Exame</span>
        </button>
      </div>

      {/* Main Container without white cards */}
      <div className="flex-1 max-w-4xl w-full mx-auto p-4 sm:p-8 flex flex-col justify-center">
        {currentStep === 'instructions' && (
          <div className="space-y-6 max-w-2xl mx-auto py-8">
            <div className="space-y-2">
              <h3 className="text-2xl font-black text-slate-900">Instruções Importantes</h3>
              <p className="text-sm text-slate-600">{exam.description}</p>
            </div>

            <div className="p-6 rounded-3xl bg-slate-50 border border-slate-200 space-y-4">
              <div className="grid grid-cols-2 gap-4 text-xs">
                <div>
                  <span className="text-slate-400 block font-bold uppercase tracking-wider">Perguntas</span>
                  <span className="text-base font-black text-slate-900">{exam.questions.length} Questões</span>
                </div>
                <div>
                  <span className="text-slate-400 block font-bold uppercase tracking-wider">Tempo Limite</span>
                  <span className="text-base font-black text-[#1877F2]">{exam.time_limit_minutes} Minutos</span>
                </div>
                <div>
                  <span className="text-slate-400 block font-bold uppercase tracking-wider">Nota Mínima</span>
                  <span className="text-base font-black text-slate-900">{exam.passing_score}% para Aprovação</span>
                </div>
                <div>
                  <span className="text-slate-400 block font-bold uppercase tracking-wider">Tentativas</span>
                  <span className="text-base font-black text-slate-900">{exam.max_attempts} Max ({previousAttempts.length} usadas)</span>
                </div>
              </div>
            </div>

            {hasReachedLimit ? (
              <div className="p-6 rounded-3xl bg-amber-50 border border-amber-200 text-amber-950 space-y-4">
                <div className="flex items-start gap-3">
                  <AlertCircle className="w-6 h-6 text-amber-600 shrink-0 mt-0.5" />
                  <div>
                    <h4 className="font-bold text-sm">Exame Oficial Realizado — Tentativa Única</h4>
                    <p className="text-xs text-amber-800 mt-1">
                      Conforme as normas oficiais da plataforma CuneneVagas, uma vez realizado o exame, não é permitido repetir a avaliação após submissão.
                      {bestAttempt?.review_status === 'released' ? <>Resultado final: <strong>{bestAttempt.final_percentage}%</strong> ({bestAttempt.final_passed ? 'Aprovado' : 'Não aprovado'}).</> : <>Nota provisória: <strong>{bestAttempt?.provisional_percentage ?? bestAttempt?.percentage}%</strong>. Aguardando validação final.</>}
                    </p>
                  </div>
                </div>
                <div className="flex flex-col sm:flex-row gap-2 pt-2">
                  {bestAttempt && onOpenReview && (
                    <button
                      onClick={() => { onClose(); onOpenReview(bestAttempt); }}
                      className="flex-1 bg-[#D4AF37] text-white font-bold py-3 px-4 rounded-xl text-xs transition flex items-center justify-center gap-2"
                    >
                      <FileText className="w-4 h-4" /> Ver Gabarito
                    </button>
                  )}
                  {bestAttempt?.review_status === 'released' && bestAttempt?.final_passed && onOpenCertificate && (
                    <button
                      onClick={() => { onClose(); onOpenCertificate(bestAttempt); }}
                      className="flex-1 bg-[#FFC20E] text-slate-950 font-bold py-3 px-4 rounded-xl text-xs transition flex items-center justify-center gap-2"
                    >
                      <Award className="w-4 h-4" /> Ver Certificado
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <div className="space-y-4 pt-4">
                <div className="flex items-center gap-2 text-xs text-amber-700 bg-amber-50 p-4 rounded-2xl border border-amber-200/60">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>O cronômetro iniciará assim que clicar em começar. Responda com atenção.</span>
                </div>

                <div className="space-y-3 pt-2">
                  {(() => {
                    const companyPhone = job?.whatsapp || (job as any)?.contact_phone || job?.employer?.whatsapp || job?.employer?.phone;
                    let cleanPhone = (companyPhone || '').replace(/\D/g, '');
                    if (!cleanPhone.startsWith('244') && cleanPhone.length === 9) {
                      cleanPhone = '244' + cleanPhone;
                    }
                    const companyName = job?.company_name || 'Empresa';
                    const candName = currentUser.full_name || 'Candidato';
                    const waMsg = `Olá ${companyName}, sou o candidato ${candName} e pretendo realizar o teste / exame de competências "${exam.title}" diretamente aqui pelo WhatsApp. Aguardo o envio das questões / instruções.`;
                    const waUrl = cleanPhone ? `https://wa.me/${cleanPhone}?text=${encodeURIComponent(waMsg)}` : null;

                    return (
                      <div className="space-y-3">
                        {waUrl ? (
                          <a
                            href={waUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="w-full bg-[#25D366] hover:bg-[#20ba5a] text-white font-extrabold py-3.5 px-6 rounded-2xl text-sm transition shadow-md flex items-center justify-center gap-2 active:scale-98 cursor-pointer text-center"
                          >
                            <MessageCircle className="w-5 h-5 fill-white" />
                            <span>Realizar Exame no WhatsApp da Empresa</span>
                          </a>
                        ) : (
                          <button
                            type="button"
                            onClick={() => alert(`A empresa ${companyName} ainda não registou número de WhatsApp comercial. Por favor realize o exame diretamente aqui na plataforma.`)}
                            className="w-full bg-[#25D366] opacity-80 text-white font-bold py-3.5 px-6 rounded-2xl text-sm transition flex items-center justify-center gap-2 cursor-pointer"
                          >
                            <MessageCircle className="w-5 h-5 fill-white" />
                            <span>Realizar Exame no WhatsApp da Empresa</span>
                          </button>
                        )}

                        <div className="relative flex items-center justify-center my-1">
                          <div className="border-t border-slate-200 w-full" />
                          <span className="bg-white px-3 text-xs font-bold text-slate-400 uppercase">ou</span>
                        </div>

                        <button
                          onClick={handleStartExam}
                          className="w-full bg-[#1877F2] hover:bg-[#1669d8] text-white font-bold py-3.5 px-6 rounded-2xl text-sm transition shadow-sm flex items-center justify-center gap-2 active:scale-98 cursor-pointer"
                        >
                          <FileText className="w-4 h-4 text-[#FFC20E]" />
                          <span>Fazer Exame Online no Portal</span>
                          <ArrowRight className="w-4 h-4" />
                        </button>
                      </div>
                    );
                  })()}
                </div>
              </div>
            )}
          </div>
        )}

        {currentStep === 'taking' && currentQ && (
          <div className="space-y-8 max-w-3xl mx-auto w-full py-6">
            {/* Progress & Timer */}
            <div className="space-y-3">
              <div className="flex justify-between items-center text-xs font-bold text-slate-500">
                <span>Questão {currentQuestionIndex + 1} de {exam.questions.length}</span>
                <div className={`flex items-center gap-1.5 font-black px-3 py-1.5 rounded-xl border ${
                  timeLeft < 60 ? 'text-red-600 border-red-200 bg-red-50' : 'text-[#D4AF37] border-blue-200 bg-blue-50'
                }`}>
                  <Clock className="w-4 h-4" />
                  <span className="tabular-nums">{formatTime(timeLeft)}</span>
                </div>
              </div>
              <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                <div 
                  className="h-full bg-[#D4AF37] transition-all duration-300"
                  style={{ width: `${((currentQuestionIndex + 1) / exam.questions.length) * 100}%` }}
                />
              </div>
            </div>

            {/* Question Card (No white background card box, clean natural flow) */}
            <div className="space-y-6">
              <h3 className="text-xl sm:text-2xl font-black text-slate-900 leading-snug">
                {currentQ.question_text}
              </h3>

              {currentQ.question_type === 'multiple_choice' && currentQ.options && (
                <div className="space-y-3">
                  {currentQ.options.map((opt, idx) => {
                    const isSelected = answers[currentQ.id] === opt;
                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => handleSelectAnswer(currentQ.id, opt)}
                        className={`w-full text-left p-5 rounded-2xl border-2 transition-all flex items-center justify-between ${
                          isSelected
                            ? 'border-[#1877F2] bg-blue-50/50 text-[#D4AF37] font-black'
                            : 'border-slate-200 hover:border-slate-300 text-slate-700 font-bold bg-slate-50/50'
                        }`}
                      >
                        <span className="text-sm">{opt}</span>
                        <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 ${
                          isSelected ? 'border-[#D4AF37] bg-[#D4AF37]' : 'border-slate-300'
                        }`}>
                          {isSelected && <div className="w-2 h-2 bg-white rounded-full" />}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}

              {currentQ.question_type === 'true_false' && (
                <div className="grid grid-cols-2 gap-4">
                  {['Verdadeiro', 'Falso'].map(opt => {
                    const isSelected = answers[currentQ.id] === opt;
                    return (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => handleSelectAnswer(currentQ.id, opt)}
                        className={`py-6 px-4 rounded-2xl border-2 text-sm font-black transition-all ${
                          isSelected
                            ? 'border-[#D4AF37] bg-blue-50/50 text-[#D4AF37]'
                            : 'border-slate-200 text-slate-600 bg-slate-50/50 hover:border-slate-300'
                        }`}
                      >
                        {opt}
                      </button>
                    );
                  })}
                </div>
              )}

              {currentQ.question_type === 'short_answer' && (
                <div className="space-y-2">
                  <textarea
                    rows={4}
                    value={answers[currentQ.id] || ''}
                    onChange={e => handleSelectAnswer(currentQ.id, e.target.value)}
                    placeholder="Escreva a sua resposta..."
                    className="w-full p-5 rounded-2xl border-2 border-slate-200 focus:border-[#D4AF37] text-sm text-slate-800 outline-none transition bg-slate-50/50 resize-none"
                  />
                </div>
              )}
            </div>

            {/* Navigation footer */}
            <div className="flex items-center justify-between pt-8 border-t border-slate-200">
              <button
                disabled={currentQuestionIndex === 0}
                onClick={() => setCurrentQuestionIndex(prev => prev - 1)}
                className={`px-5 py-3 rounded-xl text-xs font-bold transition flex items-center gap-2 ${
                  currentQuestionIndex === 0 ? 'opacity-40 cursor-not-allowed bg-slate-100 text-slate-400' : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                }`}
              >
                <ArrowLeft className="w-4 h-4" /> Anterior
              </button>

              {currentQuestionIndex < exam.questions.length - 1 ? (
                <button
                  onClick={() => setCurrentQuestionIndex(prev => prev + 1)}
                  className="bg-[#D4AF37] hover:bg-[#F5D77A] text-white font-black px-6 py-3 rounded-xl text-xs transition shadow-sm flex items-center gap-2"
                >
                  <span>Seguinte</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              ) : (
                <button
                  onClick={() => {
                    handleSubmitExam();
                  }}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white font-black px-8 py-3 rounded-xl text-xs transition shadow-md uppercase tracking-wider cursor-pointer active:scale-95"
                >
                  Finalizar Exame
                </button>
              )}
            </div>
          </div>
        )}

        {currentStep === 'result' && attemptResult && (
          <div className="text-center space-y-6 max-w-lg mx-auto py-12">
            <div className={`w-20 h-20 rounded-full flex items-center justify-center mx-auto ${
              attemptResult.review_status === 'pending_manual_review' || attemptResult.review_status === 'pending_validation' ? 'bg-blue-100 text-blue-600' : attemptResult.passed ? 'bg-emerald-100 text-emerald-600' : 'bg-red-100 text-red-600'
            }`}>
              {attemptResult.review_status === 'pending_manual_review' || attemptResult.review_status === 'pending_validation' ? <Clock className="w-10 h-10" /> : attemptResult.passed ? <CheckCircle2 className="w-10 h-10" /> : <AlertCircle className="w-10 h-10" />}
            </div>

            <div className="space-y-1">
              <h3 className="text-2xl font-black text-slate-900">
                {attemptResult.review_status !== 'released' ? 'Respostas enviadas para avaliação' : attemptResult.final_passed ? 'Parabéns, Exame Aprovado!' : 'Resultado final publicado'}
              </h3>
              <p className="text-sm text-slate-600">
                {attemptResult.review_status !== 'released' ? <>Nota automática provisória: <strong>{attemptResult.percentage}%</strong>. A empresa ou a administração validará as respostas e publicará a classificação final.</> : <>Nota final: <strong>{attemptResult.final_percentage}%</strong> ({attemptResult.final_score} de {attemptResult.total_points} pontos).</>}
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-xs text-slate-600 space-y-1">
              <p>Tempo utilizado: {Math.round(attemptResult.time_spent_seconds / 60)} minutos</p>
              <p>Nota mínima exigida: {exam.passing_score}%</p>
              {(attemptResult.review_status === 'pending_manual_review' || attemptResult.review_status === 'pending_validation') && <p className="font-bold text-[#1877F2]">Estado: Em avaliação manual</p>}
            </div>

            <div className="space-y-2.5 pt-4">
              {attemptResult && attemptResult.review_status !== 'pending_manual_review' && attemptResult.review_status !== 'pending_validation' && onOpenReview && (
                <button
                  onClick={() => { onClose(); onOpenReview(attemptResult); }}
                  className="w-full bg-[#D4AF37] hover:bg-[#F5D77A] text-white font-bold py-3.5 rounded-xl text-xs transition flex items-center justify-center gap-2 shadow-sm"
                >
                  <FileText className="w-4 h-4" /> Ver Gabarito Completo & Correção
                </button>
              )}

              {attemptResult.passed === true && attemptResult.review_status !== 'pending' && onOpenCertificate && (
                <button
                  onClick={() => { onClose(); onOpenCertificate(attemptResult); }}
                  className="w-full bg-[#1877F2] hover:bg-[#1669d8] text-white font-bold py-3.5 rounded-xl text-xs transition flex items-center justify-center gap-2 shadow-sm"
                >
                  <Award className="w-4 h-4" /> Ver Certificado Oficial de Aprovação
                </button>
              )}

              <button
                onClick={() => { onClose(); setCurrentStep('instructions'); }}
                className="w-full bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold py-3 rounded-xl text-xs transition"
              >
                Concluir e Voltar ao Painel
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
