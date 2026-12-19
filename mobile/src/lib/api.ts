import { supabase } from './supabase';
import type { AppProfile, ExamItem, JobItem, ProductItem } from '../types';

/**
 * Converts Angolan/user-entered amounts to a number without confusing
 * decimal points with thousands separators.
 * Examples: 1.200,50 -> 1200.5; 1200.50 -> 1200.5; 1 200 -> 1200.
 */
export function parseAngolanAmount(value: string | number | null | undefined): number {
  if (typeof value === 'number') return Number.isFinite(value) ? value : NaN;
  if (value == null) return NaN;
  let raw = String(value).trim().replace(/\s+/g, '').replace(/[^0-9.,-]/g, '');
  if (!raw || raw.startsWith('-') || raw.includes('-')) return NaN;

  const lastDot = raw.lastIndexOf('.');
  const lastComma = raw.lastIndexOf(',');
  const decimalIndex = Math.max(lastDot, lastComma);
  const separators = (raw.match(/[.,]/g) || []).length;
  let normalized: string;

  if (separators === 0) {
    normalized = raw;
  } else {
    const fractionLength = raw.length - decimalIndex - 1;
    const hasBothSeparators = lastDot >= 0 && lastComma >= 0;
    const isDecimal = fractionLength > 0 && fractionLength <= 2;
    if (hasBothSeparators) {
      normalized = isDecimal
        ? raw.slice(0, decimalIndex).replace(/[.,]/g, '') + '.' + raw.slice(decimalIndex + 1)
        : raw.replace(/[.,]/g, '');
    } else if (separators > 1) {
      normalized = isDecimal
        ? raw.slice(0, decimalIndex).replace(/[.,]/g, '') + '.' + raw.slice(decimalIndex + 1)
        : raw.replace(/[.,]/g, '');
    } else if (isDecimal) {
      normalized = raw.replace(',', '.');
    } else if (fractionLength === 3) {
      normalized = raw.replace(/[.,]/g, '');
    } else {
      normalized = raw.replace(',', '.');
    }
  }
  const parsed = Number(normalized);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : NaN;
}

export async function getProfile(userId: string): Promise<AppProfile | null> {
  const { data, error } = await supabase.from('profiles').select('*').eq('id', userId).maybeSingle();
  if (error) throw error;
  if (!data) return null;
  let cvUrl: string | null = null;
  const { data: candidate } = await supabase.from('candidates').select('cv_url,cv_file_name').eq('id', userId).maybeSingle();
  cvUrl = candidate?.cv_url || null;
  return {
    ...data,
    cv_url: cvUrl,
    cv_file_name: candidate?.cv_file_name || null,
    role: data.role === 'empresa' || data.role === 'employer' ? 'empresa' : data.role === 'admin' ? 'admin' : 'candidato',
    municipio: data.municipio || 'Ondjiva',
  } as AppProfile;
}

export async function saveProfile(userId: string, values: Partial<AppProfile> & { cv_file_name?: string | null }) {
  const payload: Record<string, unknown> = {};
  const allowed = ['full_name', 'whatsapp', 'phone', 'municipio', 'avatar_url', 'cover_url', 'headline', 'bio', 'profession', 'education', 'skills', 'languages', 'availability', 'experience_years', 'gender', 'experiences', 'educations'];
  for (const key of allowed) if (values[key as keyof AppProfile] !== undefined) payload[key] = values[key as keyof AppProfile];
  const { data, error } = await supabase.from('profiles').update(payload).eq('id', userId).select('*').single();
  if (error) throw error;
  if (values.cv_url !== undefined || values.cv_file_name !== undefined) {
    const { error: cvError } = await supabase.from('candidates').upsert({ id: userId, ...(values.cv_url !== undefined ? { cv_url: values.cv_url || null } : {}), ...(values.cv_file_name !== undefined ? { cv_file_name: values.cv_file_name || null } : {}), cv_updated_at: new Date().toISOString() }, { onConflict: 'id' });
    if (cvError) throw cvError;
  }
  const { data: candidate } = await supabase.from('candidates').select('cv_url,cv_file_name').eq('id', userId).maybeSingle();
  return { ...data, cv_url: candidate?.cv_url || null, cv_file_name: candidate?.cv_file_name || null } as AppProfile;
}

