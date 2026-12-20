export type AppRole = 'candidato' | 'empresa' | 'admin';

export interface AppProfile {
  id: string;
  full_name: string;
  role: AppRole;
  municipio?: string | null;
  whatsapp?: string | null;
  phone?: string | null;
  avatar_url?: string | null;
  cv_file_name?: string | null;
  headline?: string | null;
  bio?: string | null;
  profession?: string | null;
  education?: string | null;
  skills?: string[] | null;
  availability?: string | null;
  cv_url?: string | null;
  cover_url?: string | null;
  experience_years?: number | null;
  languages?: string[] | null;
  gender?: string | null;
  experiences?: any[] | null;
  educations?: any[] | null;
}

export interface JobItem {
  id: string;
  company_id?: string | null;
  titulo: string;
  title?: string | null;
  location?: string | null;
  descricao?: string | null;
  salario?: number | string | null;
  municipio?: string | null;
  tipo_contrato?: string | null;
  requisitos?: string | null;
  whatsapp_contato?: string | null;
  categoria?: string | null;
  status?: string | null;
  destaque?: boolean;
  created_at?: string;
  company_name?: string | null;
  company_logo?: string | null;
  data_limite?: string | null;
}

export interface ProductItem {
  id: string;
  company_id?: string | null;
  company_name?: string | null;
  seller_type?: string | null;
  seller_category?: string | null;
  titulo: string;
  descricao?: string | null;
  preco?: number | null;
  imagem_url?: string | null;
  categoria?: string | null;
  condicao?: string | null;
  stock?: number;
  whatsapp_contact?: string | null;
  minimum_order_quantity?: number | null;
  wholesale_price?: number | null;
  supply_capacity?: string | null;
  delivery_terms?: string | null;
  is_wholesale?: boolean;
  status?: string | null;
  created_at?: string;
}

export interface ExamQuestionItem {
  id: string;
  exam_id: string;
  question_text: string;
  question_type: 'multiple_choice' | 'true_false' | 'short_answer' | string;
  options: string[];
  points: number;
  position: number;
}

export interface ExamItem {
  id: string;
  title: string;
  description?: string | null;
  duration_minutes: number;
  passing_score: number;
  max_attempts: number;
  job_id?: string | null;
  exam_scope?: string | null;
  questions: ExamQuestionItem[];
}
