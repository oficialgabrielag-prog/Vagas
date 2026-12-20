import { supabase } from './supabase';
import type { AppProfile, ExamItem, JobItem, ProductItem } from '../types';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function resolveCompanyId(userId: string): Promise<string> {
  const { data: byUser, error: userError } = await supabase.from('companies').select('id').eq('user_id', userId).maybeSingle();
  if (userError) throw userError;
  if (byUser?.id) return byUser.id;
  const { data: byId, error: idError } = await supabase.from('companies').select('id').eq('id', userId).maybeSingle();
  if (idError) throw idError;
  if (byId?.id) return byId.id;
  throw new Error('Configura primeiro o perfil da empresa.');
}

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


export type PublicMember = {
  id: string; full_name: string; role: 'candidato' | 'empresa' | 'admin';
  avatar_url?: string | null; profession?: string | null; headline?: string | null;
  municipio?: string | null; bio?: string | null;
};

export function parseVaga(raw = ''): { meta: Record<string, unknown>; description: string } {
  const marker = /<!--META:([\s\S]*?)-->/;
  const match = raw.match(marker);
  let meta: Record<string, unknown> = {};
  if (match) {
    try {
      const parsed: unknown = JSON.parse(match[1]);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) meta = parsed as Record<string, unknown>;
    } catch { /* metadata inválida não deve impedir a apresentação da vaga */ }
  }
  const description = raw.replace(marker, '').replace(/<!--META:[\s\S]*$/, '').trim();
  return { meta, description };
}

export async function getPublicMembers():Promise<PublicMember[]>{const [{data,error},{data:visibleIds,error:visibilityError}]=await Promise.all([supabase.from('profiles').select('id,full_name,role,avatar_url,profession,headline,municipio,bio').order('created_at',{ascending:false}).limit(100),supabase.rpc('get_public_profile_ids')]);if(error)throw error;if(visibilityError)throw visibilityError;const ids=(data||[]).map((r:any)=>String(r.id));if(!ids.length)return [];const visible=new Set((visibleIds||[]).map(String));const {data:companies,error:ce}=await supabase.from('companies').select('user_id,name,logo_url').in('user_id',ids);if(ce)throw ce;const cm=new Map((companies||[]).map((c:any)=>[String(c.user_id),c]));return (data||[]).filter((r:any)=>visible.has(String(r.id))).map((r:any)=>{const c:any=cm.get(String(r.id));return {id:String(r.id),full_name:c?.name||r.full_name||'Membro CuneneVagas',role:c?'empresa':r.role==='empresa'?'empresa':r.role==='admin'?'admin':'candidato',avatar_url:c?.logo_url||r.avatar_url||null,profession:r.profession||null,headline:r.headline||null,municipio:r.municipio||null,bio:r.bio||null};});}

export async function getFeaturedCompanies(){const {data,error}=await supabase.from('companies').select('id,user_id,name,industry,business_type,business_category,municipality,logo_url,cover_url,is_featured,featured_at').eq('is_featured',true).eq('approval_status','approved').or('featured_until.is.null,featured_until.gt.'+new Date().toISOString()).order('featured_at',{ascending:false}).limit(20);if(error)throw error;return data||[];}
export async function setCompanyFeatured(companyId:string,featured:boolean){const {data,error}=await supabase.rpc('admin_set_company_featured',{p_company_id:companyId,p_featured:featured});if(error)throw error;if(data!==true)throw new Error('Empresa não encontrada ou não actualizada.');}

