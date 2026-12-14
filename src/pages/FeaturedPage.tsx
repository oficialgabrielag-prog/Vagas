import React, { useCallback, useEffect, useState } from 'react';
import { BadgeCheck, Megaphone, RefreshCw, Sparkles, Store } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { MarketplaceProduct, CommunityPost, UserProfile } from '../lib/types';

type ProductPromotion = { id: string; product_id: string; promotion_type: string; expires_at: string };
type PostPromotion = { id: string; post_id: string; promotion_type: string; expires_at: string };

interface Props {
  products: MarketplaceProduct[];
  onSelectProduct?: (product: MarketplaceProduct) => void;
  onSelectPost?: (post: CommunityPost) => void;
}

const dateLabel = (value: string) => new Date(value).toLocaleDateString('pt-AO', { day: '2-digit', month: 'short' });

export const FeaturedPage: React.FC<Props> = ({ products, onSelectProduct, onSelectPost }) => {
  const [productPromotions, setProductPromotions] = useState<ProductPromotion[]>([]);
  const [postPromotions, setPostPromotions] = useState<PostPromotion[]>([]);
  const [promotedProducts, setPromotedProducts] = useState<MarketplaceProduct[]>([]);
  const [promotedPosts, setPromotedPosts] = useState<CommunityPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const now = new Date().toISOString();
      const [productResult, postResult] = await Promise.all([
        supabase.from('marketplace_product_promotions')
          .select('id,product_id,promotion_type,expires_at')
          .eq('status', 'active').gt('expires_at', now)
          .order('created_at', { ascending: false }),
        supabase.from('community_post_promotions')
          .select('id,post_id,promotion_type,expires_at')
          .eq('status', 'active').gt('expires_at', now)
          .order('created_at', { ascending: false })
      ]);
      if (productResult.error) throw productResult.error;
      if (postResult.error) throw postResult.error;

      const productRows = (productResult.data || []) as ProductPromotion[];
      const postRows = (postResult.data || []) as PostPromotion[];
      setProductPromotions(productRows);
      setPostPromotions(postRows);

      const productIds = [...new Set(productRows.map(row => row.product_id))];
      const postIds = [...new Set(postRows.map(row => row.post_id))];
      const productMap = new Map<string, MarketplaceProduct>(products.map(item => [item.id, item] as const));
      if (productIds.length) {
        const missingIds = productIds.filter(id => !productMap.has(id));
        if (missingIds.length) {
          const { data, error: productsError } = await supabase.from('marketplace').select('*').in('id', missingIds);
          if (productsError) throw productsError;
          (data || []).forEach((row: any) => productMap.set(row.id, {
            id: row.id, seller_id: row.company_id || '', company_id: row.company_id,
            title: row.titulo || row.title || 'Produto promovido',
            description: row.descricao || row.description || '',
            price: Number(row.preco || row.price || 0), currency: 'AOA',
            category: row.categoria || row.category || 'Outros',
            municipality: row.municipio || row.municipality || 'Cunene',
            contact_phone: row.telefone || row.contact_phone || '',
            image_url: row.imagem_url || row.image_url || undefined,
            status: row.status || 'available', created_at: row.created_at
          } as MarketplaceProduct));
        }
      }
      if (postIds.length) {
        const { data, error: postsError } = await supabase.from('community_posts')
          .select('id,author_id,author_type,author_name,author_avatar,company_id,content,image_url,category,likes_count,comments_count,comments,created_at,poll,video_url,link_url')
          .in('id', postIds);
        if (postsError) throw postsError;
        const postMap = new Map<string, CommunityPost>((data || []).map((row: any) => [row.id, row as CommunityPost] as const));
        setPromotedPosts(postIds.map(id => postMap.get(id)).filter(Boolean) as CommunityPost[]);
      } else setPromotedPosts([]);
      setPromotedProducts(productIds.map(id => productMap.get(id)).filter(Boolean) as MarketplaceProduct[]);
    } catch (err: any) {
      setError(err?.message || 'Não foi possível carregar os conteúdos em destaque.');
    } finally {
      setLoading(false);
    }
  }, [products]);

  useEffect(() => { void load(); }, [load]);

  const productPromotion = (id: string) => productPromotions.find(item => item.product_id === id);
  const postPromotion = (id: string) => postPromotions.find(item => item.post_id === id);

  return (
    <div className="min-h-screen bg-white text-slate-900 pb-24">
      <section className="bg-gradient-to-r from-[#0866FF] to-[#0B57D0] text-white">
        <div className="max-w-6xl mx-auto px-4 py-9 sm:py-12">
          <div className="flex items-center gap-2 text-blue-100 text-xs font-extrabold uppercase tracking-[.18em]">
            <Sparkles className="w-4 h-4" /> CuneneVagas
          </div>
          <div className="mt-3 flex flex-wrap items-end justify-between gap-4">
            <div>
              <h1 className="text-3xl sm:text-4xl font-black">Destaques</h1>
              <p className="mt-2 max-w-2xl text-sm sm:text-base text-blue-50">Produtos e publicações de clientes com promoção paga e validada pela equipa CuneneVagas.</p>
            </div>
            <button type="button" onClick={() => void load()} className="inline-flex items-center gap-2 rounded-xl bg-white/15 px-4 py-3 text-sm font-bold ring-1 ring-white/30 hover:bg-white/25">
              <RefreshCw className="w-4 h-4" /> Actualizar
            </button>
          </div>
          <div className="mt-6 flex flex-wrap gap-3 text-xs font-semibold text-blue-50">
            <span className="rounded-full bg-white/15 px-3 py-1.5">Pagamento confirmado</span>
            <span className="rounded-full bg-white/15 px-3 py-1.5">Promoção activa</span>
            <span className="rounded-full bg-white/15 px-3 py-1.5">Conteúdo dos clientes</span>
          </div>
        </div>
      </section>

      <div className="max-w-6xl mx-auto px-4 py-7 space-y-8">
        {loading ? (
          <div className="py-16 text-center text-slate-500"><RefreshCw className="w-6 h-6 animate-spin mx-auto mb-3 text-[#0866FF]" />A carregar destaques activos...</div>
        ) : error ? (
          <div className="rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-700">{error}<button onClick={() => void load()} className="ml-2 font-bold underline">Tentar novamente</button></div>
        ) : promotedProducts.length === 0 && promotedPosts.length === 0 ? (
          <div className="rounded-3xl border border-blue-100 bg-blue-50/60 px-5 py-14 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-white text-[#0866FF] shadow-sm"><Megaphone className="w-7 h-7" /></div>
            <h2 className="mt-4 text-xl font-black text-slate-900">Ainda não existem destaques activos</h2>
            <p className="mx-auto mt-2 max-w-lg text-sm text-slate-600">Quando um cliente escolher um plano, enviar o comprovativo e o administrador confirmar o pagamento, o conteúdo aparecerá automaticamente nesta página.</p>
          </div>
        ) : (
          <>
            {promotedPosts.length > 0 && <section className="space-y-4">
              <div className="flex items-center gap-2"><Megaphone className="w-5 h-5 text-[#0866FF]" /><h2 className="text-xl font-black">Publicações promovidas</h2></div>
              <div className="grid gap-4 md:grid-cols-2">
                {promotedPosts.map(post => {
                  const promotion = postPromotion(post.id);
                  return <article key={post.id} className="overflow-hidden rounded-2xl border border-blue-100 bg-white shadow-sm">
                    {post.image_url && <img src={post.image_url} alt="" loading="lazy" className="max-h-80 w-full object-cover" />}
                    <div className="p-4">
                      <div className="flex items-center justify-between gap-2"><span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-1 text-[11px] font-extrabold text-[#0866FF]"><BadgeCheck className="w-3.5 h-3.5" />{promotion?.promotion_type === 'sponsored' ? 'Patrocinado' : 'Em destaque'}</span><span className="text-[11px] text-slate-500">Até {promotion ? dateLabel(promotion.expires_at) : '—'}</span></div>
                      <p className="mt-3 whitespace-pre-wrap text-sm text-slate-800 line-clamp-5">{post.content}</p>
                      <div className="mt-3 flex items-center justify-between gap-3"><span className="text-xs font-semibold text-slate-500">{post.author_name || 'Cliente CuneneVagas'}</span><button onClick={() => onSelectPost?.(post)} className="rounded-lg bg-[#0866FF] px-3 py-2 text-xs font-bold text-white">Ver publicação</button></div>
                    </div>
                  </article>;
                })}
              </div>
            </section>}
            {promotedProducts.length > 0 && <section className="space-y-4">
              <div className="flex items-center gap-2"><Store className="w-5 h-5 text-[#0866FF]" /><h2 className="text-xl font-black">Produtos promovidos</h2></div>
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
                {promotedProducts.map(product => {
                  const promotion = productPromotion(product.id);
                  return <button key={product.id} onClick={() => onSelectProduct?.(product)} className="overflow-hidden rounded-2xl border border-blue-100 bg-white text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
                    <div className="relative aspect-[4/3] bg-blue-50">{product.image_url ? <img src={product.image_url} alt={product.title} loading="lazy" className="h-full w-full object-cover" /> : <div className="flex h-full items-center justify-center text-[#0866FF]"><Store className="w-8 h-8" /></div>}<span className="absolute left-2 top-2 rounded-full bg-[#0866FF] px-2.5 py-1 text-[10px] font-extrabold text-white">{promotion?.promotion_type === 'sponsored' ? 'Patrocinado' : 'Destaque'}</span></div>
                    <div className="p-3"><h3 className="line-clamp-2 text-sm font-bold text-slate-900">{product.title}</h3><p className="mt-1 text-sm font-black text-[#0866FF]">{Number(product.price || 0).toLocaleString('pt-AO')} Kz</p><p className="mt-1 text-[11px] text-slate-500">Promoção até {promotion ? dateLabel(promotion.expires_at) : '—'}</p></div>
                  </button>;
                })}
              </div>
            </section>}
          </>
        )}
      </div>
    </div>
  );
};
