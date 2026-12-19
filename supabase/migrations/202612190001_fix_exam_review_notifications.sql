-- Align manual recruitment exam result notifications with the current notifications table.
-- No table or existing user data is changed by this migration.
CREATE OR REPLACE FUNCTION public.review_recruitment_exam_attempt(
  p_attempt_id uuid,
  p_manual_scores jsonb DEFAULT '{}'::jsonb,
  p_note text DEFAULT NULL::text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'auth'
AS $function$
declare
  v_actor uuid := auth.uid();
  v_attempt public.recruitment_exam_attempts%rowtype;
  v_exam public.recruitment_exams%rowtype;
  v_manual_max numeric := 0;
  v_manual_score numeric := 0;
  v_objective numeric := 0;
  v_total numeric := 0;
  v_final_pct numeric := 0;
  v_passed boolean := false;
  v_required integer := 0;
  v_scored integer := 0;
  v_pair record;
begin
  if v_actor is null then raise exception 'Inicia sessão para validar o resultado.'; end if;
  if jsonb_typeof(coalesce(p_manual_scores,'{}'::jsonb)) <> 'object' then
    raise exception 'As notas das respostas escritas são inválidas.';
  end if;

  select * into v_attempt from public.recruitment_exam_attempts
  where id=p_attempt_id and status='submitted' for update;
  if not found then raise exception 'Tentativa submetida não encontrada.'; end if;

  select * into v_exam from public.recruitment_exams where id=v_attempt.exam_id;
  if not found then raise exception 'Exame não encontrado.'; end if;

  if not public.is_cunene_admin() and not exists (
    select 1 from public.companies c
    where c.id=v_exam.company_id and (c.id=v_actor or c.user_id=v_actor::text)
  ) then raise exception 'Não tens autorização para validar este resultado.'; end if;

  select count(*),coalesce(sum(q.points),0) into v_required,v_manual_max
  from public.recruitment_exam_questions q
  where q.exam_id=v_exam.id and q.question_type='short_answer';

  for v_pair in select key,value from jsonb_each_text(coalesce(p_manual_scores,'{}'::jsonb))
  loop
    if v_pair.key !~* '^[0-9a-f-]{36}$' then
      raise exception 'Identificador de pergunta inválido.';
    end if;
    if not exists (
      select 1 from public.recruitment_exam_questions q
      where q.id=v_pair.key::uuid and q.exam_id=v_exam.id and q.question_type='short_answer'
    ) then raise exception 'A nota contém uma pergunta que não pertence a este exame.'; end if;
    if v_pair.value !~ '^[0-9]+([.][0-9]+)?$' then raise exception 'Pontuação inválida.'; end if;
    if v_pair.value::numeric > (
      select q.points from public.recruitment_exam_questions q where q.id=v_pair.key::uuid
    ) then raise exception 'A pontuação ultrapassa o valor da pergunta.'; end if;
    v_manual_score := v_manual_score + v_pair.value::numeric;
    v_scored := v_scored + 1;
  end loop;

  if v_scored <> v_required then
    raise exception 'Avalia todas as respostas escritas antes de publicar o resultado.';
  end if;

  v_objective := coalesce(v_attempt.objective_score,v_attempt.score,0);
  v_total := v_objective + v_manual_score;
  v_final_pct := case when coalesce(v_attempt.max_score,0)>0
    then round((v_total/v_attempt.max_score)*100,2) else 0 end;
  v_passed := v_final_pct >= coalesce(v_exam.passing_score,60);

  update public.recruitment_exam_attempts
  set manual_score=v_manual_score,
      manual_scores=coalesce(p_manual_scores,'{}'::jsonb),
      final_score=v_total,
      final_percentage=v_final_pct,
      final_passed=v_passed,
      score=v_total,
      percentage=v_final_pct,
      passed=v_passed,
      review_status='released',
      review_published=true,
      reviewed_by=v_actor,
      reviewed_at=now(),
      reviewer_note=nullif(left(coalesce(p_note,''),2000),''),
      review_note=nullif(left(coalesce(p_note,''),2000),''),
      result_released_at=now()
  where id=p_attempt_id;

  insert into public.notifications(
    user_id,actor_id,type,title,message,entity_type,entity_id,read_at,created_at
  ) values (
    v_attempt.candidate_id,
    v_actor,
    'exam_result',
    'Resultado final do exame',
    'O resultado final de "'||v_exam.title||'" foi publicado: '||v_final_pct||'%.',
    'exam_attempt',
    p_attempt_id::text,
    null,
    now()
  );

  return jsonb_build_object(
    'id',p_attempt_id,
    'final_score',v_total,
    'final_percentage',v_final_pct,
    'final_passed',v_passed,
    'review_status','released',
    'result_released_at',now()
  );
end;
$function$;