export async function getFeaturedProducts() {
  const now = new Date().toISOString();
  const [promotions, pinned] = await Promise.all([
    supabase.from('marketplace_product_promotions').select('product_id,expires_at')
      .eq('status','active').gt('expires_at',now).order('created_at',{ascending:false}).limit(100),
    supabase.from('marketplace').select('id,titulo,descricao,preco,imagem_url,categoria,company_id,status')
      .eq('status','active').eq('approval_status','approved').eq('is_pinned',true)
      .or('pinned_until.is.null,pinned_until.gt.'+now).order('pinned_at',{ascending:false}).limit(40)
  ]);
  if (promotions.error) throw promotions.error;
  if (pinned.error) throw pinned.error;
  const ids=[...new Set([...(promotions.data||[]).map((row:any)=>String(row.product_id)),...(pinned.data||[]).map((row:any)=>String(row.id))])];
  if(!ids.length)return [];
  const {data:products,error}=await supabase.from('marketplace')
    .select('id,titulo,descricao,preco,imagem_url,categoria,company_id,status')
    .in('id',ids).eq('status','active').eq('approval_status','approved');
  if(error)throw error;
  const byId=new Map((products||[]).map((row:any)=>[String(row.id),row]));
  return ids.map(id=>byId.get(id)).filter(Boolean).map((row:any)=>({
    id:String(row.id),titulo:row.titulo||'Produto em destaque',
    subtitulo:row.categoria||'Marketplace',imagem:row.imagem_url||undefined,
    preco:row.preco==null?undefined:Number(row.preco).toLocaleString('pt-AO')+' Kz',
  }));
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
  const { data, error } = await supabase.from('jobs').select('*').eq('status', 'active').eq('approval_status','approved').order('created_at', { ascending: false }).limit(100);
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
    is_pinned: !!row.is_pinned && (!row.pinned_until || new Date(row.pinned_until).getTime() > Date.now()),
    titulo: row.titulo || row.title || 'Oportunidade',
    descricao: row.descricao || row.description || '',
    municipio: row.municipio || row.location || 'Angola',
    categoria: row.categoria || row.category || 'Outros',
    tipo_contrato: row.tipo_contrato || row.contract_type || 'Não especificado',
    company_name: row.company_name || companies[row.company_id]?.name || 'Empresa anunciante',
    company_logo: companies[row.company_id]?.logo_url || null,
  })).sort((a:any,b:any)=>Number(b.is_pinned)-Number(a.is_pinned)) as JobItem[];
}

export async function getMyJobs(userId: string): Promise<JobItem[]> {
  const companyId = await resolveCompanyId(userId);
  const { data, error } = await supabase.from('jobs').select('*').eq('company_id', companyId).order('created_at', { ascending: false });
  if (error) throw error;
  return (data || []) as JobItem[];
}

