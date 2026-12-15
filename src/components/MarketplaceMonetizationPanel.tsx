import React, { useEffect, useMemo, useState } from 'react';
import { BadgeCheck, Building2, CheckCircle2, Clock3, CreditCard, Megaphone, Package, RefreshCw, ShieldCheck, Upload, XCircle } from 'lucide-react';
import { MarketplaceProduct, UserProfile } from '../lib/types';
import { StoreService } from '../lib/store';
import { supabase } from '../lib/supabase';

type Plan = {
  code: string; name: string; description: string; amount: number;
  currency: string; duration_days: number; benefit_type: string; is_active: boolean;
};
type RequestRow = {
  id: string; user_id: string; plan_code: string; plan_name: string; amount: number;
  currency: string; duration_days: number; target_product_id: string | null; target_post_id?: string | null;
  payment_method: string; payer_name: string; transaction_reference: string;
  proof_path: string | null; customer_note: string; status: string; submitted_at: string;
  admin_note?: string | null; expires_at?: string | null;
};

interface Props { currentUser: UserProfile | null; products: MarketplaceProduct[]; }

const money = (value: number, currency = 'AOA') => `${Number(value || 0).toLocaleString('pt-AO')} ${currency === 'AOA' ? 'Kz' : currency}`;

// Dados de recebimento definidos pelo administrador; usados também como fallback
// para que o cliente nunca fique sem as instruções quando a tabela estiver vazia.
const DEFAULT_PAYMENT_SETTINGS = {
  payment_details: 'BAI\nTitular: António M.J.Ndala\nIBAN/Conta: 0040 0000 9802 0995 1012 6\nXpress / Unitel Money: +244 976 848 444',
  payment_instructions: 'Efectua o pagamento do valor exacto do plano escolhido. Depois, preenche os dados da operação e anexa o comprovativo. A activação é manual após confirmação do administrador.'
};

const planVisuals: Record<string, { image: string; eyebrow: string }> = {
  product_feature_24h: { image: 'https://images.pexels.com/photos/36551042/pexels-photo-36551042.jpeg?cs=srgb&dl=pexels-ramyphotographer-36551042.jpg&fm=jpg', eyebrow: 'Visibilidade rápida' },
  product_feature_7d: { image: 'https://images.pexels.com/photos/6132652/pexels-photo-6132652.jpeg?cs=srgb&dl=pexels-aderawilson-6132652.jpg&fm=jpg', eyebrow: 'Mais alcance' },
  store_pro_30d: { image: 'https://images.pexels.com/photos/20209020/pexels-photo-20209020.jpeg?cs=srgb&dl=pexels-kangangaphoto243-20209020.jpg&fm=jpg', eyebrow: 'Presença profissional' },
  sponsored_campaign_7d: { image: 'https://images.pexels.com/photos/7793635/pexels-photo-7793635.jpeg?cs=srgb&dl=pexels-yankrukov-7793635.jpg&fm=jpg', eyebrow: 'Campanha patrocinada' },
};

const retryTransient = async <T,>(operation: () => Promise<T>, attempts = 3): Promise<T> => {
  let lastError: any;
  for (let attempt = 0; attempt < attempts; attempt++) {
    try { return await operation(); }
    catch (error: any) {
      lastError = error;
      const transient = error instanceof TypeError || /failed to fetch|network|fetch/i.test(String(error?.message || ''));
      if (!transient || attempt === attempts - 1) throw error;
      await new Promise(resolve => setTimeout(resolve, 450 * (attempt + 1)));
    }
  }
  throw lastError;
};

const readableLoadError = (error: any) => {
  const raw = String(error?.message || error || '');
  if (error instanceof TypeError || /failed to fetch|networkerror/i.test(raw)) {
    return 'Não foi possível estabelecer ligação ao servidor de planos. Os dados da plataforma continuam guardados. Verifica a ligação à internet e tenta novamente.';
  }
  return raw || 'Não foi possível carregar os planos. Tenta novamente.';
};

