import { supabase } from './supabase';
import type { AppProfile, ExamItem, JobItem, ProductItem } from '../types';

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
  const allowed = ['full_name', 'whatsapp', 'phone', 'municipio', 'avatar_url', 'headline', 'bio', 'profession', 'education', 'skills', 'availability'];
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

export async function createCompany(userId: string, profile: AppProfile, input: { name: string; industry: string; description: string; phone: string; municipality: string }) {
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
  }, { onConflict: 'id' });
  if (error) throw error;
}

export async function createJob(userId: string, input: { title: string; description: string; municipality: string; category: string; contract: string; salary: string; requirements: string; whatsapp: string; companyName: string }) {
  const salary = input.salary.trim() ? Number(input.salary.replace(/[^0-9,.-]/g, '').replace(',', '.')) : null;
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
  const { data, error } = await supabase.from('community_posts').select('id,author_id,author_type,author_name,author_avatar,content,image_url,category,likes_count,comments_count,created_at').order('created_at', { ascending: false }).limit(60);
  if (error) throw error;
  return data || [];
}

export async function createCommunityPost(user: AppProfile, content: string, category: string, imageUrl?: string | null) {
  const { error } = await supabase.from('community_posts').insert({
    author_id: user.id,
    author_type: user.role === 'empresa' ? 'empresa' : 'candidato',
    author_name: user.full_name,
    author_avatar: user.avatar_url || null,
    content: content.trim(),
    category,
    image_url: imageUrl || null,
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