export async function getJobs(): Promise<JobItem[]> {
  const { data, error } = await supabase.from('jobs').select('*').eq('status', 'active').order('created_at', { ascending: false }).limit(100);
  if (error) throw error;
  const rows = data || [];
  const companyIds = [...new Set(rows.map((r: any) => r.company_id).filter(Boolean))];
  let companies: Record<string, any> = {};
  if (companyIds.length) {
    const { data: companyRows } = await supabase.from('companies').select('id,name,logo_url').in('id', companyIds);
    (companyRows || []).forEach((c: any) => { companies[c.id] = c; });
  }
  return rows.map((row: any) => ({
    ...row,
    titulo: row.titulo || row.title || 'Oportunidade',
    descricao: row.descricao || row.description || '',
    municipio: row.municipio || row.location || 'Angola',
    categoria: row.categoria || row.category || 'Outros',
    tipo_contrato: row.tipo_contrato || row.contract_type || 'Não especificado',
    company_name: row.company_name || companies[row.company_id]?.name || 'Empresa anunciante',
    company_logo: companies[row.company_id]?.logo_url || null,
  })) as JobItem[];
}

export async function getMyJobs(userId: string): Promise<JobItem[]> {
  const { data, error } = await supabase.from('jobs').select('*').eq('company_id', userId).order('created_at', { ascending: false });
  if (error) throw error;
  return (data || []) as JobItem[];
}

export async function updateCompanyJobStatus(jobId: string, userId: string, status: 'active' | 'paused' | 'closed') {
  const { data, error } = await supabase.from('jobs')
    .update({ status, updated_at: new Date().toISOString() })
    .eq('id', jobId).eq('company_id', userId).select('id,status').single();
  if (error) throw error;
  return data;
}

export async function applyToJob(jobId: string, userId: string, coverLetter: string) {
  const { error: candidateError } = await supabase.from('candidates').upsert({ id: userId }, { onConflict: 'id' });
  if (candidateError) throw candidateError;
  const { data: existing, error: checkError } = await supabase.from('applications').select('id').eq('job_id', jobId).eq('candidate_id', userId).maybeSingle();
  if (checkError) throw checkError;
  if (existing) throw new Error('Já existe uma candidatura tua para esta vaga.');
  const { error } = await supabase.from('applications').insert({ job_id: jobId, candidate_id: userId, cover_letter: coverLetter.trim() || null, status: 'pendente' });
  if (error) throw error;
}

export async function getMyApplications(userId: string) {
  const { data, error } = await supabase.from('applications').select('id,job_id,candidate_id,status,created_at,cover_letter,jobs(*)').eq('candidate_id', userId).order('created_at', { ascending: false });
  if (error) throw error;
  return data || [];
}

export async function toggleSavedJob(userId: string, jobId: string) {
  const { data, error } = await supabase.from('saved_jobs').select('job_id').eq('user_id', userId).eq('job_id', jobId).maybeSingle();
  if (error) throw error;
  if (data) {
    const { error: deleteError } = await supabase.from('saved_jobs').delete().eq('user_id', userId).eq('job_id', jobId);
    if (deleteError) throw deleteError;
    return false;
  }
  const { error: insertError } = await supabase.from('saved_jobs').insert({ user_id: userId, job_id: jobId });
  if (insertError) throw insertError;
  return true;
}

export async function getSavedJobs(userId: string) {
  const { data, error } = await supabase.from('saved_jobs').select('job_id').eq('user_id', userId);
  if (error) throw error;
  return (data || []).map((row: any) => row.job_id as string);
}

export async function getProducts(): Promise<ProductItem[]> {
  const { data, error } = await supabase.from('marketplace').select('*').eq('status', 'active').order('created_at', { ascending: false }).limit(100);
  if (error) throw error;
  return (data || []) as ProductItem[];
}

export async function createProduct(userId: string, input: { title: string; description: string; price: number; category: string; condition: string; phone: string; imageUrl?: string | null }) {
  const { error } = await supabase.from('marketplace').insert({
    company_id: userId,
    titulo: input.title.trim(),
    descricao: input.description.trim(),
    preco: input.price,
    categoria: input.category,
    condicao: input.condition,
    whatsapp_contact: input.phone.trim(),
    imagem_url: input.imageUrl || null,
    status: 'active',
    stock: 1,
  });
  if (error) throw error;
}