export const MarketplaceMonetizationPanel: React.FC<Props> = ({ currentUser, products }) => {
  const isAdmin = StoreService.isAdmin(currentUser);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [requests, setRequests] = useState<RequestRow[]>([]);
  const [settings, setSettings] = useState(DEFAULT_PAYMENT_SETTINGS);
  const [myRequests, setMyRequests] = useState<RequestRow[]>([]);
  const [mySubscriptions, setMySubscriptions] = useState<any[]>([]);
  const [tab, setTab] = useState<'plans' | 'admin'>('plans');
  const [planCode, setPlanCode] = useState('');
  const [productId, setProductId] = useState('');
  const [contentType, setContentType] = useState<'product' | 'post'>('product');
  const [postId, setPostId] = useState('');
  const [selectablePosts, setSelectablePosts] = useState<any[]>([]);
  const [paymentMethod, setPaymentMethod] = useState('Transferência bancária');
  const [payerName, setPayerName] = useState('');
  const [reference, setReference] = useState('');
  const [note, setNote] = useState('');
  const [proof, setProof] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');
  const [adminNote, setAdminNote] = useState<Record<string,string>>({});
  const [priceDrafts, setPriceDrafts] = useState<Record<string,string>>({});

  const selectedPlan = plans.find(p => p.code === planCode);
  const selectableProducts = useMemo(() => products.filter(p => p.seller_id === currentUser?.id && p.status === 'available'), [products,currentUser?.id]);

  const load = async () => {
    setLoading(true);
    setMessage('');
    try {
      // O catálogo é independente das instruções de pagamento: uma falha nas
      // instruções nunca deve esconder os planos disponíveis.
      const planResult = await retryTransient(async () => {
        const result = await supabase.from('marketplace_plan_catalog').select('*').order('sort_order');
        if (result.error) throw result.error;
        return result;
      });
      setPlans((planResult.data || []) as Plan[]);

      try {
        const settingsResult = await retryTransient(async () => {
          const result = await supabase.from('marketplace_payment_settings').select('id,payment_details,payment_instructions').eq('id', true).maybeSingle();
          if (result.error) throw result.error;
          return result;
        });
        if (settingsResult.data) {
          setSettings({
            payment_details: settingsResult.data.payment_details?.trim() || DEFAULT_PAYMENT_SETTINGS.payment_details,
            payment_instructions: settingsResult.data.payment_instructions?.trim() || DEFAULT_PAYMENT_SETTINGS.payment_instructions
          });
        } else if (settingsResult.error) {
          console.warn('Planos carregados; instruções de pagamento temporariamente indisponíveis:', settingsResult.error.message);
        }
      } catch (settingsError) {
        console.warn('Planos carregados; não foi possível obter as instruções de pagamento:', settingsError);
      }

      if (currentUser) {
        const [requestResult, subscriptionResult, ownPostsResult] = await Promise.allSettled([
          retryTransient(() => supabase.from('marketplace_plan_requests').select('*').eq('user_id', currentUser.id).order('submitted_at',{ascending:false}).limit(20)),
          retryTransient(() => supabase.from('marketplace_subscriptions').select('*').eq('user_id', currentUser.id).eq('status','active').gt('expires_at',new Date().toISOString()).order('expires_at',{ascending:false})),
          retryTransient(() => supabase.from('community_posts').select('id,content,category,image_url,created_at').eq('author_id', currentUser.id).order('created_at',{ascending:false}).limit(100))
        ]);
        if (requestResult.status === 'fulfilled' && !requestResult.value.error) setMyRequests((requestResult.value.data || []) as RequestRow[]);
        if (subscriptionResult.status === 'fulfilled' && !subscriptionResult.value.error) setMySubscriptions(subscriptionResult.value.data || []);
        if (ownPostsResult.status === 'fulfilled' && !ownPostsResult.value.error) setSelectablePosts(ownPostsResult.value.data || []);
        if (requestResult.status === 'rejected') console.warn('Histórico de pedidos indisponível:', requestResult.reason);
        if (subscriptionResult.status === 'rejected') console.warn('Subscrições indisponíveis:', subscriptionResult.reason);
        if (ownPostsResult.status === 'rejected') console.warn('Publicações do utilizador indisponíveis:', ownPostsResult.reason);
      }

      if (isAdmin) {
        try {
          const adminResult = await retryTransient(
            () => supabase.from('marketplace_plan_requests').select('*').order('submitted_at',{ascending:false}).limit(100)
          );
          if (!adminResult.error) setRequests((adminResult.data || []) as RequestRow[]);
          else console.warn('Pedidos administrativos indisponíveis:', adminResult.error.message);
        } catch (adminError) {
          console.warn('Pedidos administrativos indisponíveis:', adminError);
        }
      }
    } catch (error: any) {
      console.error('Erro ao carregar catálogo de planos:', error);
      setMessage(readableLoadError(error));
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => { load(); }, [currentUser?.id, isAdmin]);

  const submitRequest = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!currentUser || !selectedPlan) return;
    if (selectedPlan.benefit_type !== 'store_pro' && contentType === 'product' && !productId) {
      setMessage('Selecciona o produto que será promovido.'); return;
    }
    if (selectedPlan.benefit_type !== 'store_pro' && contentType === 'post' && !postId) {
      setMessage('Selecciona a publicação que será promovida.'); return;
    }
    if (!payerName.trim() || !reference.trim() || !proof) {
      setMessage('Preenche o nome do titular, a referência e anexa o comprovativo.'); return;
    }
    if (proof.size > 10 * 1024 * 1024) {
      setMessage('O comprovativo não pode ultrapassar 10 MB.'); return;
    }
    setBusy(true); setMessage('');
    try {
      const extension = (proof.name.split('.').pop() || 'jpg').toLowerCase();
      const proofPath = currentUser.id + '/' + Date.now() + '-' + Math.random().toString(36).slice(2) + '.' + extension;
      const { error: uploadError } = await supabase.storage.from('marketplace-payment-proofs').upload(proofPath, proof, { cacheControl: '3600', upsert: false, contentType: proof.type });
      if (uploadError) throw uploadError;
      const { error } = await supabase.from('marketplace_plan_requests').insert({
        user_id: currentUser.id, plan_code: selectedPlan.code, plan_name: selectedPlan.name,
        amount: selectedPlan.amount, currency: selectedPlan.currency,
        duration_days: selectedPlan.duration_days,
        target_product_id: selectedPlan.benefit_type === 'store_pro' || contentType === 'post' ? null : productId,
        target_post_id: selectedPlan.benefit_type === 'store_pro' || contentType === 'product' ? null : postId,
        payment_method: paymentMethod, payer_name: payerName.trim(),
        transaction_reference: reference.trim(), proof_path: proofPath,
        customer_note: note.trim(), status: 'pending'
      });
      if (error) throw error;
      setMessage('Pedido enviado. O benefício só será activado depois da confirmação do administrador.');
      setPayerName(''); setReference(''); setNote(''); setProof(null); setProductId(''); setPostId('');
      await load();
    } catch (error: any) {
      setMessage(error?.message || 'Não foi possível enviar o pedido. Tenta novamente.');
    } finally { setBusy(false); }
  };

  const saveSettings = async () => {
    if (!isAdmin || !currentUser) return;
    setBusy(true); setMessage('');
    try {
      const { error } = await supabase.from('marketplace_payment_settings').upsert({
        id: true, payment_details: settings.payment_details,
        payment_instructions: settings.payment_instructions,
        updated_by: currentUser.id, updated_at: new Date().toISOString()
      }, { onConflict: 'id' });
      if (error) throw error;
      setMessage('Dados de pagamento actualizados.');
    } catch (error: any) { setMessage(error?.message || 'Erro ao guardar os dados.'); }
    finally { setBusy(false); }
  };

  const savePlan = async (plan: Plan) => {
    if (!isAdmin) return;
    setBusy(true); setMessage('');
    try {
      const amount = Number(priceDrafts[plan.code] ?? plan.amount);
      if (!Number.isFinite(amount) || amount < 0) throw new Error('Indica um preço válido.');
      const { error } = await supabase.from('marketplace_plan_catalog').update({ amount, updated_at: new Date().toISOString() }).eq('code',plan.code);
      if (error) throw error;
      setMessage(`Preço de "${plan.name}" actualizado.`);
      await load();
    } catch (error: any) { setMessage(error?.message || 'Não foi possível actualizar o plano.'); }
    finally { setBusy(false); }
  };

  const openProof = async (request: RequestRow) => {
    if (!isAdmin || !request.proof_path) return;
    const { data, error } = await supabase.storage.from('marketplace-payment-proofs').createSignedUrl(request.proof_path, 90);
    if (error) { setMessage(error.message); return; }
    window.open(data.signedUrl, '_blank', 'noopener,noreferrer');
  };

  const review = async (request: RequestRow, approve: boolean) => {
    if (!isAdmin) return;
    const action = approve ? 'aprovar e activar este benefício' : 'rejeitar este pedido';
    if (!window.confirm(`Confirmas que pretendes ${action}?`)) return;
    setBusy(true); setMessage('');
    try {
      const { error } = await supabase.rpc('admin_review_marketplace_request', {
        p_request_id: request.id, p_approve: approve,
        p_admin_note: adminNote[request.id] || null
      });
      if (error) throw error;
      setMessage(approve ? 'Pagamento aprovado e benefício activado.' : 'Pedido rejeitado.');
      await load();
      window.dispatchEvent(new CustomEvent('cunene_marketplace_promotions_updated'));
    } catch (error: any) { setMessage(error?.message || 'Não foi possível rever o pedido.'); }
    finally { setBusy(false); }
  };

  return (
    <section className="rounded-3xl border border-blue-100 bg-white shadow-sm overflow-hidden">
      <div className="bg-white text-slate-900 p-5 sm:p-6 border-b border-blue-100">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-[.16em] text-[#0866FF]">Planos CuneneVagas</p>
            <h2 className="text-xl sm:text-2xl font-black mt-1">Escolhe como queres dar visibilidade ao teu negócio.</h2>
            <p className="text-sm text-slate-600 mt-1">Escolhe um benefício e acompanha o pedido até à activação manual.</p>
          </div>
          <div className="flex gap-2">
            <button type="button" onClick={() => setTab('plans')} className={`px-4 py-2 rounded-xl text-sm font-bold ${tab === 'plans' ? 'bg-[#0866FF] text-white' : 'bg-blue-50 text-[#0866FF]'}`}>Planos</button>
            {isAdmin && <button type="button" onClick={() => setTab('admin')} className={`px-4 py-2 rounded-xl text-sm font-bold ${tab === 'admin' ? 'bg-[#0866FF] text-white' : 'bg-blue-50 text-[#0866FF]'}`}>Administração</button>}
          </div>
        </div>
      </div>

      <div className="p-4 sm:p-6 space-y-5">
        {tab === 'plans' && <section aria-label="Dados bancários para pagamento" className="mb-5 rounded-2xl border-2 border-[#0866FF] bg-white p-4 shadow-sm">
          <div className="mb-3 flex items-center gap-2"><CreditCard className="h-5 w-5 text-[#0866FF]"/><h3 className="text-base font-black text-slate-900">Dados bancários e formas de pagamento</h3></div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-blue-100 bg-blue-50 p-3"><p className="text-xs font-bold uppercase tracking-wide text-blue-700">Banco BAI</p><p className="mt-1 text-sm font-bold text-slate-900">Titular: António M.J.Ndala</p><p className="mt-1 break-all text-base font-black tracking-wide text-[#064FC4]">0040 0000 9802 0995 1012 6</p></div>
            <div className="rounded-xl border border-blue-100 bg-blue-50 p-3"><p className="text-xs font-bold uppercase tracking-wide text-blue-700">Xpress / Unitel Money</p><p className="mt-1 text-base font-black text-[#064FC4]">+244 976 848 444</p><p className="mt-1 text-xs text-slate-600">Titular: António M.J.Ndala</p></div>
          </div>
          <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-slate-700">{settings.payment_details || DEFAULT_PAYMENT_SETTINGS.payment_details}</p>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">{settings.payment_instructions || DEFAULT_PAYMENT_SETTINGS.payment_instructions}</p>
          <p className="mt-2 text-xs font-semibold text-slate-500">Depois do pagamento, escolhe o plano, informa a referência da operação e anexa o comprovativo. A activação é manual após confirmação.</p>
        </section>}
        {message && <div role="status" className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-blue-50 border border-blue-100 text-blue-800 px-4 py-3 text-sm"><span>{message}</span><button type="button" onClick={() => void load()} className="shrink-0 rounded-lg bg-white px-3 py-2 text-xs font-extrabold text-[#0866FF] ring-1 ring-blue-200 hover:bg-blue-100">Tentar novamente</button></div>}
        {loading ? <div className="py-8 text-center text-slate-500"><RefreshCw className="w-5 h-5 animate-spin inline mr-2"/>A carregar planos...</div> : tab === 'plans' ? (
          <>
            {currentUser && mySubscriptions.length > 0 && <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4">
              <div className="flex items-center gap-2 font-bold text-emerald-800"><BadgeCheck className="w-5 h-5"/>Benefícios activos</div>
              {mySubscriptions.map(s => <p key={s.id} className="text-sm text-emerald-800 mt-1">{s.plan_name} · válido até {new Date(s.expires_at).toLocaleDateString('pt-AO')}</p>)}
            </div>}
            <div className="flex gap-3 overflow-x-auto pb-3 snap-x snap-mandatory scroll-smooth [scrollbar-width:thin] [&>*]:w-[78%] [&>*]:min-w-[78%] sm:[&>*]:w-[46%] sm:[&>*]:min-w-[46%] md:[&>*]:w-[32%] md:[&>*]:min-w-[32%] xl:[&>*]:w-[24%] xl:[&>*]:min-w-[24%]">
              {plans.filter(p => p.is_active).map(plan => {
                const visual = planVisuals[plan.code] || planVisuals.product_feature_24h;
                return (
                  <button key={plan.code} type="button" onClick={() => setPlanCode(plan.code)} aria-pressed={planCode === plan.code} className={`cv-plan-card group snap-start shrink-0 overflow-hidden text-left rounded-2xl border bg-white transition duration-200 hover:-translate-y-0.5 hover:shadow-lg ${planCode === plan.code ? 'border-[#0866FF] ring-2 ring-blue-100 shadow-md' : 'border-slate-200 hover:border-blue-300'}`}>
                    <div className="relative h-28 sm:h-32 overflow-hidden bg-blue-50">
                      <img src={visual.image} alt={plan.name} loading="lazy" className="h-full w-full object-cover transition duration-300 group-hover:scale-105" />
                      <span className="absolute left-3 top-3 rounded-full bg-white/95 px-2.5 py-1 text-[10px] font-black uppercase tracking-wide text-[#0866FF] shadow-sm">{visual.eyebrow}</span>
                    </div>
                    <div className="p-3">
                      <div className="flex items-start justify-between gap-2"><span className="font-extrabold leading-snug text-slate-900">{plan.name}</span>{plan.benefit_type === 'store_pro' ? <Building2 className="w-5 h-5 shrink-0 text-[#0866FF]"/> : plan.benefit_type === 'sponsored_campaign' ? <Megaphone className="w-5 h-5 shrink-0 text-[#0866FF]"/> : <Package className="w-5 h-5 shrink-0 text-[#0866FF]"/>}</div>
                      <div className="cv-plan-price mt-3 rounded-xl border border-blue-200 bg-blue-50 px-3 py-2.5">
                        <span className="block text-[10px] font-extrabold uppercase tracking-wider text-blue-700">Preço do plano</span>
                        <p className="cv-plan-amount mt-0.5 text-2xl font-black leading-tight text-[#064FC4]">{money(plan.amount,plan.currency)}</p>
                      </div>
                      <p className="cv-plan-description mt-2 min-h-8 text-[11px] leading-snug text-slate-600">{plan.description}</p>
                      <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3"><span className="text-xs font-semibold text-slate-600">{plan.duration_days} dia(s)</span><span className="text-xs font-extrabold text-[#0866FF]">{planCode === plan.code ? 'Selecionado' : 'Ver plano'}</span></div>
                    </div>
                  </button>
                );
              })}
            </div>
            {currentUser ? selectedPlan && <form onSubmit={submitRequest} className="rounded-2xl border border-blue-100 bg-blue-50/60 p-4 sm:p-5 space-y-4">
              <div><h3 className="font-black text-slate-900">Solicitar: {selectedPlan.name}</h3><p className="text-sm text-slate-600">Valor: <strong>{money(selectedPlan.amount,selectedPlan.currency)}</strong>. O envio não activa o plano automaticamente.</p></div>
              {selectedPlan.benefit_type !== 'store_pro' && <>
                <label className="block text-sm font-semibold text-slate-700">O que pretendes promover?
                  <select value={contentType} onChange={e => { setContentType(e.target.value as 'product' | 'post'); setProductId(''); setPostId(''); }} className="mt-1 w-full rounded-xl border border-slate-200 bg-white p-3">
                    <option value="product">Produto do Marketplace</option>
                    <option value="post">Publicação da Comunidade</option>
                  </select>
                </label>
                {contentType === 'product' ? <label className="block text-sm font-semibold text-slate-700">Produto a promover
                  <select required value={productId} onChange={e => setProductId(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 bg-white p-3">
                    <option value="">Selecciona um produto teu</option>
                    {selectableProducts.map(p => <option key={p.id} value={p.id}>{p.title}</option>)}
                  </select>
                  {selectableProducts.length === 0 && <span className="mt-1 block text-xs font-normal text-slate-500">Ainda não tens produtos disponíveis no Marketplace.</span>}
                </label> : <label className="block text-sm font-semibold text-slate-700">Publicação a promover
                  <select required value={postId} onChange={e => setPostId(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 bg-white p-3">
                    <option value="">Selecciona uma publicação tua</option>
                    {selectablePosts.map(p => <option key={p.id} value={p.id}>{String(p.content || 'Publicação').replace(/\\s+/g,' ').slice(0,90)}</option>)}
                  </select>
                  {selectablePosts.length === 0 && <span className="mt-1 block text-xs font-normal text-slate-500">Ainda não tens publicações disponíveis na Comunidade.</span>}
                </label>}
              </>}
              <div className="grid sm:grid-cols-2 gap-3">
                <label className="block text-sm font-semibold text-slate-700">Método de pagamento
                  <select value={paymentMethod} onChange={e => setPaymentMethod(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 bg-white p-3">
                    <option>Transferência bancária</option><option>Depósito bancário</option><option>Xpress</option><option>Unitel Money</option><option>Multicaixa Express</option><option>Outro</option>
                  </select>
                </label>
                <label className="block text-sm font-semibold text-slate-700">Nome do titular
                  <input required value={payerName} onChange={e => setPayerName(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 bg-white p-3" placeholder="Nome que consta no pagamento"/>
                </label>
                <label className="block text-sm font-semibold text-slate-700 sm:col-span-2">Referência / identificação da operação
                  <input required value={reference} onChange={e => setReference(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 bg-white p-3" placeholder="Referência ou últimos dígitos da operação"/>
                </label>
                <label className="block text-sm font-semibold text-slate-700 sm:col-span-2">Comprovativo (JPG, PNG ou WEBP · máx. 10 MB)
                  <input required type="file" accept="image/jpeg,image/png,image/webp" onChange={e => setProof(e.target.files?.[0] || null)} className="mt-1 block w-full rounded-xl border border-slate-200 bg-white p-3 text-sm"/>
                </label>
                <label className="block text-sm font-semibold text-slate-700 sm:col-span-2">Observações (opcional)
                  <textarea value={note} onChange={e => setNote(e.target.value)} rows={2} className="mt-1 w-full rounded-xl border border-slate-200 bg-white p-3" placeholder="Informação adicional para o administrador"/>
                </label>
              </div>
              <button disabled={busy || !settings.payment_details} className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-[#0866FF] px-6 py-3 text-white font-bold disabled:opacity-50">{busy ? 'A enviar...' : <><Upload className="w-4 h-4"/>Enviar comprovativo e solicitar activação</>}</button>
            </form> : <div className="rounded-2xl bg-slate-50 p-4 text-sm text-slate-600">Inicia sessão para solicitar um plano. A publicação normal de produtos continua gratuita.</div>}
            {myRequests.length > 0 && <div className="space-y-2"><h3 className="font-bold text-slate-900">Os teus pedidos</h3>{myRequests.map(r => <div key={r.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 p-3"><div><p className="font-semibold text-slate-800">{r.plan_name}</p><p className="text-xs text-slate-500">{money(r.amount,r.currency)} · {new Date(r.submitted_at).toLocaleString('pt-AO')}</p></div><span className={`rounded-full px-3 py-1 text-xs font-bold ${r.status === 'approved' ? 'bg-emerald-100 text-emerald-700' : r.status === 'rejected' ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-700'}`}>{r.status === 'approved' ? 'Aprovado' : r.status === 'rejected' ? 'Rejeitado' : 'Pendente'}</span></div>)}</div>}
          </>
        ) : (
          <div className="space-y-6">
            <div className="rounded-2xl border border-blue-100 p-4 space-y-3">
              <h3 className="font-bold text-slate-900">Dados de recebimento</h3>
              <label className="block text-sm font-semibold text-slate-700">Dados bancários / Multicaixa Express / outros
                <textarea rows={3} value={settings.payment_details} onChange={e => setSettings(v => ({...v,payment_details:e.target.value}))} className="mt-1 w-full rounded-xl border border-slate-200 p-3" placeholder="Insere aqui os dados oficiais para pagamento"/>
              </label>
              <label className="block text-sm font-semibold text-slate-700">Instruções ao comprador
                <textarea rows={3} value={settings.payment_instructions} onChange={e => setSettings(v => ({...v,payment_instructions:e.target.value}))} className="mt-1 w-full rounded-xl border border-slate-200 p-3"/>
              </label>
              <button onClick={saveSettings} disabled={busy} className="rounded-xl bg-[#0866FF] text-white px-5 py-3 font-bold">Guardar dados de pagamento</button>
            </div>
            <div className="rounded-2xl border border-blue-100 p-4 space-y-3">
              <h3 className="font-bold text-slate-900">Preços dos planos (Kz)</h3>
              {plans.map(plan => <div key={plan.code} className="grid grid-cols-[1fr_120px_auto] items-center gap-2"><div><p className="text-sm font-semibold text-slate-800">{plan.name}</p><p className="text-xs text-slate-500">{plan.duration_days} dia(s)</p></div><input type="number" min="0" value={priceDrafts[plan.code] ?? String(plan.amount)} onChange={e => setPriceDrafts(v => ({...v,[plan.code]:e.target.value}))} className="w-full rounded-lg border border-slate-200 p-2"/><button onClick={() => savePlan(plan)} disabled={busy} className="rounded-lg bg-blue-50 text-[#0866FF] px-3 py-2 text-xs font-bold">Guardar</button></div>)}
            </div>
            <div className="space-y-3">
              <div className="flex items-center justify-between"><h3 className="font-bold text-slate-900">Pedidos de pagamento</h3><button onClick={load} className="text-sm font-bold text-[#0866FF] inline-flex items-center gap-1"><RefreshCw className="w-4 h-4"/>Actualizar</button></div>
              {requests.length === 0 ? <p className="text-sm text-slate-500 rounded-xl bg-slate-50 p-4">Ainda não existem pedidos.</p> : requests.map(r => <div key={r.id} className="rounded-2xl border border-slate-200 p-4 space-y-3">
                <div className="flex flex-wrap justify-between gap-2"><div><p className="font-bold text-slate-900">{r.plan_name}</p><p className="text-xs text-slate-500">Utilizador: {r.user_id}</p><p className="text-xs text-slate-500">{r.payer_name} · {r.payment_method} · {r.transaction_reference}</p><p className="text-sm font-black text-[#0866FF] mt-1">{money(r.amount,r.currency)}</p></div><span className="text-xs font-bold text-amber-700">{r.status === 'pending' ? 'Pendente' : r.status}</span></div>
                {r.proof_path && <button type="button" onClick={() => openProof(r)} className="inline-flex text-sm font-bold text-[#0866FF] underline">Ver comprovativo privado</button>}
                {r.status === 'pending' && <><textarea rows={2} value={adminNote[r.id] || ''} onChange={e => setAdminNote(v => ({...v,[r.id]:e.target.value}))} className="w-full rounded-xl border border-slate-200 p-3 text-sm" placeholder="Nota administrativa (opcional)"/><div className="flex flex-wrap gap-2"><button onClick={() => review(r,true)} disabled={busy} className="rounded-xl bg-[#0866FF] text-white px-4 py-2.5 text-sm font-bold inline-flex items-center gap-2"><CheckCircle2 className="w-4 h-4"/>Confirmar pagamento e activar</button><button onClick={() => review(r,false)} disabled={busy} className="rounded-xl bg-red-50 text-red-700 px-4 py-2.5 text-sm font-bold inline-flex items-center gap-2"><XCircle className="w-4 h-4"/>Rejeitar</button></div></>}
              </div>)}
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