export async function updateCompanyJobStatus(jobId: string, userId: string, status: 'active' | 'paused' | 'closed') {
  const companyId = await resolveCompanyId(userId);
  const { data, error } = await supabase.from('jobs')
    .update({ status, updated_at: new Date().toISOString() })
    .eq('id', jobId).eq('company_id', companyId).select('id,status').single();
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

export async function isCuneneAdmin(): Promise<boolean> {
  const { data, error } = await supabase.rpc('is_cunene_admin');
  if (error) throw error;
  return data === true;
}

export async function getCompaniesDirectory() {
  const { data, error } = await supabase.from('companies')
    .select('id,user_id,name,industry,setor,municipality,logo_url,cover_url,slogan,website,business_type,business_category,descricao,nif,address,email,phone,whatsapp,services')
    .eq('approval_status','approved').order('created_at', { ascending: false }).limit(200);
  if (error) throw error;
  return (data || []).map((row: any) => ({
    ...row, business_type: row.business_type === 'loja' ? 'loja' : 'empresa',
    industry: row.industry || row.setor || 'Comércio e serviços',
    municipality: row.municipality || 'Angola',
  }));
}

export async function getStoreNews() {
  const { data: approvedCompanies, error: companiesError } = await supabase.from('companies')
    .select('user_id').eq('approval_status', 'approved').limit(300);
  if (companiesError) throw companiesError;
  // companies.user_id is nullable TEXT; only pass actual UUIDs to community_posts.author_id.
  const ownerIds = [...new Set((approvedCompanies || []).flatMap((row: any) => {
    const value = row?.user_id;
    if (typeof value !== 'string') return [];
    const id = value.trim();
    return UUID_RE.test(id) ? [id] : [];
  }))];
  const companyUpdatesResult = ownerIds.length
    ? await supabase.from('community_posts')
      .select('id,author_id,author_name,author_avatar,content,image_url,category,created_at')
      .eq('author_type', 'empresa').in('author_id', ownerIds)
      .order('created_at', { ascending: false }).limit(40)
    : { data: [], error: null };
  if (companyUpdatesResult.error) throw companyUpdatesResult.error;
  if (companyUpdatesResult.data?.length) return companyUpdatesResult.data;
  const { data: platformNews, error: newsError } = await supabase.from('telecom_news')
    .select('id,title,summary,image_url,badge,municipality,source_url,published_at')
    .order('published_at', { ascending: false }).limit(40);
  if (newsError) throw newsError;
  return platformNews || [];
}

export function cleanProductDescription(raw = ''): string {
  return String(raw)
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`[^`]+`/g, ' ')
    .replace(/<\/?[a-z][^>]*>/gi, ' ')
    .replace(/\b(?:c[oó]digo|sku|id interno|id|refer[eê]ncia interna|ref)\s*[:#-]\s*[a-z0-9_-]{3,}/gi, ' ')
    .replace(/\b[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\b/gi, ' ')
    .replace(/[ \t]{2,}/g, ' ').trim();
}

export async function getProducts(): Promise<ProductItem[]> {
  const { data, error } = await supabase.from('marketplace').select('*').eq('status', 'active').eq('approval_status','approved').order('is_pinned',{ascending:false}).order('pinned_at',{ascending:false,nullsFirst:false}).order('created_at', { ascending: false }).limit(100);
  if (error) throw error;
  const rows = data || [];
  const sellerIds = [...new Set(rows.map((row: any) => String(row.company_id || '')).filter(Boolean))];
  const { data: sellers, error: sellerError } = sellerIds.length
    ? await supabase.from('companies').select('user_id,name,business_type,business_category').in('user_id', sellerIds)
    : { data: [], error: null };
  if (sellerError) throw sellerError;
  const sellerMap: Record<string, any> = {};
  (sellers || []).forEach((seller: any) => { sellerMap[String(seller.user_id)] = seller; });
  return rows.map((row: any) => ({
    ...row,
    is_pinned: !!row.is_pinned && (!row.pinned_until || new Date(row.pinned_until).getTime() > Date.now()),
    company_name: sellerMap[String(row.company_id)]?.name || 'Fornecedor CuneneVagas',
    seller_type: sellerMap[String(row.company_id)]?.business_type || 'empresa',
    seller_category: sellerMap[String(row.company_id)]?.business_category || null,
  })).sort((a:any,b:any)=>Number(b.is_pinned)-Number(a.is_pinned)) as ProductItem[];
}

export async function createProduct(userId: string, input: { title: string; description: string; price: number; category: string; condition: string; phone: string; imageUrl?: string | null; minimumOrderQuantity?: number; wholesalePrice?: number | null; supplyCapacity?: string; deliveryTerms?: string }) {
  const { error } = await supabase.from('marketplace').insert({
    company_id: userId,
    titulo: input.title.trim(),
    descricao: input.description.trim(),
    preco: input.price,
    categoria: input.category,
    condicao: input.condition,
    whatsapp_contact: input.phone.trim(),
    imagem_url: input.imageUrl || null,
    status: 'active', approval_status: 'pending_review', approval_requested_at: new Date().toISOString(),
    stock: 1,
    minimum_order_quantity: Math.max(1, Math.floor(input.minimumOrderQuantity || 1)),
    wholesale_price: input.wholesalePrice || null,
    supply_capacity: input.supplyCapacity?.trim() || null,
    delivery_terms: input.deliveryTerms?.trim() || null,
    is_wholesale: true,
  });
  if (error) throw error;
}

export async function updateMarketplaceProduct(userId: string, productId: string, input: { title: string; description: string; price: number; category: string; condition: string; phone: string; imageUrl?: string | null; minimumOrderQuantity?: number; wholesalePrice?: number | null; supplyCapacity?: string; deliveryTerms?: string }) {
  const { data, error } = await supabase.from('marketplace').update({
    titulo: input.title.trim(),
    descricao: input.description.trim(),
    preco: input.price,
    categoria: input.category.trim() || 'Outros',
    condicao: input.condition.trim() || 'Novo',
    whatsapp_contact: input.phone.trim(),
    imagem_url: input.imageUrl || null,
    minimum_order_quantity: Math.max(1, Math.floor(input.minimumOrderQuantity || 1)),
    wholesale_price: input.wholesalePrice || null,
    supply_capacity: input.supplyCapacity?.trim() || null,
    delivery_terms: input.deliveryTerms?.trim() || null,
    is_wholesale: true,
    updated_at: new Date().toISOString(),
  }).eq('id', productId).eq('company_id', userId).select('id').maybeSingle();
  if (error) throw error;
  if (!data) throw new Error('Não foi possível editar este produto. Confirma se pertence à tua conta.');
}

export async function deleteMarketplaceProduct(userId: string, productId: string) {
  const { data, error } = await supabase.from('marketplace').delete()
    .eq('id', productId).eq('company_id', userId).select('id').maybeSingle();
  if (error) throw error;
  if (!data) throw new Error('Não foi possível remover este produto. Confirma se pertence à tua conta.');
}

export async function getPublishedExams(): Promise<ExamItem[]> {
  const { data, error } = await supabase.from('recruitment_exams').select('id,title,description,duration_minutes,passing_score,max_attempts,job_id,exam_scope').eq('status', 'published').eq('approval_status','approved').order('created_at', { ascending: false });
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
  const attempt = typeof data === 'string' ? JSON.parse(data) : data;
  if (!attempt?.id) throw new Error('O servidor não devolveu a tentativa do exame.');
  const { data: savedAttempt, error: attemptError } = await supabase.from('recruitment_exam_attempts')
    .select('answers').eq('id', attempt.id).maybeSingle();
  if (attemptError) throw attemptError;
  return { ...attempt, answers: savedAttempt?.answers && typeof savedAttempt.answers === 'object' ? savedAttempt.answers : {} };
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

export async function createCompany(userId: string, profile: AppProfile, input: { name: string; industry: string; description: string; phone: string; municipality: string; nif?: string; email?: string; website?: string; address?: string; slogan?: string; services?: string[]; logo_url?: string | null; cover_url?: string | null; business_type?: 'loja' | 'empresa'; business_category?: string }) {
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
    business_type: input.business_type || 'empresa', business_category: input.business_category?.trim() || null,
    approval_status: 'pending_review', approval_requested_at: new Date().toISOString(),
  }, { onConflict: 'id' });
  if (error) throw error;
  // A criação da empresa não altera o tipo original da conta. O modo activo
  // é guardado separadamente em user_settings.active_mode.
}

export async function updateCompanyProfile(userId: string, input: { name: string; industry: string; description: string; phone: string; municipality: string; nif?: string; email?: string; website?: string; address?: string; slogan?: string; services?: string[]; logo_url?: string | null; cover_url?: string | null; business_type?: 'loja' | 'empresa'; business_category?: string }) {
  const companyId = await resolveCompanyId(userId);
  const { error } = await supabase.from('companies').update({
    name: input.name.trim(), industry: input.industry.trim(), setor: input.industry.trim(),
    descricao: input.description.trim(), phone: input.phone.trim(), whatsapp: input.phone.trim(),
    municipality: input.municipality.trim(), nif: input.nif?.trim() || null,
    email: input.email?.trim() || null, website: input.website?.trim() || null,
    address: input.address?.trim() || null, slogan: input.slogan?.trim() || null,
    services: input.services || [], business_type: input.business_type || 'empresa', business_category: input.business_category?.trim() || null, logo_url: input.logo_url || null, cover_url: input.cover_url || null,
  }).eq('id', companyId);
  if (error) throw error;
}

export async function createJob(userId: string, input: { title: string; description: string; municipality: string; category: string; contract: string; salary: string; requirements: string; whatsapp: string; companyName: string }) {
  const companyId = await resolveCompanyId(userId);
  const salary = input.salary.trim() ? parseAngolanAmount(input.salary) : null;
  const { error } = await supabase.from('jobs').insert({
    company_id: companyId,
    titulo: input.title.trim(),
    descricao: input.description.trim(),
    salario: Number.isFinite(salary as number) ? salary : null,
    municipio: input.municipality.trim(),
    categoria: input.category.trim(),
    tipo_contrato: input.contract.trim(),
    requisitos: input.requirements.trim(),
    whatsapp_contato: input.whatsapp.trim(),
    company_name: input.companyName.trim(),
    status: 'active', approval_status: 'pending_review', approval_requested_at: new Date().toISOString(),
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
  const {data,error}=await supabase.from('community_posts').select('id,author_id,author_type,author_name,author_avatar,content,image_url,video_url,link_url,category,likes_count,comments_count,created_at,poll,is_pinned,pinned_at,pinned_until').order('is_pinned',{ascending:false}).order('pinned_at',{ascending:false,nullsFirst:false}).order('created_at',{ascending:false}).limit(60);
  if(error)throw error;const rows=(data||[]).map((r:any)=>({...r,is_pinned:!!r.is_pinned&&(!r.pinned_until||new Date(r.pinned_until).getTime()>Date.now())})).sort((a:any,b:any)=>Number(b.is_pinned)-Number(a.is_pinned));const ids=[...new Set(rows.filter((r:any)=>!r.author_avatar||!r.author_name).map((r:any)=>r.author_id).filter(Boolean))];if(!ids.length)return rows;
  const [{data:profiles,error:pe},{data:companies,error:ce}]=await Promise.all([supabase.from('profiles').select('id,full_name,avatar_url').in('id',ids),supabase.from('companies').select('user_id,name,logo_url').in('user_id',ids)]);
  if(pe)throw pe;if(ce)throw ce;const pm=new Map((profiles||[]).map((x:any)=>[String(x.id),x])),cm=new Map((companies||[]).map((x:any)=>[String(x.user_id),x]));
  return rows.map((r:any)=>{const p:any=pm.get(String(r.author_id)),c:any=cm.get(String(r.author_id));return {...r,author_name:r.author_name||c?.name||p?.full_name||'Membro CuneneVagas',author_avatar:r.author_avatar||c?.logo_url||p?.avatar_url||null};});
}
export async function getPublicProfile(profileId:string,viewerId?:string){if(viewerId!==profileId){const {data:visible,error:visibilityError}=await supabase.rpc('is_profile_visible',{p_profile_id:profileId});if(visibilityError)throw visibilityError;if(visible!==true)return null;}const {data,error}=await supabase.from('profiles').select('*').eq('id',profileId).maybeSingle();if(error)throw error;if(!data)return null;const company=await getCompanyProfile(profileId);return {...data,role:company?'empresa':(data.role==='empresa'?'empresa':'candidato'),company};}
export async function getPublicProfileContent(profileId:string,companyOnly=false){const postsQuery=companyOnly?supabase.from('community_posts').select('id,author_id,author_name,author_avatar,content,image_url,link_url,category,likes_count,comments_count,created_at,is_pinned,pinned_at,pinned_until').eq('author_id',profileId).eq('author_type','empresa'):supabase.from('community_posts').select('id,author_id,author_name,author_avatar,content,image_url,link_url,category,likes_count,comments_count,created_at,is_pinned,pinned_at,pinned_until').eq('author_id',profileId);const [posts,jobs,products]=await Promise.all([postsQuery.order('is_pinned',{ascending:false}).order('created_at',{ascending:false}).limit(40),supabase.from('jobs').select('*').eq('company_id',profileId).eq('status','active').eq('approval_status','approved').order('is_pinned',{ascending:false}).order('created_at',{ascending:false}).limit(40),supabase.from('marketplace').select('*').eq('company_id',profileId).eq('status','active').eq('approval_status','approved').order('is_pinned',{ascending:false}).order('created_at',{ascending:false}).limit(60)]);for(const r of [posts,jobs,products])if(r.error)throw r.error;let postRows=posts.data||[];if(postRows.some((p:any)=>!p.author_avatar||!p.author_name)){const [{data:profile},{data:company}]=await Promise.all([supabase.from('profiles').select('full_name,avatar_url').eq('id',profileId).maybeSingle(),supabase.from('companies').select('name,logo_url').eq('user_id',profileId).maybeSingle()]);postRows=postRows.map((p:any)=>({...p,author_name:p.author_name||company?.name||profile?.full_name||'Membro',author_avatar:p.author_avatar||company?.logo_url||profile?.avatar_url||null}));}const activePosts=postRows.map((p:any)=>({...p,is_pinned:!!p.is_pinned&&(!p.pinned_until||new Date(p.pinned_until).getTime()>Date.now())})).sort((a:any,b:any)=>Number(b.is_pinned)-Number(a.is_pinned));const activeJobs=(jobs.data||[]).map((r:any)=>({...r,is_pinned:!!r.is_pinned&&(!r.pinned_until||new Date(r.pinned_until).getTime()>Date.now())})).sort((a:any,b:any)=>Number(b.is_pinned)-Number(a.is_pinned));const activeProducts=(products.data||[]).map((r:any)=>({...r,is_pinned:!!r.is_pinned&&(!r.pinned_until||new Date(r.pinned_until).getTime()>Date.now())})).sort((a:any,b:any)=>Number(b.is_pinned)-Number(a.is_pinned));return {posts:activePosts,jobs:activeJobs,products:activeProducts};}
export async function recordProfileVisit(profileId:string){const {data,error}=await supabase.rpc('record_profile_visit',{p_profile_id:profileId});if(error)throw error;return Number(data||0);}

export async function createCommunityPost(user: AppProfile, content: string, category: string, imageUrl?: string | null, linkUrl?: string | null) {
  if (user.role === 'empresa') {
    const company = await getCompanyProfile(user.id);
    if (!company || company.approval_status !== 'approved') {
      throw new Error('A loja/empresa precisa de aprovação do administrador antes de publicar novidades.');
    }
  }
  const cleanContent = content.trim();
  if (!cleanContent) throw new Error('A publicação não pode estar vazia.');
  const { error } = await supabase.from('community_posts').insert({
    author_id: user.id,
    author_type: user.role === 'empresa' ? 'empresa' : 'candidato',
    author_name: user.full_name,
    author_avatar: user.avatar_url || null,
    content: cleanContent,
    category,
    image_url: imageUrl || null,
    link_url: linkUrl || null,
  });
  if (error) throw error;
}

export async function getCompanyProfile(userId: string) {
  const { data: byUser, error: userError } = await supabase.from('companies').select('*').eq('user_id', userId).maybeSingle();
  if (userError) throw userError;
  if (byUser) return byUser;
  const { data, error } = await supabase.from('companies').select('*').eq('id', userId).maybeSingle();
  if (error) throw error;
  return data;
}

export async function getCompanyApplications(userId: string) {
  const jobs = await getMyJobs(userId);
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

export async function getPostComments(postId:string){const {data,error}=await supabase.from('post_comments').select('id,post_id,author_id,author_name,content,created_at,parent_comment_id').eq('post_id',postId).order('created_at',{ascending:true}).limit(100);if(error)throw error;const rows=data||[],ids=[...new Set(rows.map((r:any)=>r.author_id).filter(Boolean))];if(!ids.length)return rows;const [{data:profiles,error:pe},{data:companies,error:ce}]=await Promise.all([supabase.from('profiles').select('id,full_name,avatar_url').in('id',ids),supabase.from('companies').select('user_id,name,logo_url').in('user_id',ids)]);if(pe)throw pe;if(ce)throw ce;const pm=new Map((profiles||[]).map((p:any)=>[String(p.id),p])),cm=new Map((companies||[]).map((c:any)=>[String(c.user_id),c]));return rows.map((r:any)=>{const p:any=pm.get(String(r.author_id)),c:any=cm.get(String(r.author_id));return {...r,author_avatar:c?.logo_url||p?.avatar_url||null,author_name:r.author_name||c?.name||p?.full_name||'Membro'};});}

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

export async function setAccountRole(userId: string, role: 'candidato' | 'empresa') {
  const { error } = await supabase.from('profiles').update({
    role, updated_at: new Date().toISOString(),
  }).eq('id', userId);
  if (error) throw error;
}

export async function getUserSettings(userId: string) {
  const { data, error } = await supabase.from('user_settings').select('*').eq('user_id', userId).maybeSingle();
  if (error) throw error;
  if (data) return data;
  const { data: profile, error: profileError } = await supabase.from('profiles').select('role').eq('id', userId).maybeSingle();
  if (profileError) throw profileError;
  return {
    user_id: userId, email_notifications: true, push_notifications: true,
    application_updates: true, marketing_messages: false,
    profile_visibility: 'public', active_mode: profile?.role === 'empresa' ? 'empresa' : 'candidato',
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
  const companyId = await resolveCompanyId(userId);
  const { data, error } = await supabase.from('recruitment_exams')
    .select('id,title,description,duration_minutes,passing_score,max_attempts,job_id,status,approval_status,created_at')
    .eq('company_id', companyId).order('created_at', { ascending: false });
  if (error) throw error;
  return data || [];
}

export async function createCompanyExam(userId: string, input: {
  jobId: string; title: string; description: string; durationMinutes: number;
  passingScore: number; maxAttempts: number;
  questions: { question_text: string; question_type: 'multiple_choice' | 'true_false' | 'short_answer'; options: string[]; correct_answer: string; points: number; explanation?: string }[];
}) {
  if (!input.jobId) throw new Error('Associa o exame a uma das tuas vagas.');
  if (!input.title.trim() || input.title.trim().length < 3 || input.title.trim().length > 180) throw new Error('O título deve ter entre 3 e 180 caracteres.');
  if (!Number.isInteger(input.durationMinutes) || input.durationMinutes < 5 || input.durationMinutes > 240) throw new Error('A duração deve estar entre 5 e 240 minutos.');
  if (!Number.isFinite(input.passingScore) || input.passingScore < 0 || input.passingScore > 100) throw new Error('A nota mínima deve estar entre 0 e 100%.');
  if (!Number.isInteger(input.maxAttempts) || input.maxAttempts < 1 || input.maxAttempts > 5) throw new Error('As tentativas devem estar entre 1 e 5.');
  if (!input.questions.length || input.questions.length > 100) throw new Error('Adiciona entre 1 e 100 perguntas.');
  const companyId = await resolveCompanyId(userId);
  const { data: ownedJob, error: jobError } = await supabase.from('jobs').select('id').eq('id', input.jobId).eq('company_id', companyId).maybeSingle();
  if (jobError) throw jobError;
  if (!ownedJob) throw new Error('A vaga seleccionada não pertence à tua empresa.');

  const questionRows = input.questions.map((question, index) => {
    const text = question.question_text.trim();
    if (text.length < 3 || text.length > 2000) throw new Error(`A pergunta ${index + 1} deve ter entre 3 e 2000 caracteres.`);
    const points = Number(question.points);
    if (!Number.isFinite(points) || points <= 0 || points > 1000) throw new Error(`A pontuação da pergunta ${index + 1} é inválida.`);
    const isWritten = question.question_type === 'short_answer';
    const options = isWritten ? ['Resposta escrita', 'Não aplicável'] : question.options;
    if (!isWritten && (!Array.isArray(options) || options.length < 2 || options.length > 8 || options.some(option => !option.trim()))) {
      throw new Error(`A pergunta ${index + 1} deve ter entre 2 e 8 opções preenchidas.`);
    }
    const correctOption = isWritten ? null : options.findIndex(option => option.trim().toLocaleLowerCase() === question.correct_answer.trim().toLocaleLowerCase());
    if (!isWritten && (correctOption === null || correctOption < 0)) throw new Error(`Selecciona a resposta correcta da pergunta ${index + 1}.`);
    if (question.question_type !== 'multiple_choice' && question.question_type !== 'true_false' && question.question_type !== 'short_answer') throw new Error('Tipo de pergunta não suportado.');
    return { question: { exam_id: '', question_text: text, question_type: question.question_type, options, points: Math.max(1, points), position: index }, answerKey: { correct_option: correctOption, correct_text: isWritten ? (question.correct_answer.trim() || null) : null, accepted_answers: [], requires_manual_review: isWritten, accepted_text_answers: [], manual_review: isWritten, explanation: question.explanation?.trim() || null } };
  });

  const { data: exam, error: examError } = await supabase.from('recruitment_exams').insert({
    company_id: companyId, created_by: userId, owner_type: 'company', exam_scope: 'job',
    result_mode: 'mixed', job_id: input.jobId, title: input.title.trim(),
    description: input.description.trim() || null, duration_minutes: input.durationMinutes,
    passing_score: input.passingScore, max_attempts: input.maxAttempts, status: 'draft',
  }).select('id').single();
  if (examError) throw examError;

  try {
    const questionsToInsert = questionRows.map(row => ({ ...row.question, exam_id: exam.id }));
    const { data: insertedQuestions, error: questionsError } = await supabase.from('recruitment_exam_questions')
      .insert(questionsToInsert).select('id');
    if (questionsError) throw questionsError;
    if (!insertedQuestions || insertedQuestions.length !== questionRows.length) throw new Error('Nem todas as perguntas foram guardadas.');
    const keysToInsert = insertedQuestions.map((question:any,index:number)=>({ ...questionRows[index].answerKey, question_id: question.id }));
    const { error: keysError } = await supabase.from('recruitment_exam_answer_keys').insert(keysToInsert);
    if (keysError) throw keysError;
    return exam.id as string;
  } catch (error) {
    await supabase.from('recruitment_exam_questions').delete().eq('exam_id', exam.id);
    await supabase.from('recruitment_exams').delete().eq('id', exam.id);
    throw error;
  }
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
  const companyId = await resolveCompanyId(userId);
  const { data, error } = await supabase.from('recruitment_exams')
    .update({ status: 'pending_review', approval_status: 'pending_review', approval_requested_at: new Date().toISOString(), updated_at: new Date().toISOString() })
    .eq('id', examId).eq('company_id', companyId).select('id,status,approval_status').single();
  if (error) throw error;
  return data;
}

export async function getCompanyRatings(companyId:string){const {data,error}=await supabase.from('company_ratings').select('company_id,user_id,stars,comment,created_at').eq('company_id',companyId).order('created_at',{ascending:false}).limit(100);if(error)throw error;const rows=data||[],ids=[...new Set(rows.map((r:any)=>r.user_id).filter(Boolean))];if(!ids.length)return rows;const {data:profiles,error:pe}=await supabase.from('profiles').select('id,full_name,avatar_url').in('id',ids);if(pe)throw pe;const byId=new Map((profiles||[]).map((p:any)=>[String(p.id),p]));return rows.map((r:any)=>({...r,reviewer:byId.get(String(r.user_id))||null}));}

export async function saveCompanyRating(companyId: string, userId: string, stars: number, comment: string) {
  if (!Number.isInteger(stars) || stars < 1 || stars > 5) throw new Error('Selecciona uma classificação entre 1 e 5 estrelas.');
  if (comment.trim().length > 500) throw new Error('O comentário da avaliação não pode ultrapassar 500 caracteres.');
  const { data: company, error: companyError } = await supabase.from('companies').select('id,user_id').eq('id', companyId).maybeSingle();
  if (companyError) throw companyError;
  if (!company) throw new Error('Empresa não encontrada.');
  if (company.id === userId || company.user_id === userId) throw new Error('Não podes avaliar a tua própria empresa.');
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

export async function setCommunityPostPinned(postId:string,pinned:boolean){const {data,error}=await supabase.rpc('admin_set_community_post_pinned',{p_post_id:postId,p_pinned:pinned});if(error)throw error;if(data!==true)throw new Error('Publicação não encontrada ou não actualizada.');}


export async function reviewPlatformContent(entityType:'company'|'job'|'product'|'exam',entityId:string,approve:boolean,note?:string){
  const {data,error}=await supabase.rpc('admin_review_platform_content',{p_entity_type:entityType,p_entity_id:entityId,p_approve:approve,p_admin_note:note||null});
  if(error)throw error;return data;
}
export async function setContentPinned(entityType:'company'|'job'|'product'|'post',entityId:string,pinned:boolean,durationDays=30){
  const {data,error}=await supabase.rpc('admin_set_content_pin',{p_entity_type:entityType,p_entity_id:entityId,p_pinned:pinned,p_duration_days:durationDays});
  if(error)throw error;if(data!==true)throw new Error('Conteúdo não encontrado ou não actualizado.');
}
export async function sendBroadcastNotification(title:string,message:string){
  const {data,error}=await supabase.rpc('admin_send_broadcast_notification',{p_title:title,p_message:message});
  if(error)throw error;return Number(data||0);
}