export async function getPublishedExams(): Promise<ExamItem[]> {
  const { data, error } = await supabase.from('recruitment_exams').select('id,title,description,duration_minutes,passing_score,max_attempts,job_id,exam_scope').eq('status', 'published').order('created_at', { ascending: false });
  if (error) throw error;
  const exams = data || [];
  if (!exams.length) return [];
  const ids = exams.map((exam: any) => exam.id);
  const { data: questionRows, error: questionError } = await supabase.from('recruitment_exam_questions').select('id,exam_id,question_text,question_type,options,points,position').in('exam_id', ids).order('position', { ascending: true });
  if (questionError) throw questionError;
  return exams.map((exam: any) => ({
    ...exam,
    questions: (questionRows || []).filter((q: any) => q.exam_id === exam.id).map((q: any) => ({
      ...q, options: Array.isArray(q.options) ? q.options : [], points: Number(q.points || 1),
    })),
  })).filter((exam: ExamItem) => exam.questions.length > 0);
}

export async function startExam(examId: string, applicationId?: string) {
  const { data, error } = await supabase.rpc('start_recruitment_exam_attempt', { p_exam_id: examId, p_application_id: applicationId || null });
  if (error) throw error;
  return typeof data === 'string' ? JSON.parse(data) : data;
}

export async function submitExam(examId: string, answers: Record<string, unknown>, seconds: number, applicationId?: string) {
  const { data, error } = await supabase.rpc('submit_recruitment_exam_attempt', {
    p_exam_id: examId,
    p_answers: answers,
    p_time_spent_seconds: seconds,
    p_application_id: applicationId || null,
  });
  if (error) throw error;
  return typeof data === 'string' ? JSON.parse(data) : data;
}

export async function getMyExamAttempts(userId: string) {
  const { data, error } = await supabase.from('recruitment_exam_attempts').select('id,exam_id,status,started_at,submitted_at,score,max_score,percentage,passed,review_status,final_score,final_percentage,final_passed').eq('candidate_id', userId).order('started_at', { ascending: false });
  if (error) throw error;
  return data || [];
}

export async function createCompany(userId: string, profile: AppProfile, input: { name: string; industry: string; description: string; phone: string; municipality: string; nif?: string; email?: string; website?: string; address?: string; slogan?: string; services?: string[]; logo_url?: string | null; cover_url?: string | null }) {
  const { error } = await supabase.from('companies').upsert({
    id: userId,
    user_id: userId,
    name: input.name.trim(),
    industry: input.industry.trim() || 'Comércio e Serviços',
    setor: input.industry.trim() || 'Comércio e Serviços',
    descricao: input.description.trim(),
    phone: input.phone.trim(),
    whatsapp: input.phone.trim(),
    municipality: input.municipality.trim() || profile.municipio || 'Ondjiva',
    nif: input.nif?.trim() || null, email: input.email?.trim() || null,
    website: input.website?.trim() || null, address: input.address?.trim() || null,
    slogan: input.slogan?.trim() || null, services: input.services || [],
    logo_url: input.logo_url || null, cover_url: input.cover_url || null,
  }, { onConflict: 'id' });
  if (error) throw error;
  const { error: roleError } = await supabase.from('profiles').update({ role: 'empresa' }).eq('id', userId);
  if (roleError) throw roleError;
}

export async function updateCompanyProfile(userId: string, input: { name: string; industry: string; description: string; phone: string; municipality: string; nif?: string; email?: string; website?: string; address?: string; slogan?: string; services?: string[]; logo_url?: string | null; cover_url?: string | null }) {
  const { error } = await supabase.from('companies').update({
    name: input.name.trim(), industry: input.industry.trim(), setor: input.industry.trim(),
    descricao: input.description.trim(), phone: input.phone.trim(), whatsapp: input.phone.trim(),
    municipality: input.municipality.trim(), nif: input.nif?.trim() || null,
    email: input.email?.trim() || null, website: input.website?.trim() || null,
    address: input.address?.trim() || null, slogan: input.slogan?.trim() || null,
    services: input.services || [], logo_url: input.logo_url || null, cover_url: input.cover_url || null,
  }).eq('id', userId);
  if (error) throw error;
}

