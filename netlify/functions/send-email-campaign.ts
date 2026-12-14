import { Resend } from 'resend';
import { createClient } from '@supabase/supabase-js';

const ADMIN_EMAIL = 'oficialgabrielag@gmail.com';
const FROM_EMAIL = 'CuneneVagas <reply@cunenevagas.online>';

export const handler = async (event: any) => {
  const headers = { 'Content-Type': 'application/json' };
  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, headers, body: JSON.stringify({ error: 'Método não permitido.' }) };
  }

  try {
    const authorization = event.headers?.authorization || event.headers?.Authorization || '';
    const token = authorization.startsWith('Bearer ') ? authorization.slice(7) : '';
    if (!token) {
      return { statusCode: 401, headers, body: JSON.stringify({ error: 'Sessão não encontrada.' }) };
    }

    const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || 'https://gdjyrgufdjboqkusredk.supabase.co';
    const supabaseKey = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_PUBLISHABLE_KEY;
    const resendKey = process.env.RESEND_API_KEY;
    if (!supabaseKey || !resendKey) {
      return { statusCode: 500, headers, body: JSON.stringify({ error: 'Configuração do serviço de email incompleta.' }) };
    }

    // Esta função não usa service_role. Todas as operações são feitas com a sessão
    // autenticada do administrador e sujeitas às políticas RLS.
    const supabase = createClient(supabaseUrl, supabaseKey, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { headers: { Authorization: `Bearer ${token}` } }
    });
    const { data: authData, error: authError } = await supabase.auth.getUser(token);
    const user = authData?.user;
    if (authError || !user || (user.email || '').toLowerCase() !== ADMIN_EMAIL) {
      return { statusCode: 403, headers, body: JSON.stringify({ error: 'Apenas o administrador pode enviar campanhas.' }) };
    }

    let payload: any;
    try { payload = JSON.parse(event.body || '{}'); }
    catch { return { statusCode: 400, headers, body: JSON.stringify({ error: 'Pedido JSON inválido.' }) }; }

    const { subject, content, targetAudience, campaignId } = payload;
    if (typeof subject !== 'string' || !subject.trim() || typeof content !== 'string' || !content.trim()) {
      return { statusCode: 400, headers, body: JSON.stringify({ error: 'Preenche o assunto e o conteúdo do email.' }) };
    }

    const resend = new Resend(resendKey);
    if (targetAudience === 'test') {
      const result = await resend.emails.send({ from: FROM_EMAIL, to: [ADMIN_EMAIL], subject: `[TESTE] ${subject}`, html: content });
      if (result.error) throw new Error(result.error.message);
      return { statusCode: 200, headers, body: JSON.stringify({ success: true, message: 'Email de teste enviado.' }) };
    }

    if (!['all', 'candidates', 'employers'].includes(targetAudience) || !campaignId) {
      return { statusCode: 400, headers, body: JSON.stringify({ error: 'Campanha ou público-alvo inválido.' }) };
    }

    const { data: campaign, error: campaignError } = await supabase
      .from('email_campaigns').select('id, created_by').eq('id', campaignId).single();
    if (campaignError || !campaign || campaign.created_by !== user.id) {
      return { statusCode: 403, headers, body: JSON.stringify({ error: 'Campanha não autorizada.' }) };
    }

    let recipients: any[] = [];
    const { data: rpcRecipients, error: rpcError } = await supabase.rpc('admin_get_email_campaign_recipients', {
      p_target_audience: targetAudience
    });
    if (!rpcError && Array.isArray(rpcRecipients)) {
      recipients = rpcRecipients;
    } else {
      const { data: optIns, error: optInError } = await supabase
        .from('email_preferences').select('user_id').eq('marketing_opt_in', true);
      if (optInError) throw optInError;
      const ids = (optIns || []).map((item: any) => item.user_id).filter(Boolean);
      if (ids.length) {
        let query = supabase.from('profiles').select('id,email,role').in('id', ids);
        if (targetAudience === 'candidates') query = query.neq('role', 'empresa').neq('role', 'employer');
        if (targetAudience === 'employers') query = query.or('role.eq.empresa,role.eq.employer');
        const { data, error } = await query;
        if (error) throw error;
        recipients = (data || []).map((p: any) => ({ user_id: p.id, email: p.email }));
      }
    }

    const validRecipients = recipients.filter((r: any) =>
      r?.user_id && typeof r.email === 'string' && /^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(r.email)
    );
    if (!validRecipients.length) {
      await supabase.from('email_campaigns').update({ status: 'no_recipients' }).eq('id', campaignId);
      return { statusCode: 409, headers, body: JSON.stringify({ error: 'Não existem destinatários com consentimento para marketing.' }) };
    }

    const logs: any[] = [];
    let sent = 0;
    let failed = 0;
    for (const recipient of validRecipients) {
      try {
        const result = await resend.emails.send({ from: FROM_EMAIL, to: [recipient.email], subject, html: content });
        if (result.error) throw new Error(result.error.message);
        sent++;
        logs.push({ campaign_id: campaignId, user_id: recipient.user_id, recipient_email: recipient.email, status: 'sent', sent_at: new Date().toISOString() });
      } catch (error: any) {
        failed++;
        logs.push({ campaign_id: campaignId, user_id: recipient.user_id, recipient_email: recipient.email, status: 'failed', error_message: String(error?.message || 'Falha no envio') });
      }
    }

    if (logs.length) {
      const { error } = await supabase.from('email_campaign_logs').insert(logs);
      if (error) console.error('Erro ao guardar logs da campanha:', error.message);
    }
    const finalStatus = failed === 0 ? 'sent' : sent === 0 ? 'failed' : 'partial';
    await supabase.from('email_campaigns').update({
      status: finalStatus,
      sent_at: sent > 0 ? new Date().toISOString() : null
    }).eq('id', campaignId);

    return { statusCode: 200, headers, body: JSON.stringify({ success: failed === 0, sent, failed, total: validRecipients.length, message: `${sent} emails enviados; ${failed} falharam.` }) };
  } catch (error: any) {
    console.error('Resend campaign error:', error);
    return { statusCode: 500, headers, body: JSON.stringify({ error: error?.message || 'Erro interno ao enviar emails.' }) };
  }
};