export async function createJob(userId: string, input: { title: string; description: string; municipality: string; category: string; contract: string; salary: string; requirements: string; whatsapp: string; companyName: string }) {
  const salary = input.salary.trim() ? parseAngolanAmount(input.salary) : null;
  const { error } = await supabase.from('jobs').insert({
    company_id: userId,
    titulo: input.title.trim(),
    descricao: input.description.trim(),
    salario: Number.isFinite(salary as number) ? salary : null,
    municipio: input.municipality.trim(),
    categoria: input.category.trim(),
    tipo_contrato: input.contract.trim(),
    requisitos: input.requirements.trim(),
    whatsapp_contato: input.whatsapp.trim(),
    company_name: input.companyName.trim(),
    status: 'active',
  });
  if (error) throw error;
}

export async function getNotifications(userId: string) {
  const { data, error } = await supabase.from('notifications').select('*').eq('user_id', userId).order('created_at', { ascending: false }).limit(50);
  if (error) throw error;
  return data || [];
}

export async function markNotificationRead(id: string) {
  const { error } = await supabase.from('notifications').update({ read_at: new Date().toISOString() }).eq('id', id);
  if (error) throw error;
}

export async function getCommunityPosts() {
  const { data, error } = await supabase.from('community_posts').select('id,author_id,author_type,author_name,author_avatar,content,image_url,video_url,link_url,category,likes_count,comments_count,created_at,poll').order('created_at', { ascending: false }).limit(60);
  if (error) throw error;
  return data || [];
}

export async function createCommunityPost(user: AppProfile, content: string, category: string, imageUrl?: string | null, linkUrl?: string | null) {
  const { error } = await supabase.from('community_posts').insert({
    author_id: user.id,
    author_type: user.role === 'empresa' ? 'empresa' : 'candidato',
    author_name: user.full_name,
    author_avatar: user.avatar_url || null,
    content: content.trim(),
    category,
    image_url: imageUrl || null,
    link_url: linkUrl || null,
  });
  if (error) throw error;
}

export async function getCompanyProfile(userId: string) {
  const { data, error } = await supabase.from('companies').select('*').eq('id', userId).maybeSingle();
  if (error) throw error;
  return data;
}

export async function getCompanyApplications(userId: string) {
  const { data: jobs, error: jobsError } = await supabase.from('jobs').select('id,titulo,company_name').eq('company_id', userId);
  if (jobsError) throw jobsError;
  const ids = (jobs || []).map((j: any) => j.id);
  if (!ids.length) return [];
  const { data, error } = await supabase.from('applications').select('id,job_id,candidate_id,status,created_at,cover_letter').in('job_id', ids).order('created_at', { ascending: false });
  if (error) throw error;
  const candidateIds = [...new Set((data || []).map((item: any) => item.candidate_id).filter(Boolean))];
  const candidateResult = candidateIds.length ? await supabase.from('profiles').select('id,full_name,avatar_url,phone,whatsapp,profession,municipio').in('id', candidateIds) : { data: [] };
  const candidateMap: Record<string, any> = {};
  (candidateResult.data || []).forEach((candidate: any) => { candidateMap[candidate.id] = candidate; });
  const jobMap: Record<string, any> = {};
  (jobs || []).forEach((item: any) => { jobMap[item.id] = item; });
  return (data || []).map((item: any) => ({ ...item, candidate: candidateMap[item.candidate_id] || null, job: jobMap[item.job_id] || null }));
}
export async function updateApplicationStatus(applicationId: string, status: string) {
  const { error } = await supabase.from('applications').update({ status }).eq('id', applicationId);
  if (error) throw error;
}


// Community interactions — backed by the existing RLS-protected tables.
export async function getLikedPostIds(userId: string): Promise<string[]> {
  const { data, error } = await supabase.from('post_likes').select('post_id').eq('user_id', userId);
  if (error) throw error;
  return (data || []).map((row: any) => String(row.post_id));
}

export async function togglePostLike(postId: string, userId: string): Promise<boolean> {
  const { data, error } = await supabase.from('post_likes').select('post_id').eq('post_id', postId).eq('user_id', userId).maybeSingle();
  if (error) throw error;
  if (data) {
    const { error: removeError } = await supabase.from('post_likes').delete().eq('post_id', postId).eq('user_id', userId);
    if (removeError) throw removeError;
    return false;
  }
  const { error: addError } = await supabase.from('post_likes').insert({ post_id: postId, user_id: userId });
  if (addError) throw addError;
  return true;
}

export async function getPostComments(postId: string) {
  const { data, error } = await supabase.from('post_comments')
    .select('id,post_id,author_id,author_name,content,created_at,parent_comment_id')
    .eq('post_id', postId).order('created_at', { ascending: true }).limit(100);
  if (error) throw error;
  return data || [];
}

export async function addPostComment(postId: string, user: AppProfile, content: string) {
  const clean = content.trim();
  if (!clean) throw new Error('Escreve um comentário antes de enviar.');
  const { error } = await supabase.from('post_comments').insert({
    post_id: postId, author_id: user.id, author_name: user.full_name, content: clean,
  });
  if (error) throw error;
}

export async function getMarketplacePlans() {
  const { data, error } = await supabase.from('marketplace_plan_catalog')
    .select('code,name,description,amount,currency,duration_days,benefit_type,is_active,sort_order')
    .eq('is_active', true).order('sort_order', { ascending: true });
  if (error) throw error;
  return data || [];
}

export async function getMarketplacePaymentSettings() {
  const { data, error } = await supabase.from('marketplace_payment_settings')
    .select('payment_details,payment_instructions').eq('id', true).maybeSingle();
  if (error) throw error;
  return data || { payment_details: '', payment_instructions: '' };
}

export async function getMyMarketplaceRequests(userId: string) {
  const { data, error } = await supabase.from('marketplace_plan_requests')
    .select('id,plan_code,plan_name,amount,currency,duration_days,target_product_id,payment_method,transaction_reference,proof_url,customer_note,status,admin_note,submitted_at,reviewed_at,activated_at,expires_at')
    .eq('user_id', userId).order('submitted_at', { ascending: false }).limit(50);
  if (error) throw error;
  return data || [];
}

export async function createMarketplacePlanRequest(input: {
  userId: string; plan: any; targetProductId?: string | null; paymentMethod: string;
  payerName: string; transactionReference: string; proofUrl: string; customerNote?: string;
}) {
  if (!input.plan?.code || !input.payerName.trim() || !input.transactionReference.trim() || !input.proofUrl) {
    throw new Error('Preenche os dados do pagamento e anexa o comprovativo.');
  }
  const { data, error } = await supabase.from('marketplace_plan_requests').insert({
    user_id: input.userId,
    plan_code: input.plan.code,
    plan_name: input.plan.name,
    amount: input.plan.amount,
    currency: input.plan.currency || 'AOA',
    duration_days: input.plan.duration_days,
    target_product_id: input.targetProductId || null,
    payment_method: input.paymentMethod,
    payer_name: input.payerName.trim(),
    transaction_reference: input.transactionReference.trim(),
    proof_url: input.proofUrl,
    customer_note: input.customerNote?.trim() || '',
    status: 'pending',
  }).select('id,status,submitted_at').single();
  if (error) throw error;
  return data;
}

export async function getUserSettings(userId: string) {
  const { data, error } = await supabase.from('user_settings').select('*').eq('user_id', userId).maybeSingle();
  if (error) throw error;
  return data || {
    user_id: userId, email_notifications: true, push_notifications: true,
    application_updates: true, marketing_messages: false,
    profile_visibility: 'public', active_mode: 'candidato',
  };
}

export async function saveUserSettings(userId: string, values: Record<string, unknown>) {
  const allowed = ['email_notifications','push_notifications','application_updates','marketing_messages','profile_visibility','active_mode'];
  const payload: Record<string, unknown> = { user_id: userId, updated_at: new Date().toISOString() };
  for (const key of allowed) if (values[key] !== undefined) payload[key] = values[key];
  const { data, error } = await supabase.from('user_settings').upsert(payload, { onConflict: 'user_id' }).select('*').single();
  if (error) throw error;
  return data;
}

export async function getSavedJobItems(userId: string) {
  const ids = await getSavedJobs(userId);
  if (!ids.length) return [];
  const { data, error } = await supabase.from('jobs').select('*').in('id', ids).order('created_at', { ascending: false });
  if (error) throw error;
  return (data || []) as JobItem[];
}

export async function getCompanyExams(userId: string) {
  const { data, error } = await supabase.from('recruitment_exams')
    .select('id,title,description,duration_minutes,passing_score,max_attempts,job_id,status,created_at')
    .eq('company_id', userId).order('created_at', { ascending: false });
  if (error) throw error;
  return data || [];
}

export async function createCompanyExam(userId: string, input: {
  jobId?: string | null; title: string; description: string; durationMinutes: number;
  passingScore: number; maxAttempts: number;
  questions: { question_text: string; options: string[]; correct_option: number; points: number }[];
}) {
  if (input.questions.length < 1) throw new Error('Adiciona pelo menos uma pergunta.');
  const { data, error } = await supabase.rpc('create_recruitment_exam', {
    p_company_id: userId,
    p_job_id: input.jobId || null,
    p_title: input.title.trim(),
    p_description: input.description.trim(),
    p_duration_minutes: input.durationMinutes,
    p_passing_score: input.passingScore,
    p_max_attempts: input.maxAttempts,
    p_questions: input.questions,
  });
  if (error) throw error;
  return data as string;
}

export async function getCompanyExamReviews(examIds: string[]) {
  if (!examIds.length) return [];
  const { data: attempts, error: attemptsError } = await supabase.from('recruitment_exam_attempts')
    .select('id,exam_id,candidate_id,status,submitted_at,answers,score,max_score,percentage,review_status,manual_scores,reviewer_note')
    .in('exam_id', examIds).eq('status', 'submitted').order('submitted_at', { ascending: false });
  if (attemptsError) throw attemptsError;
  const pending = (attempts || []).filter((row: any) => row.review_status === 'pending_manual_review');
  if (!pending.length) return [];
  const { data: questions, error: questionsError } = await supabase.from('recruitment_exam_questions')
    .select('id,exam_id,question_text,question_type,points,position')
    .in('exam_id', examIds).eq('question_type', 'short_answer').order('position', { ascending: true });
  if (questionsError) throw questionsError;
  const candidateIds = [...new Set(pending.map((row: any) => row.candidate_id).filter(Boolean))];
  const { data: candidates, error: candidatesError } = candidateIds.length
    ? await supabase.from('profiles').select('id,full_name,avatar_url,profession').in('id', candidateIds)
    : { data: [], error: null };
  if (candidatesError) throw candidatesError;
  const candidateMap: Record<string, any> = {};
  (candidates || []).forEach((candidate: any) => { candidateMap[candidate.id] = candidate; });
  return pending.map((attempt: any) => ({
    ...attempt,
    candidate: candidateMap[attempt.candidate_id] || null,
    questions: (questions || []).filter((question: any) => question.exam_id === attempt.exam_id),
  })).filter((attempt: any) => attempt.questions.length > 0);
}

export async function reviewCompanyExamAttempt(attemptId: string, manualScores: Record<string, number>, note: string) {
  const { data, error } = await supabase.rpc('review_recruitment_exam_attempt', {
    p_attempt_id: attemptId,
    p_manual_scores: manualScores,
    p_note: note.trim() || null,
  });
  if (error) throw error;
  return data;
}

export async function publishCompanyExam(examId: string, userId: string) {
  const { data, error } = await supabase.from('recruitment_exams')
    .update({ status: 'published', updated_at: new Date().toISOString() })
    .eq('id', examId).eq('company_id', userId).select('id,status').single();
  if (error) throw error;
  return data;
}

export async function getCompanyRatings(companyId: string) {
  const { data, error } = await supabase.from('company_ratings')
    .select('company_id,user_id,stars,comment,created_at').eq('company_id', companyId)
    .order('created_at', { ascending: false }).limit(100);
  if (error) throw error;
  return data || [];
}

export async function saveCompanyRating(companyId: string, userId: string, stars: number, comment: string) {
  if (!Number.isInteger(stars) || stars < 1 || stars > 5) throw new Error('Selecciona uma classificação entre 1 e 5 estrelas.');
  const { error } = await supabase.from('company_ratings').upsert({
    company_id: companyId, user_id: userId, stars, comment: comment.trim() || null,
    updated_at: new Date().toISOString(),
  }, { onConflict: 'company_id,user_id' });
  if (error) throw error;
}

export async function trackMarketplaceInteraction(productId: string, userId: string, eventType: string) {
  const { error } = await supabase.from('marketplace_interactions').insert({
    marketplace_id: productId, user_id: userId, event_type: eventType,
  });
  if (error) throw error;
}
