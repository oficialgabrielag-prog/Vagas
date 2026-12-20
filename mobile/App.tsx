import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, BackHandler, Image, KeyboardAvoidingView, Linking, Platform, Pressable, RefreshControl, SafeAreaView, ScrollView, StatusBar, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';
import { uploadImage, uploadCv } from './src/lib/cloudinary';
import { supabase } from './src/lib/supabase';
import * as api from './src/lib/api';
import type { AppProfile, ExamItem, JobItem, ProductItem } from './src/types';

type Screen = 'home' | 'jobs' | 'community' | 'exams' | 'profile' | 'applications' | 'saved-jobs' | 'marketplace' | 'product-detail' | 'payments' | 'payment-request' | 'company' | 'notifications' | 'settings' | 'post-comments' | 'company-detail' | 'job-detail' | 'exam-detail' | 'create-job' | 'create-product' | 'create-exam';
const BLUE = '#1877F2', INK = '#172B4D', MUTED = '#64748B', BG = '#F4F7FB';

function Field({label,value,onChangeText,placeholder,multiline,keyboardType,secureTextEntry}:any) {
  return <View style={st.fieldWrap}><Text style={st.fieldLabel}>{label}</Text><TextInput value={value} onChangeText={onChangeText} placeholder={placeholder || label} placeholderTextColor="#94A3B8" multiline={multiline} keyboardType={keyboardType || 'default'} secureTextEntry={secureTextEntry} textAlignVertical={multiline ? 'top' : 'center'} style={[st.input,multiline && st.multiline]} /></View>;
}
function Button({title,onPress,secondary,disabled,icon}:any) {
  return <Pressable onPress={onPress} disabled={disabled} style={[st.button,secondary && st.buttonSecondary,disabled && {opacity:.5}]}>{icon ? <Ionicons name={icon} size={18} color={secondary ? BLUE : '#fff'} /> : null}<Text style={[st.buttonText,secondary && st.buttonTextSecondary]}>{title}</Text></Pressable>;
}
function Empty({title,detail,icon='file-tray-outline'}:any) {
  return <View style={st.empty}><Ionicons name={icon} size={30} color="#94A3B8" /><Text style={st.emptyTitle}>{title}</Text><Text style={st.emptyText}>{detail}</Text></View>;
}
function JobCard({job,onPress,saved,onSave}:any) {
  return <Pressable onPress={onPress} style={st.card}><View style={st.row}><View style={st.mark}><Ionicons name="briefcase-outline" size={20} color={BLUE}/></View><View style={{flex:1}}><Text style={st.cardTitle}>{job.titulo}</Text><Text style={st.muted}>{job.company_name || 'Empresa anunciante'}</Text></View><Pressable onPress={onSave} hitSlop={8}><Ionicons name={saved ? 'bookmark' : 'bookmark-outline'} size={21} color={saved ? BLUE : MUTED}/></Pressable></View><Text style={st.meta}>{job.municipio || 'Angola'} · {job.tipo_contrato || 'Não especificado'}</Text>{job.salario ? <Text style={st.salary}>{String(job.salario)} Kz</Text> : null}<Text style={st.description} numberOfLines={2}>{job.descricao}</Text><Text style={st.link}>Ver oportunidade →</Text></Pressable>;
}
function ProductCard({item,onPress}:any) {
  return <Pressable onPress={onPress} style={st.card}>{item.imagem_url ? <Image source={{uri:item.imagem_url}} style={{width:'100%',height:180,borderRadius:12,marginBottom:10}} resizeMode="cover"/> : <View style={st.mark}><Ionicons name="pricetag-outline" size={20} color={BLUE}/></View>}<Text style={st.cardTitle}>{item.titulo}</Text><Text style={st.muted}>{item.categoria || 'Marketplace'}</Text><Text style={st.salary}>{Number(item.preco || 0).toLocaleString('pt-AO')} Kz</Text><Text style={st.description}>{item.descricao}</Text></Pressable>;
}
function Header({title,subtitle,onBack,onNotifications}:any) {
  return <View style={st.header}>{onBack ? <Pressable onPress={onBack} style={st.back}><Ionicons name="arrow-back" size={22} color={INK}/></Pressable> : <View style={st.logo}><Text style={st.logoText}>C</Text></View>}<View style={{flex:1}}><Text style={st.headerTitle}>{title}</Text>{subtitle ? <Text style={st.headerSub}>{subtitle}</Text> : null}</View>{onNotifications ? <Pressable onPress={onNotifications} style={st.headerAction}><Ionicons name="notifications-outline" size={21} color={BLUE}/></Pressable> : null}</View>;
}

export default function App() {
  const [user,setUser] = useState<any>(null), [profile,setProfile] = useState<AppProfile|null>(null);
  const [authLoading,setAuthLoading] = useState(true), [authBusy,setAuthBusy] = useState(false);
  const [authMode,setAuthMode] = useState<'login'|'register'|'forgot'>('login');
  const [email,setEmail] = useState(''), [password,setPassword] = useState(''), [name,setName] = useState('');
  const [role,setRole] = useState<'candidato'|'empresa'>('candidato');
  const [screen,setScreen] = useState<Screen>('home'), [loading,setLoading] = useState(false), [refreshing,setRefreshing] = useState(false);
  const [jobs,setJobs] = useState<JobItem[]>([]), [products,setProducts] = useState<ProductItem[]>([]);
  const [exams,setExams] = useState<ExamItem[]>([]), [posts,setPosts] = useState<any[]>([]);
  const [applications,setApplications] = useState<any[]>([]), [notifications,setNotifications] = useState<any[]>([]), [examAttempts,setExamAttempts] = useState<any[]>([]);
  const [saved,setSaved] = useState<string[]>([]), [savedJobItems,setSavedJobItems] = useState<JobItem[]>([]), [search,setSearch] = useState('');
  const [marketplaceSearch,setMarketplaceSearch] = useState(''), [marketplaceCategory,setMarketplaceCategory] = useState('Todas');
  const [municipalityFilter,setMunicipalityFilter] = useState(''), [categoryFilter,setCategoryFilter] = useState('');
  const [job,setJob] = useState<JobItem|null>(null), [exam,setExam] = useState<ExamItem|null>(null);
  const [answers,setAnswers] = useState<Record<string,string>>({}), [form,setForm] = useState<Record<string,string>>({});
  const [examStartedAt,setExamStartedAt] = useState<number>(Date.now());
  const [likedPostIds,setLikedPostIds] = useState<string[]>([]);
  const [selectedPost,setSelectedPost] = useState<any>(null), [comments,setComments] = useState<any[]>([]);
  const [selectedProduct,setSelectedProduct] = useState<ProductItem|null>(null);
  const [selectedCompany,setSelectedCompany] = useState<any>(null), [companyRatings,setCompanyRatings] = useState<any[]>([]);
  const [ratingStars,setRatingStars] = useState(5), [ratingComment,setRatingComment] = useState('');
  const [plans,setPlans] = useState<any[]>([]), [paymentSettings,setPaymentSettings] = useState<any>({payment_details:'',payment_instructions:''});
  const [planRequests,setPlanRequests] = useState<any[]>([]), [selectedPlan,setSelectedPlan] = useState<any>(null);
  const [userSettings,setUserSettings] = useState<any>(null), [companyExams,setCompanyExams] = useState<any[]>([]), [companyJobs,setCompanyJobs] = useState<JobItem[]>([]);

  const put = (key:string,value:string) => setForm(old => ({...old,[key]:value}));
  const fail = (e:any,msg='Não foi possível concluir a operação.') => Alert.alert('Atenção',e?.message || msg);

  const loadProfile = useCallback(async (id:string) => {
    let p = await api.getProfile(id);
    if (!p) {
      const {data} = await supabase.auth.getUser();
      const fullName = data.user?.user_metadata?.full_name || data.user?.email?.split('@')[0] || 'Utilizador';
      const metadataRole = data.user?.user_metadata?.role === 'empresa' ? 'empresa' : 'candidato';
      const {error} = await supabase.from('profiles').upsert({id,full_name:fullName,role:metadataRole,municipio:'Ondjiva'},{onConflict:'id'});
      if (error) throw error;
      p = await api.getProfile(id);
    }
    setProfile(p);
  }, []);

  useEffect(() => {
    let active = true;
    supabase.auth.getSession().then(async ({data}) => {
      if (active && data.session?.user) { setUser(data.session.user); try { await loadProfile(data.session.user.id); } catch(e) { fail(e); } }
      if (active) setAuthLoading(false);
    });
    const {data:listener} = supabase.auth.onAuthStateChange((_event,session) => {
      setUser(session?.user || null);
      if (!session?.user) { setProfile(null); setScreen('home'); }
      else setTimeout(() => { void loadProfile(session.user.id).catch(fail); },0);
    });
    return () => { active=false; listener.subscription.unsubscribe(); };
  },[loadProfile]);

  const refresh = useCallback(async () => {
    if (!user) return;
    setRefreshing(true);
    try {
      const [j,p,e,feed,n,savedRows,attempts,liked,planRows,paymentCfg,requests,settingsRows] = await Promise.all([api.getJobs(),api.getProducts(),api.getPublishedExams(),api.getCommunityPosts(),api.getNotifications(user.id),api.getSavedJobItems(user.id),api.getMyExamAttempts(user.id),api.getLikedPostIds(user.id),api.getMarketplacePlans(),api.getMarketplacePaymentSettings(),api.getMyMarketplaceRequests(user.id),api.getUserSettings(user.id)]);
      const s=savedRows.map(item=>item.id);
      setJobs(j); setProducts(p); setExams(e); setPosts(feed); setNotifications(n); setSavedJobItems(savedRows); setSaved(s); setExamAttempts(attempts); setLikedPostIds(liked); setPlans(planRows); setPaymentSettings(paymentCfg); setPlanRequests(requests); setUserSettings(settingsRows); if (profile?.role === 'empresa') { const company = await api.getCompanyProfile(user.id); if (company) { const [ownJobs,ownExams] = await Promise.all([api.getMyJobs(user.id),api.getCompanyExams(user.id)]); setCompanyJobs(ownJobs); setCompanyExams(ownExams); } else { setCompanyJobs([]); setCompanyExams([]); } } else { setCompanyJobs([]); setCompanyExams([]); }
      if (profile?.role === 'candidato') setApplications(await api.getMyApplications(user.id));
    } catch(e) { fail(e,'Não foi possível actualizar os conteúdos.'); }
    finally { setRefreshing(false); }
  },[user,profile?.role]);
  useEffect(() => { if (user && profile) void refresh(); },[user,profile?.id,refresh]);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress',() => {
      if (screen==='company-detail') setScreen('job-detail');
      else if (screen==='job-detail') setScreen('jobs');
      else if (screen==='exam-detail') setScreen('exams');
      else if (screen==='applications' || screen==='notifications' || screen==='saved-jobs' || screen==='settings') setScreen('profile');
      else if (screen==='create-job') setScreen('company');
      else if (screen==='create-product') setScreen('marketplace');
      else if (screen==='product-detail') setScreen('marketplace');
      else if (screen==='company') setScreen('profile');
      else if (screen==='payment-request') setScreen('payments');
      else if (screen==='post-comments') setScreen('community');
      else if (screen==='create-exam') setScreen('company');
      else if (screen==='saved-jobs' || screen==='settings') setScreen('profile');
      else if (screen==='payments') setScreen(selectedProduct?'product-detail':'marketplace');
      else if (screen!=='home') setScreen('home');
      else return false;
      return true;
    });
    return () => sub.remove();
  },[screen]);

  const signIn = async () => {
    if (!email.trim() || !password) return Alert.alert('Dados em falta','Introduz o email e a palavra-passe.');
    setAuthBusy(true); const {error} = await supabase.auth.signInWithPassword({email:email.trim().toLowerCase(),password}); setAuthBusy(false);
    if (error) fail(error,'Não foi possível iniciar sessão.');
  };
  const signUp = async () => {
    if (!name.trim() || !email.trim() || password.length<8) return Alert.alert('Verifica os dados','Preenche o nome, email e uma palavra-passe com pelo menos 8 caracteres.');
    setAuthBusy(true);
    const {data,error} = await supabase.auth.signUp({email:email.trim().toLowerCase(),password,options:{data:{full_name:name.trim(),role}}});
    if (!error && data.user && data.session) {
      const result = await supabase.from('profiles').upsert({id:data.user.id,full_name:name.trim(),role,municipio:'Ondjiva'},{onConflict:'id'});
      if (result.error) Alert.alert('Conta criada','O perfil precisa de ser confirmado. Inicia sessão depois de confirmares o email.');
    }
    setAuthBusy(false);
    if (error) fail(error,'Não foi possível criar a conta.');
    else if (!data.session) Alert.alert('Confirma o teu email','Enviámos uma mensagem de confirmação. Confirma o email antes de iniciar sessão.');
  };
  const forgot = async () => {
    if (!email.trim()) return Alert.alert('Email necessário','Introduz o email da tua conta.');
    setAuthBusy(true); const {error} = await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase()); setAuthBusy(false);
    if (error) fail(error); else Alert.alert('Pedido enviado','Se o email estiver registado, receberás instruções para recuperar a conta.');
  };
  const logout = async () => { const {error} = await supabase.auth.signOut(); if(error) fail(error); };

  const filtered = useMemo(() => jobs.filter(j => [j.titulo,j.company_name,j.municipio,j.categoria].join(' ').toLowerCase().includes(search.toLowerCase()) && (!municipalityFilter || j.municipio===municipalityFilter) && (!categoryFilter || j.categoria===categoryFilter)),[jobs,search,municipalityFilter,categoryFilter]);
  const jobMunicipalities = useMemo(() => Array.from(new Set(jobs.map(j=>j.municipio || 'Angola'))),[jobs]);
  const jobCategories = useMemo(() => Array.from(new Set(jobs.map(j=>j.categoria || 'Outros'))),[jobs]);
  const marketplaceCategories = useMemo(() => ['Todas',...Array.from(new Set(products.map(p=>p.categoria || 'Outros')))], [products]);
  const filteredProducts = useMemo(() => products.filter(p => [p.titulo,p.descricao,p.categoria].join(' ').toLocaleLowerCase().includes(marketplaceSearch.trim().toLocaleLowerCase()) && (marketplaceCategory==='Todas' || (p.categoria || 'Outros')===marketplaceCategory)), [products,marketplaceSearch,marketplaceCategory]);
  const saveJob = async (item:JobItem) => { if(!user) return; try { const added = await api.toggleSavedJob(user.id,item.id); setSaved(old => added ? [...old,item.id] : old.filter(id=>id!==item.id)); setSavedJobItems(old=>added?[item,...old.filter(row=>row.id!==item.id)]:old.filter(row=>row.id!==item.id)); } catch(e) { fail(e); } };
  const rateCompany = async () => {
    if(!user || !job?.company_id || selectedCompany?.id===user.id || selectedCompany?.user_id===user.id) return;
    setLoading(true);
    try { await api.saveCompanyRating(job.company_id,user.id,ratingStars,ratingComment); setCompanyRatings(await api.getCompanyRatings(job.company_id)); setRatingComment(''); Alert.alert('Avaliação registada','A tua classificação foi guardada.'); }
    catch(e) { fail(e,'Não foi possível avaliar a empresa.'); }
    finally { setLoading(false); }
  };
  const openComments = async (item:any) => {
    setSelectedPost(item);
    try { setComments(await api.getPostComments(item.id)); setScreen('post-comments'); }
    catch(e) { fail(e,'Não foi possível carregar os comentários.'); }
  };
  const toggleLike = async (item:any) => {
    if(!user) return;
    try {
      const likedNow = await api.togglePostLike(item.id,user.id);
      setLikedPostIds(old => likedNow ? [...old,item.id] : old.filter(id=>id!==item.id));
      setPosts(old => old.map(p => p.id===item.id ? {...p,likes_count:Math.max(0,Number(p.likes_count||0)+(likedNow?1:-1))} : p));
    } catch(e) { fail(e,'Não foi possível actualizar o gosto.'); }
  };
  const openProduct = async (item:ProductItem) => {
    setSelectedProduct(item); setScreen('product-detail');
    if(user) { try { await api.trackMarketplaceInteraction(item.id,user.id,'view'); } catch {} }
  };
  const choosePlan = (plan:any) => {
    if(plan.benefit_type==='product_feature' && !selectedProduct) return Alert.alert('Produto necessário','Abre primeiro um produto para solicitar o destaque individual.');
    setSelectedPlan(plan); setScreen('payment-request');
  };
  const submitPlanRequest = async () => {
    if(!user || !selectedPlan) return;
    setLoading(true);
    try {
      await api.createMarketplacePlanRequest({
        userId:user.id, plan:selectedPlan, targetProductId:selectedProduct?.id || null,
        paymentMethod:form.paymentMethod || 'Transferência bancária',
        payerName:form.payerName || profile?.full_name || '',
        transactionReference:form.transactionReference || '',
        proofUrl:form.proofUrl || '', customerNote:form.paymentNote || '',
      });
      setPlanRequests(await api.getMyMarketplaceRequests(user.id));
      setForm({}); setScreen('payments');
      Alert.alert('Pedido enviado','O comprovativo foi recebido. A activação só ocorre depois da confirmação manual do pagamento.');
    } catch(e) { fail(e,'Não foi possível enviar o pedido de pagamento.'); }
    finally { setLoading(false); }
  };
  const changeSetting = async (key:string,value:any) => {
    if(!user) return;
    const previous=userSettings;
    const previousRole=profile?.role;
    if(key==='active_mode' && value==='empresa') {
      try {
        const company=await api.getCompanyProfile(user.id);
        if(!company) {
          Alert.alert('Configura a tua empresa','Antes de activar o modo empresa, completa o perfil da organização.',[{text:'Agora não',style:'cancel'},{text:'Configurar empresa',onPress:()=>setScreen('company')}]);
          return;
        }
      } catch(e) { fail(e,'Não foi possível verificar o perfil da empresa.'); return; }
    }
    setUserSettings(old=>({...old,[key]:value}));
    try {
      if(key==='active_mode') await api.setAccountRole(user.id,value as 'candidato'|'empresa');
      const savedSettings=await api.saveUserSettings(user.id,{[key]:value});
      setUserSettings(savedSettings);
      if(key==='active_mode') setProfile(old=>old?{...old,role:value as 'candidato'|'empresa'}:old);
    } catch(e) {
      setUserSettings(previous);
      if(key==='active_mode' && previousRole && previousRole!=='admin') {
        try { await api.setAccountRole(user.id,previousRole as 'candidato'|'empresa'); } catch(rollbackError) { console.warn('Role rollback failed',rollbackError); }
      }
      fail(e,'Não foi possível guardar esta preferência.');
    }
  };
  const createExam = async (payload:any) => {
    if(!user) return;
    setLoading(true);
    try { await api.createCompanyExam(user.id,payload); setCompanyExams(await api.getCompanyExams(user.id)); setScreen('company'); Alert.alert('Exame criado','O exame foi guardado como rascunho. Revê e publica quando estiver pronto.'); }
    catch(e) { fail(e,'Não foi possível criar o exame.'); }
    finally { setLoading(false); }
  };
  const publishExam = async (examId:string) => {
    if(!user) return;
    try { await api.publishCompanyExam(examId,user.id); setCompanyExams(await api.getCompanyExams(user.id)); Alert.alert('Exame publicado','O exame está disponível conforme as regras de acesso da vaga.'); }
    catch(e) { fail(e,'Não foi possível publicar o exame.'); }
  };
  const addComment = async () => {
    if(!selectedPost || !profile || !form.comment?.trim()) return Alert.alert('Comentário vazio','Escreve uma mensagem antes de enviar.');
    setLoading(true);
    try { await api.addPostComment(selectedPost.id,profile,form.comment); setComments(await api.getPostComments(selectedPost.id)); setForm(old=>({...old,comment:''})); setPosts(old=>old.map(p=>p.id===selectedPost.id?{...p,comments_count:Number(p.comments_count||0)+1}:p)); }
    catch(e) { fail(e,'Não foi possível publicar o comentário.'); }
    finally { setLoading(false); }
  };

  const apply = async () => {
    if(!job || !user) return;
    setLoading(true); try { await api.applyToJob(job.id,user.id,form.coverLetter || ''); setApplications(await api.getMyApplications(user.id)); setForm({}); setScreen('applications'); Alert.alert('Candidatura enviada','A tua candidatura foi registada.'); }
    catch(e) { fail(e,'Não foi possível enviar a candidatura.'); } finally { setLoading(false); }
  };
  const startExam = async (item:ExamItem) => {
    setLoading(true); try { const attempt = await api.startExam(item.id); const started = Date.parse(attempt?.started_at || ''); setExamStartedAt(Number.isFinite(started) ? started : Date.now()); setExam(item); setAnswers({}); setScreen('exam-detail'); } catch(e) { fail(e,'Não foi possível iniciar o exame.'); } finally { setLoading(false); }
  };
  const submitExam = async () => {
    if(!exam) return;
    const payload:Record<string,unknown> = {};
    for(const q of exam.questions) {
      const answer = answers[q.id];
      if(!answer) return Alert.alert('Respostas em falta','Responde a todas as perguntas antes de submeter.');
      if(q.question_type==='short_answer') payload[q.id]=answer;
      else { const index=q.options.findIndex(option=>option===answer); payload[q.id]=index>=0?index:answer; }
    }
    setLoading(true); try { const elapsedSeconds=Math.max(0,Math.floor((Date.now()-examStartedAt)/1000)); const result=await api.submitExam(exam.id,payload,elapsedSeconds); setExamAttempts(await api.getMyExamAttempts(user.id)); Alert.alert('Exame submetido','A tua prova foi recebida. Estado: '+(result?.review_status || result?.status || 'em validação')+'.'); setScreen('exams'); }
    catch(e) { fail(e,'Não foi possível submeter o exame.'); } finally { setLoading(false); }
  };

  const pickImage = async (target: 'avatar' | 'profile-cover' | 'post' | 'product' | 'proof' | 'company-logo' | 'company-cover'): Promise<string | undefined> => {
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) { Alert.alert('Permissão necessária','Permite o acesso à galeria para escolher uma fotografia.'); return; }
      const result = await ImagePicker.launchImageLibraryAsync({mediaTypes:['images'],quality:0.82,allowsEditing:target==='avatar' || target==='company-logo',aspect:target==='avatar' || target==='company-logo'?[1,1]:undefined});
      if (result.canceled || !result.assets?.[0]) return;
      setLoading(true);
      const asset = result.assets[0];
      const folder = target==='avatar' || target==='profile-cover'?'avatars':target==='post'?'community':target==='proof'?'payments':target==='company-logo' || target==='company-cover'?'company':'marketplace';
      const uploaded = await uploadImage({uri:asset.uri,name:asset.fileName || undefined,mimeType:asset.mimeType || undefined,size:asset.fileSize || undefined},folder);
      if ((target==='avatar' || target==='profile-cover') && profile) {
        const updated = await api.saveProfile(profile.id,target==='avatar'?{avatar_url:uploaded.url}:{cover_url:uploaded.url});
        setProfile({...profile,...updated});
        Alert.alert('Fotografia actualizada','A fotografia do perfil foi guardada.');
      } else if (target==='post') put('postImage',uploaded.url);
      else if (target==='proof') put('proofUrl',uploaded.url);
      else if (target==='company-logo') put('companyLogoUrl',uploaded.url);
      else if (target==='company-cover') put('companyCoverUrl',uploaded.url);
      else put('productImage',uploaded.url);
      return uploaded.url;
    } catch(e:any) { fail(e,'Não foi possível enviar a fotografia para o Cloudinary.'); }
    finally { setLoading(false); }
  };
  const pickCv = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({type:['application/pdf','application/msword','application/vnd.openxmlformats-officedocument.wordprocessingml.document'],copyToCacheDirectory:true});
      if (result.canceled || !result.assets?.[0]) return;
      setLoading(true);
      const asset = result.assets[0];
      const uploaded = await uploadCv({uri:asset.uri,name:asset.name,mimeType:asset.mimeType || undefined,size:asset.size || undefined});
      put('cv',uploaded.url); put('cvName',uploaded.name);
      Alert.alert('Currículo enviado','O ficheiro foi carregado para o Cloudinary. Guarda o perfil para associá-lo à tua conta.');
    } catch(e:any) { fail(e,'Não foi possível enviar o currículo.'); }
    finally { setLoading(false); }
  };

  const post = async () => {
    if(!profile || !form.post?.trim()) return Alert.alert('Publicação vazia','Escreve alguma coisa antes de publicar.');
    setLoading(true); try { await api.createCommunityPost(profile,form.post,form.postCategory || 'Geral',form.postImage || null,form.postLink || null); setForm({}); setPosts(await api.getCommunityPosts()); }
    catch(e) { fail(e,'Não foi possível publicar.'); } finally { setLoading(false); }
  };
  const saveProfile = async () => {
    if(!profile) return;
    const list = (value:string | undefined, fallback:string[] | null | undefined) => value===undefined ? (fallback || []) : value.split(',').map(v=>v.trim()).filter(Boolean);
    const years = form.experienceYears===undefined ? profile.experience_years : Number(form.experienceYears);
    setLoading(true); try { const p=await api.saveProfile(profile.id,{full_name:form.name ?? profile.full_name,whatsapp:form.whatsapp ?? profile.whatsapp,phone:form.phone ?? profile.phone,municipio:form.municipio ?? profile.municipio,profession:form.profession ?? profile.profession,headline:form.headline ?? profile.headline,bio:form.bio ?? profile.bio,education:form.education ?? profile.education,availability:form.availability ?? profile.availability,experience_years:Number.isFinite(years as number)?years:null,gender:form.gender ?? profile.gender,skills:list(form.skills,profile.skills),languages:list(form.languages,profile.languages),cv_url:form.cv ?? profile.cv_url,cv_file_name:form.cvName ?? profile.cv_file_name} as any); setProfile({...profile,...p}); setForm({}); Alert.alert('Perfil actualizado','Os teus dados foram guardados.'); }
    catch(e) { fail(e,'Não foi possível guardar o perfil.'); } finally { setLoading(false); }
  };
  const createCompany = async () => {
    if(!user || !profile || !form.companyName?.trim() || !form.industry?.trim()) return Alert.alert('Dados em falta','Indica o nome da empresa e o sector.');
    setLoading(true); try { await api.createCompany(user.id,profile,{name:form.companyName,industry:form.industry,description:form.companyDescription || '',phone:form.companyPhone || '',municipality:form.companyMunicipality || profile.municipio || 'Ondjiva'}); setProfile({...profile,role:'empresa'}); setForm({}); Alert.alert('Empresa criada','O perfil da empresa foi guardado.'); }
    catch(e) { fail(e,'Não foi possível criar a empresa.'); } finally { setLoading(false); }
  };
  const createJob = async () => {
    if(!user || !form.jobTitle?.trim() || !form.jobDescription?.trim() || !form.jobMunicipality?.trim()) return Alert.alert('Dados em falta','Preenche o título, descrição e município.');
    setLoading(true); try { const company=await api.getCompanyProfile(user.id); if(!company) throw new Error('Primeiro configura o perfil da empresa.'); await api.createJob(user.id,{title:form.jobTitle,description:form.jobDescription,municipality:form.jobMunicipality,category:form.jobCategory || 'Outros',contract:form.jobContract || 'Tempo inteiro',salary:form.jobSalary || '',requirements:form.jobRequirements || '',whatsapp:form.jobWhatsapp || company.whatsapp || '',companyName:company.name || profile?.full_name || 'Empresa'}); setForm({}); await refresh(); setScreen('company'); Alert.alert('Vaga publicada','A oportunidade foi publicada.'); }
    catch(e) { fail(e,'Não foi possível publicar a vaga.'); } finally { setLoading(false); }
  };
  const createProduct = async () => {
    if(!user || !form.productTitle?.trim() || !form.productDescription?.trim() || !form.productPrice?.trim()) return Alert.alert('Dados em falta','Preenche nome, descrição e preço.');
    const price = api.parseAngolanAmount(form.productPrice);
    if(!Number.isFinite(price) || price <= 0) return Alert.alert('Preço inválido','Indica um preço válido, superior a zero.');
    setLoading(true);
    try {
      const payload={title:form.productTitle,description:form.productDescription,price,category:form.productCategory || 'Outros',condition:form.productCondition || 'Novo',phone:form.productPhone || profile?.whatsapp || '',imageUrl:form.productImage || null};
      if(selectedProduct && selectedProduct.company_id===user.id) {
        await api.updateMarketplaceProduct(user.id,selectedProduct.id,payload);
        Alert.alert('Produto actualizado','As alterações foram guardadas.');
      } else {
        await api.createProduct(user.id,payload);
        Alert.alert('Produto publicado','O produto foi publicado no Marketplace.');
      }
      setForm({}); setSelectedProduct(null); await refresh(); setScreen('marketplace');
    } catch(e) { fail(e,'Não foi possível guardar o produto.'); } finally { setLoading(false); }
  };
  const editProduct = (item:ProductItem) => {
    setSelectedProduct(item);
    setForm({productTitle:item.titulo,productDescription:item.descricao || '',productPrice:String(item.preco ?? ''),productCategory:item.categoria || 'Outros',productCondition:item.condicao || 'Novo',productPhone:item.whatsapp_contact || '',productImage:item.imagem_url || ''});
    setScreen('create-product');
  };
  const removeProduct = (item:ProductItem) => Alert.alert('Remover produto','Esta acção remove o anúncio do Marketplace. Queres continuar?',[
    {text:'Cancelar',style:'cancel'},
    {text:'Remover',style:'destructive',onPress:async()=>{if(!user)return;setLoading(true);try{await api.deleteMarketplaceProduct(user.id,item.id);setProducts(old=>old.filter(p=>p.id!==item.id));setSelectedProduct(null);setScreen('marketplace');Alert.alert('Produto removido','O anúncio foi removido.');}catch(e){fail(e,'Não foi possível remover o produto.');}finally{setLoading(false);}}}
  ]);

  const tabItems = [{id:'home',label:'Início',icon:'home-outline'},{id:'jobs',label:'Vagas',icon:'briefcase-outline'},{id:'community',label:'Comunidade',icon:'people-outline'},{id:'exams',label:'Exames',icon:'document-text-outline'},{id:'profile',label:'Perfil',icon:'person-outline'}] as const;
  const showTabs = ['home','jobs','community','exams','profile'].includes(screen);
  const active = screen==='job-detail'?'jobs':screen==='exam-detail'?'exams':(['home','jobs','community','exams','profile'].includes(screen)?screen:'profile');

  if(authLoading) return <View style={st.center}><ActivityIndicator size="large" color={BLUE}/><Text style={st.muted}>A preparar o CuneneVagas…</Text></View>;
  if(!user || !profile) return <SafeAreaView style={st.safe}><StatusBar barStyle="dark-content" backgroundColor="#fff"/><KeyboardAvoidingView style={{flex:1}} behavior={Platform.OS==='ios'?'padding':undefined}><ScrollView contentContainerStyle={st.authPage} keyboardShouldPersistTaps="handled"><View style={st.authLogo}><Text style={st.logoText}>C</Text></View><Text style={st.brand}>CuneneVagas</Text><Text style={st.authSub}>Oportunidades para crescer.</Text><View style={st.authCard}><Text style={st.title}>{authMode==='login'?'Bem-vindo de volta':authMode==='register'?'Criar conta':'Recuperar acesso'}</Text><Text style={st.muted}>{authMode==='login'?'Entra para continuares a tua jornada profissional.':'Acede às oportunidades e ferramentas do CuneneVagas.'}</Text>{authMode==='register'?<><Field label="Nome completo" value={name} onChangeText={setName}/><Text style={st.fieldLabel}>Tipo de conta</Text><View style={st.row}><Pressable onPress={()=>setRole('candidato')} style={[st.choice,role==='candidato'&&st.choiceOn]}><Text style={st.choiceText}>Candidato</Text></Pressable><Pressable onPress={()=>setRole('empresa')} style={[st.choice,role==='empresa'&&st.choiceOn]}><Text style={st.choiceText}>Empresa</Text></Pressable></View></>:null}<Field label="Email" value={email} onChangeText={setEmail} keyboardType="email-address"/>{authMode!=='forgot'?<Field label="Palavra-passe" value={password} onChangeText={setPassword} secureTextEntry/>:null}<Button title={authBusy?'Aguarda…':authMode==='login'?'Entrar':authMode==='register'?'Criar conta':'Enviar recuperação'} onPress={authMode==='login'?signIn:authMode==='register'?signUp:forgot} disabled={authBusy}/><Pressable onPress={()=>setAuthMode(authMode==='login'?'forgot':'login')}><Text style={st.authLink}>{authMode==='login'?'Esqueceste a palavra-passe?':'Voltar ao início de sessão'}</Text></Pressable><Pressable onPress={()=>setAuthMode('register')}><Text style={st.authLink}>Ainda não tens conta? Criar conta</Text></Pressable></View><Text style={st.legal}>Ao continuar, aceitas os termos e a política de privacidade do CuneneVagas.</Text></ScrollView></KeyboardAvoidingView></SafeAreaView>;

  const openJob = async (item:JobItem) => { setJob(item); setForm({}); setScreen('job-detail'); setSelectedCompany(null); setCompanyRatings([]); if(item.company_id){try{const [companyRow,ratings]=await Promise.all([api.getCompanyProfile(item.company_id),api.getCompanyRatings(item.company_id)]);setSelectedCompany(companyRow);setCompanyRatings(ratings);}catch(e){console.warn('Company detail load:',e);}} };
  const screenHeader = () => {
    const labels:Record<string,string> = {'company-detail':'Perfil da empresa','job-detail':'Detalhes da vaga','exam-detail':'Realizar exame','applications':'Candidaturas','saved-jobs':'Vagas guardadas','marketplace':'Marketplace','product-detail':'Detalhes do produto','payments':'Planos e pagamentos','payment-request':'Solicitar plano','company':'Modo empresa','notifications':'Notificações','settings':'Definições','post-comments':'Comentários','create-job':'Publicar vaga','create-product':'Novo produto','create-exam':'Criar exame'};
    if(!labels[screen]) return <Header title="CuneneVagas" subtitle="Ideias e oportunidades para crescer" onNotifications={()=>setScreen('notifications')}/>;
    const back:Record<string,Screen> = {'company-detail':'job-detail','job-detail':'jobs','exam-detail':'exams','applications':'profile','saved-jobs':'profile','marketplace':'home','product-detail':'marketplace','payments':'marketplace','payment-request':'payments','company':'profile','notifications':'profile','settings':'profile','post-comments':'community','create-job':'company','create-product':'marketplace','create-exam':'company'};
    return <Header title={labels[screen]} subtitle="CuneneVagas" onBack={()=>setScreen(back[screen] || 'home')} />;
  };

  const body = () => {
    if(screen==='home') return <>
      <View style={st.hero}><Text style={st.eyebrow}>OPORTUNIDADES EM ANGOLA</Text><Text style={st.heroTitle}>O teu próximo passo começa aqui.</Text><Text style={st.heroText}>Vagas, empresas, formação e oportunidades de negócio num só lugar.</Text><Button title="Explorar vagas" onPress={()=>setScreen('jobs')} icon="search-outline"/></View>
      <Text style={st.welcome}>Olá, {profile.full_name.split(' ')[0]} 👋</Text><Text style={st.muted}>Encontra oportunidades que combinam contigo.</Text>
      <View style={st.stats}><View style={st.stat}><Text style={st.statNumber}>{jobs.length}</Text><Text style={st.statLabel}>Vagas activas</Text></View><View style={st.stat}><Text style={st.statNumber}>{products.length}</Text><Text style={st.statLabel}>Produtos</Text></View><View style={st.stat}><Text style={st.statNumber}>{exams.length}</Text><Text style={st.statLabel}>Exames</Text></View></View>
      <Text style={st.section}>Acesso rápido</Text><View style={st.quickGrid}>{[['Marketplace','storefront-outline','marketplace'],['Candidaturas','document-attach-outline','applications'],['Modo empresa','business-outline','company'],['Notificações','notifications-outline','notifications'],['Vagas guardadas','bookmark-outline','saved-jobs'],['Definições','settings-outline','settings']].map(([label,icon,target])=><Pressable key={label} style={st.quick} onPress={()=>setScreen(target as Screen)}><Ionicons name={icon as any} size={21} color={BLUE}/><Text style={st.quickText}>{label}</Text></Pressable>)}</View>
      <View style={st.sectionRow}><Text style={st.section}>Vagas recentes</Text><Pressable onPress={()=>setScreen('jobs')}><Text style={st.link}>Ver todas</Text></Pressable></View>{jobs.slice(0,3).map(j=><JobCard key={j.id} job={j} onPress={()=>openJob(j)} saved={saved.includes(j.id)} onSave={()=>saveJob(j)}/>)}{!jobs.length?<Empty title="Ainda sem vagas publicadas" detail="As oportunidades reais serão apresentadas aqui." icon="briefcase-outline"/>:null}
    </>;
    if(screen==='jobs') return <><View style={st.search}><Ionicons name="search" size={19} color={MUTED}/><TextInput value={search} onChangeText={setSearch} placeholder="Cargo, empresa ou município" placeholderTextColor="#94A3B8" style={st.searchInput}/></View><Text style={st.section}>Município</Text><View style={st.quickGrid}><Pressable style={[st.statusAction,!municipalityFilter&&{backgroundColor:BLUE}]} onPress={()=>setMunicipalityFilter('')}><Text style={[st.statusActionText,!municipalityFilter&&{color:'#fff'}]}>Todos</Text></Pressable>{jobMunicipalities.map(m=><Pressable key={m} style={[st.statusAction,municipalityFilter===m&&{backgroundColor:BLUE}]} onPress={()=>setMunicipalityFilter(municipalityFilter===m?'':m)}><Text style={[st.statusActionText,municipalityFilter===m&&{color:'#fff'}]}>{m}</Text></Pressable>)}</View><Text style={st.section}>Categoria</Text><View style={st.quickGrid}><Pressable style={[st.statusAction,!categoryFilter&&{backgroundColor:BLUE}]} onPress={()=>setCategoryFilter('')}><Text style={[st.statusActionText,!categoryFilter&&{color:'#fff'}]}>Todas</Text></Pressable>{jobCategories.map(c=><Pressable key={c} style={[st.statusAction,categoryFilter===c&&{backgroundColor:BLUE}]} onPress={()=>setCategoryFilter(categoryFilter===c?'':c)}><Text style={[st.statusActionText,categoryFilter===c&&{color:'#fff'}]}>{c}</Text></Pressable>)}</View><Pressable onPress={()=>{setSearch('');setMunicipalityFilter('');setCategoryFilter('');}}><Text style={st.link}>Limpar filtros</Text></Pressable><Text style={st.muted}>{filtered.length} oportunidade(s) encontrada(s)</Text>{filtered.map(j=><JobCard key={j.id} job={j} onPress={()=>openJob(j)} saved={saved.includes(j.id)} onSave={()=>saveJob(j)}/>)}{!filtered.length?<Empty title="Nenhuma vaga encontrada" detail="Experimenta outra pesquisa ou volta mais tarde." icon="search-outline"/>:null}</>;
    if(screen==='company-detail') return selectedCompany?<><View style={st.card}>{selectedCompany.cover_url?<Image source={{uri:selectedCompany.cover_url}} style={{width:'100%',height:150,borderRadius:13,marginBottom:12}}/>:null}<View style={st.row}>{selectedCompany.logo_url?<Image source={{uri:selectedCompany.logo_url}} style={{width:58,height:58,borderRadius:14}}/>:null}<View style={{flex:1}}><Text style={st.title}>{selectedCompany.name || 'Empresa'}</Text><Text style={st.muted}>{selectedCompany.industry || selectedCompany.setor || 'Organização'}</Text></View></View>{selectedCompany.slogan?<Text style={st.description}>{selectedCompany.slogan}</Text>:null}<Text style={st.description}>{selectedCompany.descricao || 'Esta empresa ainda não adicionou uma descrição.'}</Text>{selectedCompany.nif?<Text style={st.meta}>NIF: {selectedCompany.nif}</Text>:null}{selectedCompany.address?<Text style={st.meta}>Endereço: {selectedCompany.address}</Text>:null}<Text style={st.meta}>Município: {selectedCompany.municipality || 'Angola'}</Text>{selectedCompany.email?<Text style={st.meta}>Email: {selectedCompany.email}</Text>:null}{selectedCompany.website?<Pressable onPress={()=>Linking.openURL(String(selectedCompany.website).startsWith('http://') || String(selectedCompany.website).startsWith('https://') ? selectedCompany.website : 'https://'+selectedCompany.website)}><Text style={st.link}>{selectedCompany.website}</Text></Pressable>:null}{Array.isArray(selectedCompany.services)&&selectedCompany.services.length?<Text style={st.meta}>Serviços: {selectedCompany.services.join(' · ')}</Text>:null}{selectedCompany.whatsapp?<Button title="Contactar empresa no WhatsApp" secondary icon="logo-whatsapp" onPress={()=>{const phone=String(selectedCompany.whatsapp).replace(/[^0-9]/g,'');if(phone) void Linking.openURL('https://wa.me/'+phone);}}/>:null}</View><View style={st.card}><Text style={st.section}>Classificação da empresa</Text><Text style={st.salary}>{companyRatings.length? (companyRatings.reduce((sum,r)=>sum+Number(r.stars||0),0)/companyRatings.length).toFixed(1)+' / 5':'Ainda sem avaliações'}</Text><Text style={st.meta}>{companyRatings.length} avaliação(ões)</Text>{companyRatings.map((r:any)=><View key={r.user_id} style={{paddingVertical:8,borderTopWidth:1,borderTopColor:'#EEF2F7'}}><Text style={st.cardTitle}>{'★'.repeat(Number(r.stars||0))}{'☆'.repeat(5-Number(r.stars||0))}</Text>{r.comment?<Text style={st.description}>{r.comment}</Text>:null}</View>)}{selectedCompany?.id!==user.id && selectedCompany?.user_id!==user.id?<><Text style={st.section}>Avaliar esta empresa</Text><View style={st.row}>{[1,2,3,4,5].map(n=><Pressable key={n} onPress={()=>setRatingStars(n)}><Ionicons name={n<=ratingStars?'star':'star-outline'} size={27} color="#F59E0B"/></Pressable>)}</View><Field label="Comentário (opcional)" value={ratingComment} onChangeText={setRatingComment} multiline/><Button title={loading?'A guardar…':'Enviar avaliação'} onPress={rateCompany} disabled={loading}/></>:<Text style={st.meta}>Não podes avaliar a tua própria empresa.</Text>}</View></>:<Empty title="Perfil empresarial indisponível" detail="Não foi possível carregar as informações desta empresa."/>;
    if(screen==='job-detail') return job?<><View style={st.card}><View style={st.mark}><Ionicons name="briefcase-outline" size={25} color={BLUE}/></View><Text style={st.title}>{job.titulo}</Text><Pressable onPress={()=>{if(selectedCompany)setScreen('company-detail');}}><Text style={st.muted}>{job.company_name || 'Empresa anunciante'} · Ver perfil</Text></Pressable><Text style={st.meta}>{job.municipio || 'Angola'} · {job.tipo_contrato || 'Não especificado'}</Text>{job.salario?<Text style={st.salary}>{String(job.salario)} Kz</Text>:null}<Text style={st.section}>Descrição</Text><Text style={st.description}>{job.descricao || 'Sem descrição adicional.'}</Text><Text style={st.section}>Requisitos</Text><Text style={st.description}>{job.requisitos || 'Consulta os requisitos com a empresa.'}</Text>{job.whatsapp_contato?<Button title="Contactar sobre esta vaga" secondary icon="logo-whatsapp" onPress={()=>{const phone=String(job.whatsapp_contato).replace(/[^0-9]/g,'');if(phone)void Linking.openURL('https://wa.me/'+phone);}}/>:null}</View><View style={st.card}><Text style={st.section}>Candidatar-me</Text><Field label="Mensagem de apresentação (opcional)" value={form.coverLetter || ''} onChangeText={v=>put('coverLetter',v)} multiline/><Button title={loading?'A enviar…':'Enviar candidatura'} onPress={()=>profile.role==='empresa'?Alert.alert('Conta empresarial','Muda para o modo candidato para enviar uma candidatura.'):apply()} disabled={loading || profile.role==='empresa'}/><Button title="Guardar vaga" secondary onPress={()=>saveJob(job)}/></View></>:<Empty title="Vaga indisponível" detail="Esta oportunidade não está disponível." />;
    if(screen==='saved-jobs') return <><Text style={st.title}>Vagas guardadas</Text>{savedJobItems.map(j=><JobCard key={j.id} job={j} onPress={()=>openJob(j)} saved onSave={()=>saveJob(j)}/>)}{!saved.length?<Empty title="Ainda não guardaste vagas" detail="Usa o ícone de marcador numa oportunidade para a guardar." icon="bookmark-outline"/>:null}</>;
    if(screen==='applications') return <><Text style={st.title}>As minhas candidaturas</Text>{applications.map(a=><View key={a.id} style={st.card}><Text style={st.cardTitle}>{a.jobs?.titulo || a.jobs?.title || 'Oportunidade'}</Text><Text style={st.meta}>{a.jobs?.municipio || a.jobs?.location || 'Angola'}</Text><Text style={st.status}>{a.status || 'Pendente'}</Text><Text style={st.muted}>{new Date(a.created_at).toLocaleDateString('pt-AO')}</Text></View>)}{!applications.length?<Empty title="Ainda não tens candidaturas" detail="As candidaturas enviadas aparecerão aqui." icon="document-text-outline"/>:null}</>;
    if(screen==='post-comments') return <><View style={st.card}><Text style={st.cardTitle}>{selectedPost?.author_name || 'Membro'}</Text><Text style={st.description}>{selectedPost?.content}</Text></View><Text style={st.section}>Comentários ({comments.length})</Text>{comments.map(c=><View key={c.id} style={st.card}><Text style={st.cardTitle}>{c.author_name || 'Membro'}</Text><Text style={st.description}>{c.content}</Text><Text style={st.meta}>{new Date(c.created_at).toLocaleString('pt-AO')}</Text></View>)}{!comments.length?<Empty title="Sem comentários" detail="Sê o primeiro a comentar esta publicação."/>:null}<Field label="Escreve um comentário" value={form.comment || ''} onChangeText={v=>put('comment',v)} multiline/><Button title={loading?'A enviar…':'Comentar'} onPress={addComment} disabled={loading}/></>;
    if(screen==='community') return <><View style={st.card}><Text style={st.section}>Partilhar com a comunidade</Text><Field label="O que queres partilhar?" value={form.post || ''} onChangeText={v=>put('post',v)} multiline/><Field label="Categoria" value={form.postCategory || 'Geral'} onChangeText={v=>put('postCategory',v)}/><Button title={form.postImage?'Alterar fotografia':'Adicionar fotografia'} secondary onPress={()=>pickImage('post')} icon="image-outline" disabled={loading}/>{form.postImage?<Image source={{uri:form.postImage}} style={{width:'100%',height:180,borderRadius:12,marginBottom:12}} resizeMode="cover"/>:null}<Field label="Link (opcional)" value={form.postLink || ''} onChangeText={v=>put('postLink',v)} keyboardType="url"/><Button title={loading?'A publicar…':'Publicar'} onPress={post} disabled={loading} icon="send-outline"/></View><Text style={st.section}>Publicações recentes</Text>{posts.map(p=><View key={p.id} style={st.card}><Text style={st.cardTitle}>{p.author_name || 'Membro'}</Text><Text style={st.meta}>{p.category || 'Comunidade'} · {new Date(p.created_at).toLocaleDateString('pt-AO')}</Text><Text style={st.description}>{p.content}</Text>{p.image_url?<Image source={{uri:p.image_url}} style={{width:'100%',height:210,borderRadius:12,marginTop:10,marginBottom:8}} resizeMode="cover"/>:null}{p.link_url?<Pressable onPress={async()=>{const url=String(p.link_url).trim();const target=url.startsWith('http://')||url.startsWith('https://')?url:'https://'+url;try{await Linking.openURL(target);}catch(e){fail(e,'Não foi possível abrir o link.');}}}><Text style={st.link}>{p.link_url}</Text></Pressable>:null}<View style={[st.row,{marginTop:8,marginBottom:0}]}><Pressable onPress={()=>toggleLike(p)} style={st.statusAction}><Text style={st.statusActionText}>{likedPostIds.includes(p.id)?'♥ Adorado':'♡ Adoro'} · {p.likes_count || 0}</Text></Pressable><Pressable onPress={()=>openComments(p)} style={st.statusAction}><Text style={st.statusActionText}>Comentar · {p.comments_count || 0}</Text></Pressable></View></View>)}{!posts.length?<Empty title="Sem publicações" detail="As publicações reais da comunidade aparecerão aqui." icon="people-outline"/>:null}</>;
    if(screen==='exams') return <><Text style={st.title}>Exames e avaliações</Text><Text style={st.muted}>Provas publicadas pela plataforma e pelas empresas.</Text>{exams.map(e=><View key={e.id} style={st.card}><Text style={st.cardTitle}>{e.title}</Text><Text style={st.description}>{e.description}</Text><Text style={st.meta}>{e.questions.length} perguntas · {e.duration_minutes} minutos · Nota mínima {e.passing_score}%</Text><Button title="Iniciar exame" onPress={()=>startExam(e)}/></View>)}{!exams.length?<Empty title="Não existem exames publicados" detail="Os exames disponíveis serão apresentados aqui." icon="document-text-outline"/>:null}<Text style={st.section}>O meu histórico de exames</Text>{examAttempts.map(a=><View key={a.id} style={st.card}><Text style={st.cardTitle}>Prova realizada</Text><Text style={st.meta}>Estado: {a.status==='in_progress'?'Em curso':a.review_status==='pending_manual_review'?'A aguardar avaliação manual':a.review_status==='released'?'Resultado publicado':a.review_status==='pending_validation'?'A validar':'Submetido'}</Text>{a.review_status==='released'?<><Text style={st.salary}>Nota final: {a.final_percentage ?? a.percentage ?? 0}%</Text><Text style={st.status}>{a.final_passed===true?'Aprovado':a.final_passed===false?'Não aprovado':'Resultado publicado'}</Text></>:a.review_status==='pending_manual_review'?<Text style={st.description}>A parte objectiva já foi corrigida. A nota final será apresentada depois da avaliação das respostas escritas.</Text>:a.status==='submitted'?<Text style={st.description}>A prova foi submetida e aguarda validação.</Text>:null}<Text style={st.meta}>{a.submitted_at ? new Date(a.submitted_at).toLocaleDateString('pt-AO') : a.started_at ? 'Iniciada em '+new Date(a.started_at).toLocaleDateString('pt-AO') : 'Data indisponível'}</Text></View>)}{!examAttempts.length?<Text style={st.muted}>Ainda não realizaste exames.</Text>:null}</>;
    if(screen==='exam-detail' && exam) return <><Text style={st.title}>{exam.title}</Text><Text style={st.muted}>{exam.duration_minutes} minutos · {exam.questions.length} perguntas</Text>{exam.questions.map((q,i)=><View key={q.id} style={st.card}><Text style={st.questionNumber}>PERGUNTA {i+1}</Text><Text style={st.question}>{q.question_text}</Text>{q.question_type==='short_answer'?<Field label="A tua resposta" value={answers[q.id] || ''} onChangeText={v=>setAnswers(old=>({...old,[q.id]:v}))} multiline/>:(q.options.length?q.options:['Verdadeiro','Falso']).map(option=><Pressable key={option} onPress={()=>setAnswers(old=>({...old,[q.id]:option}))} style={[st.option,answers[q.id]===option&&st.optionOn]}><Ionicons name={answers[q.id]===option?'radio-button-on':'radio-button-off'} size={18} color={answers[q.id]===option?BLUE:MUTED}/><Text style={st.optionText}>{option}</Text></Pressable>)}</View>)}<Button title={loading?'A submeter…':'Submeter exame'} onPress={submitExam} disabled={loading}/></>;
    if(screen==='payments') return <><Text style={st.title}>Planos e pagamentos</Text><Text style={st.description}>{paymentSettings.payment_instructions || 'Escolhe um plano, efectua o pagamento e envia o comprovativo para validação.'}</Text>{paymentSettings.payment_details?<View style={st.card}><Text style={st.section}>Dados de pagamento</Text><Text style={st.description}>{paymentSettings.payment_details}</Text></View>:null}<Text style={st.section}>Planos disponíveis</Text>{plans.map(plan=><View key={plan.code} style={st.card}><Text style={st.cardTitle}>{plan.name}</Text><Text style={st.description}>{plan.description}</Text><Text style={st.salary}>{Number(plan.amount||0).toLocaleString('pt-AO')} {plan.currency || 'AOA'}</Text><Text style={st.meta}>{plan.duration_days} dias · {plan.benefit_type==='product_feature'?'Destaque de produto':plan.benefit_type==='store_pro'?'Loja Pro':'Campanha patrocinada'}</Text><Button title="Solicitar este plano" onPress={()=>choosePlan(plan)} disabled={plan.benefit_type==='product_feature'&&!selectedProduct}/></View>)}{!plans.length?<Empty title="Sem planos activos" detail="Os planos serão apresentados quando estiverem disponíveis."/>:null}<Text style={st.section}>Os meus pedidos</Text>{planRequests.map(r=><View key={r.id} style={st.card}><Text style={st.cardTitle}>{r.plan_name}</Text><Text style={st.meta}>Estado: {r.status==='pending'?'A aguardar confirmação':r.status==='approved'?'Aprovado':'Rejeitado'}</Text><Text style={st.meta}>{Number(r.amount||0).toLocaleString('pt-AO')} {r.currency} · {new Date(r.submitted_at).toLocaleDateString('pt-AO')}</Text>{r.admin_note?<Text style={st.description}>{r.admin_note}</Text>:null}</View>)}{!planRequests.length?<Text style={st.muted}>Ainda não tens pedidos de planos.</Text>:null}</>;
    if(screen==='payment-request') return <><Text style={st.title}>Confirmar pedido</Text>{selectedPlan?<View style={st.card}><Text style={st.cardTitle}>{selectedPlan.name}</Text><Text style={st.salary}>{Number(selectedPlan.amount||0).toLocaleString('pt-AO')} {selectedPlan.currency || 'AOA'}</Text><Text style={st.meta}>{selectedProduct?'Produto: '+selectedProduct.titulo:'Plano para a conta'}</Text></View>:null}<Text style={st.section}>Dados do pagamento</Text><View style={st.row}><Pressable onPress={()=>put('paymentMethod','Transferência bancária')} style={[st.choice,(form.paymentMethod||'Transferência bancária')==='Transferência bancária'&&st.choiceOn]}><Text style={st.choiceText}>Banco</Text></Pressable><Pressable onPress={()=>put('paymentMethod','Xpress / Unitel Money')} style={[st.choice,form.paymentMethod==='Xpress / Unitel Money'&&st.choiceOn]}><Text style={st.choiceText}>Xpress / Unitel Money</Text></Pressable></View><Field label="Nome do titular do pagamento" value={form.payerName || profile.full_name} onChangeText={v=>put('payerName',v)}/><Field label="Referência / número da operação" value={form.transactionReference || ''} onChangeText={v=>put('transactionReference',v)}/><Field label="Observação (opcional)" value={form.paymentNote || ''} onChangeText={v=>put('paymentNote',v)} multiline/><Button title={form.proofUrl?'Comprovativo anexado — alterar':'Anexar comprovativo (imagem)'} secondary onPress={()=>pickImage('proof')} icon="image-outline" disabled={loading}/>{form.proofUrl?<Image source={{uri:form.proofUrl}} style={{width:'100%',height:180,borderRadius:12,marginVertical:10}} resizeMode="contain"/>:null}<Button title={loading?'A enviar…':'Enviar pedido para validação'} onPress={submitPlanRequest} disabled={loading}/><Text style={st.meta}>A activação é manual. Não faças um novo pagamento para o mesmo pedido enquanto estiver pendente.</Text></>;
     if(screen==='product-detail' && selectedProduct) return <><View style={st.card}>{selectedProduct.imagem_url?<Image source={{uri:selectedProduct.imagem_url}} style={{width:'100%',height:230,borderRadius:12,marginBottom:12}} resizeMode="cover"/>:null}<Text style={st.title}>{selectedProduct.titulo}</Text><Text style={st.salary}>{Number(selectedProduct.preco||0).toLocaleString('pt-AO')} Kz</Text><Text style={st.meta}>{selectedProduct.categoria || 'Marketplace'} · {selectedProduct.condicao || 'Condição não indicada'}</Text><Text style={st.description}>{selectedProduct.descricao}</Text><Text style={st.meta}>Disponibilidade: {selectedProduct.stock ?? 1}</Text><Button title="Contactar vendedor no WhatsApp" onPress={async()=>{const phone=String(selectedProduct.whatsapp_contact||'').replace(/[^0-9]/g,'');if(!phone)return Alert.alert('Contacto indisponível','Este vendedor ainda não indicou um número de WhatsApp.');void api.trackMarketplaceInteraction(selectedProduct.id,user.id,'contact').catch(e=>console.warn('Marketplace contact tracking:',e));try{await Linking.openURL('https://wa.me/'+phone);}catch(e){fail(e,'Não foi possível abrir o WhatsApp.');}}} icon="logo-whatsapp"/><Button title="Solicitar destaque deste produto" secondary onPress={()=>setScreen('payments')}/>{selectedProduct.company_id===user.id?<><Button title="Editar anúncio" secondary onPress={()=>editProduct(selectedProduct)} icon="create-outline"/><Button title={loading?'A remover…':'Remover anúncio'} secondary onPress={()=>removeProduct(selectedProduct)} disabled={loading} icon="trash-outline"/></>:null}</View></>;
     if(screen==='marketplace') return <><Text style={st.title}>Marketplace</Text><Text style={st.muted}>Produtos e serviços publicados por membros e empresas.</Text><View style={st.row}><Button title="Publicar produto" onPress={()=>{setSelectedProduct(null);setForm({});setScreen('create-product');}} icon="add"/><Button title="Planos" secondary onPress={()=>{setSelectedProduct(null);setScreen('payments');}} icon="ribbon-outline"/></View><TextInput value={marketplaceSearch} onChangeText={setMarketplaceSearch} placeholder="Pesquisar produtos e serviços…" placeholderTextColor="#94A3B8" style={st.input}/><ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{gap:8,paddingVertical:8}}>{marketplaceCategories.map(category=><Pressable key={category} onPress={()=>setMarketplaceCategory(category)} style={[st.choice,marketplaceCategory===category&&st.choiceOn]}><Text style={st.choiceText}>{category}</Text></Pressable>)}</ScrollView>{filteredProducts.map(p=><ProductCard key={p.id} item={p} onPress={()=>openProduct(p)}/>)}{products.length>0&&!filteredProducts.length?<Empty title="Nenhum resultado" detail="Experimenta outra pesquisa ou categoria." icon="search-outline"/>:null}{!products.length?<Empty title="Marketplace sem produtos" detail="Ainda não existem produtos activos." icon="storefront-outline"/>:null}</>;
     if(screen==='create-product') return <View style={st.card}><Text style={st.section}>{selectedProduct?'Editar anúncio':'Novo anúncio'}</Text><Field label="Nome do produto" value={form.productTitle || ''} onChangeText={v=>put('productTitle',v)}/><Field label="Descrição" value={form.productDescription || ''} onChangeText={v=>put('productDescription',v)} multiline/><Field label="Preço em Kz" value={form.productPrice || ''} onChangeText={v=>put('productPrice',v)} keyboardType="decimal-pad"/><Field label="Categoria" value={form.productCategory || ''} onChangeText={v=>put('productCategory',v)}/><Field label="Condição" value={form.productCondition || 'Novo'} onChangeText={v=>put('productCondition',v)}/><Field label="WhatsApp" value={form.productPhone || profile.whatsapp || ''} onChangeText={v=>put('productPhone',v)} keyboardType="phone-pad"/><Button title={form.productImage?'Alterar fotografia do produto':'Adicionar fotografia do produto'} secondary onPress={()=>pickImage('product')} icon="image-outline" disabled={loading}/>{form.productImage?<Image source={{uri:form.productImage}} style={{width:'100%',height:180,borderRadius:12,marginBottom:12}} resizeMode="cover"/>:null}<Button title={loading?(selectedProduct?'A guardar…':'A publicar…'):(selectedProduct?'Guardar alterações':'Publicar produto')} onPress={createProduct} disabled={loading}/></View>;
    if(screen==='company') return <CompanyScreen userId={user.id} profile={profile} exams={companyExams} onCompanyCreated={async()=>{setProfile(old=>old?{...old,role:'empresa'}:old);setUserSettings(old=>({...old,active_mode:'empresa'}));try{await api.saveUserSettings(user.id,{active_mode:'empresa'});}catch(e){console.warn('Could not sync active mode preference',e);}const [ownJobs,ownExams]=await Promise.all([api.getMyJobs(user.id),api.getCompanyExams(user.id)]);setCompanyJobs(ownJobs);setCompanyExams(ownExams);}} onPickImage={pickImage} onCreateExam={()=>setScreen('create-exam')} onPublishExam={publishExam} onCreate={()=>setForm({companyName:profile.full_name,companyMunicipality:profile.municipio || 'Ondjiva',companyPhone:profile.whatsapp || ''})} onCreateJob={()=>{setForm({jobMunicipality:profile.municipio || 'Ondjiva'});setScreen('create-job');}} />;
    if(screen==='create-exam') return <ExamComposer jobs={companyJobs} busy={loading} onCreate={createExam}/>;
    if(screen==='create-job') return <View style={st.card}><Field label="Título da vaga" value={form.jobTitle || ''} onChangeText={v=>put('jobTitle',v)}/><Field label="Descrição" value={form.jobDescription || ''} onChangeText={v=>put('jobDescription',v)} multiline/><Field label="Município" value={form.jobMunicipality || ''} onChangeText={v=>put('jobMunicipality',v)}/><Field label="Categoria" value={form.jobCategory || ''} onChangeText={v=>put('jobCategory',v)}/><Field label="Tipo de contrato" value={form.jobContract || 'Tempo inteiro'} onChangeText={v=>put('jobContract',v)}/><Field label="Salário em Kz" value={form.jobSalary || ''} onChangeText={v=>put('jobSalary',v)} keyboardType="decimal-pad"/><Field label="Requisitos" value={form.jobRequirements || ''} onChangeText={v=>put('jobRequirements',v)} multiline/><Field label="WhatsApp de contacto" value={form.jobWhatsapp || profile.whatsapp || ''} onChangeText={v=>put('jobWhatsapp',v)}/><Button title={loading?'A publicar…':'Publicar oportunidade'} onPress={createJob} disabled={loading}/></View>;
    if(screen==='settings') return <><Text style={st.title}>Definições</Text><Text style={st.description}>Controla as notificações e a forma como a tua conta é apresentada.</Text>{[['email_notifications','Notificações por email'],['push_notifications','Notificações push'],['application_updates','Actualizações de candidaturas'],['marketing_messages','Novidades e campanhas']].map(([key,label])=><Pressable key={key} onPress={()=>changeSetting(key,!(userSettings?.[key] ?? false))} style={st.menu}><Text style={st.menuText}>{label}</Text><Ionicons name={userSettings?.[key]?'checkbox':'square-outline'} color={userSettings?.[key]?BLUE:MUTED} size={22}/></Pressable>)}<Text style={st.section}>Visibilidade do perfil</Text>{['public','members','private'].map(v=><Pressable key={v} onPress={()=>changeSetting('profile_visibility',v)} style={st.option}><Ionicons name={userSettings?.profile_visibility===v?'radio-button-on':'radio-button-off'} color={BLUE} size={18}/><Text style={st.optionText}>{v==='public'?'Público':v==='members'?'Apenas membros':'Privado'}</Text></Pressable>)}<Text style={st.section}>Modo activo</Text>{['candidato','empresa'].map(v=><Pressable key={v} onPress={()=>changeSetting('active_mode',v)} style={st.option}><Ionicons name={userSettings?.active_mode===v?'radio-button-on':'radio-button-off'} color={BLUE} size={18}/><Text style={st.optionText}>{v==='candidato'?'Candidato':'Empresa'}</Text></Pressable>)}<Text style={st.meta}>A preferência de notificações push fica guardada. A entrega push automática exige o registo de dispositivos, que ainda não existe no backend actual.</Text><Button title="Terminar sessão" secondary onPress={logout} icon="log-out-outline"/></>;
    if(screen==='notifications') return <><Text style={st.title}>Notificações</Text>{notifications.map(n=><Pressable key={n.id} style={[st.card,!n.read_at&&st.unread]} onPress={async()=>{try{await api.markNotificationRead(n.id);setNotifications(old=>old.map(x=>x.id===n.id?{...x,read_at:new Date().toISOString()}:x));}catch(e){fail(e);}}}><Text style={st.cardTitle}>{n.title || 'Notificação'}</Text><Text style={st.description}>{n.message}</Text><Text style={st.meta}>{new Date(n.created_at).toLocaleString('pt-AO')}</Text></Pressable>)}{!notifications.length?<Empty title="Sem notificações" detail="As novidades da tua conta aparecerão aqui." icon="notifications-outline"/>:null}</>;
    if(screen==='profile') return <><View style={st.profile}>{profile.cover_url?<Image source={{uri:profile.cover_url}} style={{width:'100%',height:105,borderRadius:12,marginBottom:12}} resizeMode="cover"/>:null}<Button title="Adicionar/alterar capa" secondary onPress={()=>pickImage('profile-cover')} disabled={loading}/>{profile.avatar_url?<Image source={{uri:profile.avatar_url}} style={{width:76,height:76,borderRadius:38,marginBottom:10}}/>:<View style={st.avatar}><Text style={st.avatarText}>{profile.full_name.slice(0,1).toUpperCase()}</Text></View>}<Text style={st.title}>{profile.full_name}</Text><Text style={st.muted}>{user.email}</Text><Text style={st.role}>{profile.role==='empresa'?'Conta de empresa':'Perfil profissional'}</Text></View><View style={st.card}><Text style={st.section}>Dados profissionais</Text><Field label="Nome completo" value={form.name ?? profile.full_name} onChangeText={v=>put('name',v)}/><Button title="Alterar fotografia de perfil" secondary onPress={()=>pickImage('avatar')} icon="camera-outline" disabled={loading}/><Field label="WhatsApp" value={form.whatsapp ?? profile.whatsapp ?? ''} onChangeText={v=>put('whatsapp',v)}/><Field label="Telefone" value={form.phone ?? profile.phone ?? ''} onChangeText={v=>put('phone',v)} keyboardType="phone-pad"/><Field label="Município" value={form.municipio ?? profile.municipio ?? ''} onChangeText={v=>put('municipio',v)}/><Field label="Profissão" value={form.profession ?? profile.profession ?? ''} onChangeText={v=>put('profession',v)}/><Field label="Título profissional" value={form.headline ?? profile.headline ?? ''} onChangeText={v=>put('headline',v)}/><Field label="Formação" value={form.education ?? profile.education ?? ''} onChangeText={v=>put('education',v)}/><Field label="Anos de experiência" value={form.experienceYears ?? (profile.experience_years===null||profile.experience_years===undefined?'':String(profile.experience_years))} onChangeText={v=>put('experienceYears',v)} keyboardType="number-pad"/><Field label="Disponibilidade" value={form.availability ?? profile.availability ?? ''} onChangeText={v=>put('availability',v)}/><Field label="Competências (separadas por vírgulas)" value={form.skills ?? (profile.skills||[]).join(', ')} onChangeText={v=>put('skills',v)}/><Field label="Idiomas (separados por vírgulas)" value={form.languages ?? (profile.languages||[]).join(', ')} onChangeText={v=>put('languages',v)}/><Field label="Género (opcional)" value={form.gender ?? profile.gender ?? ''} onChangeText={v=>put('gender',v)}/><Field label="Sobre mim" value={form.bio ?? profile.bio ?? ''} onChangeText={v=>put('bio',v)} multiline/><Field label="Link do currículo (CV)" value={form.cv ?? profile.cv_url ?? ''} onChangeText={v=>put('cv',v)}/><Button title={form.cvName || profile.cv_file_name || 'Escolher currículo (PDF, DOC, DOCX)'} secondary onPress={pickCv} icon="document-attach-outline" disabled={loading}/><Button title={loading?'A guardar…':'Guardar perfil'} onPress={saveProfile} disabled={loading}/></View><View style={st.card}><Menu label="As minhas candidaturas" icon="document-attach-outline" onPress={()=>setScreen('applications')}/><Menu label="Vagas guardadas" icon="bookmark-outline" onPress={()=>setScreen('saved-jobs')}/><Menu label="Definições" icon="settings-outline" onPress={()=>setScreen('settings')}/><Menu label="Planos e pagamentos" icon="card-outline" onPress={()=>setScreen('payments')}/><Menu label="Marketplace" icon="storefront-outline" onPress={()=>setScreen('marketplace')}/><Menu label="Modo empresa" icon="business-outline" onPress={()=>setScreen('company')}/><Menu label="Notificações" icon="notifications-outline" onPress={()=>setScreen('notifications')}/></View><Button title="Terminar sessão" secondary onPress={logout} icon="log-out-outline"/></>;
    return <Empty title="Área não encontrada" detail="Volta ao início para continuar." />;
  };

  return <SafeAreaView style={st.safe}><StatusBar barStyle="dark-content" backgroundColor="#fff"/>{screenHeader()}<ScrollView contentContainerStyle={st.content} keyboardShouldPersistTaps="handled" refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={BLUE}/>}>{body()}</ScrollView>{showTabs?<View style={st.bottom}>{tabItems.map(t=><Pressable key={t.id} onPress={()=>{setScreen(t.id);setSearch('');}} style={st.tab}><Ionicons name={t.icon as any} size={21} color={active===t.id?BLUE:MUTED}/><Text style={[st.tabText,active===t.id&&{color:BLUE}]}>{t.label}</Text></Pressable>)}</View>:null}</SafeAreaView>;
}

function Menu({label,icon,onPress}:any){return <Pressable onPress={onPress} style={st.menu}><Ionicons name={icon} size={20} color={BLUE}/><Text style={st.menuText}>{label}</Text><Ionicons name="chevron-forward" size={18} color={MUTED}/></Pressable>;}


function ExamComposer({jobs,busy,onCreate}:any) {
  const [title,setTitle]=useState('');
  const [description,setDescription]=useState('');
  const [duration,setDuration]=useState('30');
  const [passing,setPassing]=useState('60');
  const [attempts,setAttempts]=useState('1');
  const [jobId,setJobId]=useState('');
  const [questions,setQuestions]=useState<any[]>([{text:'',options:['',''],correct:0,expected:'',explanation:'',points:'1',kind:'choice'}]);
  const patchQuestion=(index:number,key:string,value:any)=>setQuestions(old=>old.map((q,i)=>i===index?{...q,[key]:value}:q));
  const patchOption=(index:number,optionIndex:number,value:string)=>setQuestions(old=>old.map((q,i)=>i===index?{...q,options:q.options.map((o:string,j:number)=>j===optionIndex?value:o)}:q));
  const addQuestion=()=>setQuestions(old=>old.length<100?[...old,{text:'',options:['',''],correct:0,expected:'',explanation:'',points:'1',kind:'choice'}]:old);
  const removeQuestion=(index:number)=>setQuestions(old=>old.length>1?old.filter((_,i)=>i!==index):old);
  const setKind=(index:number,kind:'choice'|'true_false'|'written')=> {
    const options=kind==='true_false'?['Verdadeiro','Falso']:kind==='choice'?['','']:[];
    setQuestions(old=>old.map((q,i)=>i===index?{...q,kind,options,correct:0}:q));
  };
  const submit=()=>{
    if(!title.trim()||title.trim().length<3||!jobId) return Alert.alert('Dados em falta','Introduz o título e associa o exame a uma vaga da tua empresa.');
    if(!questions.length||questions.length>100||questions.some(q=>!q.text.trim()||q.text.trim().length<3)) return Alert.alert('Revê o exame','Cada pergunta deve ter um enunciado com pelo menos 3 caracteres.');
    for(let i=0;i<questions.length;i++){
      const q=questions[i];
      if(q.kind!=='written' && (q.options.length<2||q.options.length>8||q.options.some((o:string)=>!o.trim()))) return Alert.alert('Opções incompletas','A pergunta '+(i+1)+' deve ter entre 2 e 8 opções preenchidas.');
      if(q.kind!=='written' && !q.options[q.correct]) return Alert.alert('Resposta correcta em falta','Selecciona a resposta correcta da pergunta '+(i+1)+'.');
      const points=Number(q.points);
      if(!Number.isFinite(points)||points<1||points>1000) return Alert.alert('Pontuação inválida','Define de 1 a 1000 pontos para a pergunta '+(i+1)+'.');
    }
    const minutes=Number(duration), score=Number(passing), max=Number(attempts);
    if(!Number.isInteger(minutes)||minutes<5||minutes>240||!Number.isFinite(score)||score<0||score>100||!Number.isInteger(max)||max<1||max>5) return Alert.alert('Valores inválidos','A duração deve ser 5–240 min, a nota 0–100% e as tentativas 1–5.');
    onCreate({title:title.trim(),description,durationMinutes:minutes,passingScore:score,maxAttempts:max,jobId,questions:questions.map(q=>({question_text:q.text.trim(),question_type:q.kind==='choice'?'multiple_choice':q.kind==='true_false'?'true_false':'short_answer',options:q.kind==='written'?[]:q.options,correct_answer:q.kind==='written'?(q.expected||''):q.options[q.correct],points:Number(q.points),explanation:q.explanation||''}))});
  };
  return <><Text style={st.title}>Criar exame de recrutamento</Text><Text style={st.description}>Cria uma avaliação associada a uma vaga. As respostas de escolha múltipla e verdadeiro/falso são corrigidas automaticamente; as respostas escritas ficam pendentes de revisão pela empresa.</Text><Field label="Título do exame" value={title} onChangeText={setTitle}/><Field label="Descrição" value={description} onChangeText={setDescription} multiline/><Text style={st.section}>Vaga associada (obrigatória)</Text>{jobs.map((j:any)=><Pressable key={j.id} onPress={()=>setJobId(j.id)} style={st.option}><Ionicons name={jobId===j.id?'radio-button-on':'radio-button-off'} color={BLUE} size={18}/><Text style={st.optionText}>{j.titulo}</Text></Pressable>)}{!jobs.length?<Empty title="Ainda não tens vagas activas" detail="Publica uma vaga antes de criares o exame de recrutamento."/>:null}<Field label="Duração (5–240 minutos)" value={duration} onChangeText={setDuration} keyboardType="number-pad"/><Field label="Nota mínima (%)" value={passing} onChangeText={setPassing} keyboardType="number-pad"/><Field label="Tentativas permitidas (1–5)" value={attempts} onChangeText={setAttempts} keyboardType="number-pad"/><Text style={st.section}>Perguntas ({questions.length}/100)</Text>{questions.map((q,i)=><View key={i} style={st.card}><View style={st.sectionRow}><Text style={st.cardTitle}>Pergunta {i+1}</Text><Pressable onPress={()=>removeQuestion(i)} disabled={questions.length===1}><Ionicons name="trash-outline" size={20} color={questions.length===1?MUTED:'#DC2626'}/></Pressable></View><Field label="Enunciado" value={q.text} onChangeText={(v:string)=>patchQuestion(i,'text',v)} multiline/><Text style={st.fieldLabel}>Tipo de pergunta</Text><View style={st.row}><Pressable onPress={()=>setKind(i,'choice')} style={[st.choice,q.kind==='choice'&&st.choiceOn]}><Text style={st.choiceText}>Escolha múltipla</Text></Pressable><Pressable onPress={()=>setKind(i,'true_false')} style={[st.choice,q.kind==='true_false'&&st.choiceOn]}><Text style={st.choiceText}>Verdadeiro/Falso</Text></Pressable><Pressable onPress={()=>setKind(i,'written')} style={[st.choice,q.kind==='written'&&st.choiceOn]}><Text style={st.choiceText}>Resposta escrita</Text></Pressable></View>{q.kind==='written'?<Field label="Resposta de referência (opcional)" value={q.expected} onChangeText={(v:string)=>patchQuestion(i,'expected',v)} multiline/>:q.kind==='true_false'?q.options.map((o:string,j:number)=><Pressable key={j} onPress={()=>patchQuestion(i,'correct',j)} style={st.option}><Ionicons name={q.correct===j?'radio-button-on':'radio-button-off'} color={BLUE} size={18}/><Text style={st.optionText}>{o} — definir como correcta</Text></Pressable>):q.options.map((o:string,j:number)=><View key={j}><Field label={'Opção '+(j+1)} value={o} onChangeText={(v:string)=>patchOption(i,j,v)}/><Pressable onPress={()=>patchQuestion(i,'correct',j)} style={st.option}><Ionicons name={q.correct===j?'radio-button-on':'radio-button-off'} color={BLUE} size={18}/><Text style={st.optionText}>Definir como resposta correcta</Text></Pressable></View>)}{q.kind==='choice'&&q.options.length<8?<Button title="Adicionar opção" secondary onPress={()=>patchQuestion(i,'options',[...q.options,''])}/>:null}<Field label="Pontos" value={q.points} onChangeText={(v:string)=>patchQuestion(i,'points',v)} keyboardType="decimal-pad"/><Field label="Explicação da resposta (opcional)" value={q.explanation} onChangeText={(v:string)=>patchQuestion(i,'explanation',v)} multiline/></View>)}<Button title="Adicionar pergunta" secondary onPress={addQuestion} disabled={questions.length>=100} icon="add"/><Button title={busy?'A guardar…':'Guardar exame como rascunho'} onPress={submit} disabled={busy || !jobs.length}/></>;
}

function CompanyScreen({userId,profile,onCreate,onCreateJob,exams=[],onCreateExam,onPublishExam,onCompanyCreated,onPickImage}:any){
  const [company,setCompany]=useState<any>(null),[jobs,setJobs]=useState<JobItem[]>([]),[apps,setApps]=useState<any[]>([]),[reviews,setReviews]=useState<any[]>([]),[reviewScores,setReviewScores]=useState<Record<string,string>>({}),[reviewNotes,setReviewNotes]=useState<Record<string,string>>({}),[busy,setBusy]=useState(true),[name,setName]=useState(profile.full_name),[industry,setIndustry]=useState(''),[description,setDescription]=useState(''),[phone,setPhone]=useState(profile.whatsapp || ''),[municipality,setMunicipality]=useState(profile.municipio || 'Ondjiva');
  const [nif,setNif]=useState(''),[email,setEmail]=useState(''),[website,setWebsite]=useState(''),[address,setAddress]=useState(''),[slogan,setSlogan]=useState(''),[services,setServices]=useState(''),[logoUrl,setLogoUrl]=useState(''),[coverUrl,setCoverUrl]=useState('');
  const load=useCallback(async()=>{try{const c=await api.getCompanyProfile(userId);setCompany(c);if(c){const [j,a,r]=await Promise.all([api.getMyJobs(userId),api.getCompanyApplications(userId),api.getCompanyExamReviews(exams.map((exam:any)=>exam.id))]);setJobs(j);setApps(a);setReviews(r);setName(c.name||profile.full_name);setIndustry(c.industry||c.setor||'');setDescription(c.descricao||'');setPhone(c.phone||c.whatsapp||'');setMunicipality(c.municipality||profile.municipio||'Ondjiva');setNif(c.nif||'');setEmail(c.email||'');setWebsite(c.website||'');setAddress(c.address||'');setSlogan(c.slogan||'');setServices(Array.isArray(c.services)?c.services.join(', '):'');setLogoUrl(c.logo_url||'');setCoverUrl(c.cover_url||'');}else{setJobs([]);setApps([]);setReviews([]);}}catch(e){console.warn(e);}finally{setBusy(false);}},[userId,exams,profile.full_name,profile.municipio]);
  useEffect(()=>{void load();},[load]);
  const save=async()=>{if(!name.trim()||!industry.trim())return Alert.alert('Dados em falta','Indica o nome e o sector da empresa.');setBusy(true);try{const payload={name,industry,description,phone,municipality,nif,email,website,address,slogan,services:services.split(',').map(v=>v.trim()).filter(Boolean),logo_url:logoUrl||null,cover_url:coverUrl||null};if(company){await api.updateCompanyProfile(userId,payload);}else{await api.createCompany(userId,profile,payload);await onCompanyCreated?.();}await load();Alert.alert(company?'Perfil actualizado':'Empresa criada',company?'As informações foram actualizadas.':'O perfil da empresa foi guardado.');}catch(e:any){Alert.alert('Erro',e?.message || 'Não foi possível guardar a empresa.');}finally{setBusy(false);}};
  const changeStatus=async(id:string,status:string)=>{try{await api.updateApplicationStatus(id,status);await load();Alert.alert('Candidatura actualizada','O estado foi actualizado.');}catch(e:any){Alert.alert('Erro',e?.message || 'Não foi possível actualizar a candidatura.');}};
  const changeJobStatus=async(id:string,status:'active'|'paused'|'closed')=>{try{await api.updateCompanyJobStatus(id,userId,status);await load();Alert.alert('Vaga actualizada',status==='active'?'A vaga voltou a estar activa.':status==='paused'?'A vaga foi pausada.':'A vaga foi encerrada.');}catch(e:any){Alert.alert('Erro',e?.message || 'Não foi possível actualizar a vaga.');}};
  if(busy)return <View style={st.card}><ActivityIndicator color={BLUE}/></View>;
  return <><Text style={st.title}>Modo empresa</Text><Text style={st.muted}>Gere a organização, oportunidades e candidaturas.</Text><View style={st.card}><Text style={st.section}>{company?'Editar perfil da empresa':'Configurar empresa'}</Text>{coverUrl?<Image source={{uri:coverUrl}} style={{width:'100%',height:120,borderRadius:12,marginBottom:10}}/>:null}<Button title="Adicionar/alterar capa" secondary onPress={async()=>{const url=await onPickImage?.('company-cover');if(url)setCoverUrl(url);}}/><View style={st.row}>{logoUrl?<Image source={{uri:logoUrl}} style={{width:62,height:62,borderRadius:14}}/>:null}<Button title="Logótipo da empresa" secondary onPress={async()=>{const url=await onPickImage?.('company-logo');if(url)setLogoUrl(url);}}/></View><Field label="Nome da empresa" value={name} onChangeText={setName}/><Field label="Sector" value={industry} onChangeText={setIndustry}/><Field label="Descrição" value={description} onChangeText={setDescription} multiline/><Field label="NIF" value={nif} onChangeText={setNif}/><Field label="Email empresarial" value={email} onChangeText={setEmail} keyboardType="email-address"/><Field label="Website" value={website} onChangeText={setWebsite} keyboardType="url"/><Field label="Endereço" value={address} onChangeText={setAddress}/><Field label="Telefone / WhatsApp" value={phone} onChangeText={setPhone}/><Field label="Município" value={municipality} onChangeText={setMunicipality}/><Field label="Slogan" value={slogan} onChangeText={setSlogan}/><Field label="Serviços (separados por vírgulas)" value={services} onChangeText={setServices}/><Button title={company?'Guardar alterações':'Guardar empresa'} onPress={save} disabled={busy}/></View><View style={st.row}><Button title="Publicar nova vaga" onPress={onCreateJob} icon="add"/><Button title="Criar exame" secondary onPress={onCreateExam} icon="document-text-outline"/></View><Text style={st.section}>Os meus exames</Text>{exams.map((exam:any)=><View key={exam.id} style={st.card}><Text style={st.cardTitle}>{exam.title}</Text><Text style={st.meta}>{exam.duration_minutes} min · Nota mínima {exam.passing_score}% · {exam.status==='published'?'Publicado':'Rascunho'}</Text>{exam.status!=='published'?<Button title="Publicar exame" onPress={()=>onPublishExam(exam.id)}/>:null}</View>)}{!exams.length?<Text style={st.muted}>Ainda não criaste exames para os teus processos de recrutamento.</Text>:null}<Text style={st.section}>Respostas escritas por avaliar</Text>{reviews.map((attempt:any)=><View key={attempt.id} style={st.card}><Text style={st.cardTitle}>{attempt.candidate?.full_name || 'Candidato'}</Text><Text style={st.meta}>Submetido: {attempt.submitted_at ? new Date(attempt.submitted_at).toLocaleString('pt-AO') : 'Data indisponível'}</Text>{attempt.questions.map((question:any,index:number)=><View key={question.id} style={{borderTopWidth:1,borderTopColor:'#EEF2F7',paddingTop:10,marginTop:10}}><Text style={st.questionNumber}>RESPOSTA {index+1} · {question.points} ponto(s)</Text><Text style={st.question}>{question.question_text}</Text><Text style={st.fieldLabel}>Resposta do candidato</Text><Text style={st.description}>{String(attempt.answers?.[question.id] ?? 'Sem resposta')}</Text><Field label={'Pontuação (0–'+question.points+')'} value={reviewScores[attempt.id+':'+question.id] ?? String(attempt.manual_scores?.[question.id] ?? '')} onChangeText={(value:string)=>setReviewScores(old=>({...old,[attempt.id+':'+question.id]:value}))} keyboardType="decimal-pad"/></View>)}<Field label="Observação da avaliação (opcional)" value={reviewNotes[attempt.id] || ''} onChangeText={(value:string)=>setReviewNotes(old=>({...old,[attempt.id]:value}))} multiline/><Button title="Publicar resultado final" onPress={async()=>{const scores:Record<string,number>={};for(const question of attempt.questions){const raw=reviewScores[attempt.id+':'+question.id] ?? String(attempt.manual_scores?.[question.id] ?? '');if(!raw.trim())return Alert.alert('Avaliação incompleta','Atribui uma pontuação a todas as respostas escritas.');const score=Number(raw.replace(',','.'));if(!Number.isFinite(score)||score<0||score>Number(question.points))return Alert.alert('Pontuação inválida','Confirma os pontos atribuídos a cada resposta.');scores[question.id]=score;}try{await api.reviewCompanyExamAttempt(attempt.id,scores,reviewNotes[attempt.id]||'');await load();Alert.alert('Resultado publicado','A nota final foi calculada e enviada ao candidato.');}catch(e:any){Alert.alert('Não foi possível avaliar',e?.message||'Verifica as permissões e tenta novamente.');}}}/></View>)}{!reviews.length?<Text style={st.muted}>Não existem respostas escritas pendentes de avaliação.</Text>:null}<Text style={st.section}>As minhas vagas</Text>{jobs.map(j=><View key={j.id} style={st.card}><Text style={st.cardTitle}>{j.titulo || j.title}</Text><Text style={st.meta}>{j.municipio || j.location} · {j.status}</Text><View style={st.row}>{j.status==='active'?<Pressable style={st.statusAction} onPress={()=>changeJobStatus(j.id,'paused')}><Text style={st.statusActionText}>Pausar</Text></Pressable>:j.status==='paused'?<Pressable style={st.statusAction} onPress={()=>changeJobStatus(j.id,'active')}><Text style={st.statusActionText}>Reactivar</Text></Pressable>:null}{j.status!=='closed'?<Pressable style={st.statusAction} onPress={()=>Alert.alert('Encerrar vaga?','A vaga deixará de aparecer nas oportunidades activas.',[{text:'Cancelar',style:'cancel'},{text:'Encerrar',style:'destructive',onPress:()=>changeJobStatus(j.id,'closed')}])}><Text style={st.statusActionText}>Encerrar</Text></Pressable>:null}</View></View>)}{!jobs.length?<Empty title="Ainda sem vagas" detail="As vagas publicadas pela empresa aparecerão aqui."/>:null}<Text style={st.section}>Candidaturas recebidas</Text>{apps.map(a=><View key={a.id} style={st.card}><Text style={st.cardTitle}>{a.candidate?.full_name || 'Candidato'}</Text><Text style={st.meta}>Vaga: {a.job?.titulo || a.job_id}</Text><Text style={st.meta}>Estado: {a.status}</Text>{a.candidate?.profession?<Text style={st.meta}>Profissão: {a.candidate.profession}</Text>:null}{a.candidate?.whatsapp?<Text style={st.meta}>WhatsApp: {a.candidate.whatsapp}</Text>:null}<View style={st.row}><Pressable style={st.statusAction} onPress={()=>changeStatus(a.id,'Em análise')}><Text style={st.statusActionText}>Em análise</Text></Pressable><Pressable style={st.statusAction} onPress={()=>changeStatus(a.id,'Seleccionada para exame')}><Text style={st.statusActionText}>Seleccionar</Text></Pressable><Pressable style={st.statusAction} onPress={()=>changeStatus(a.id,'Rejeitada')}><Text style={st.statusActionText}>Rejeitar</Text></Pressable></View></View>)}{!apps.length?<Empty title="Sem candidaturas recebidas" detail="As candidaturas às tuas vagas aparecerão aqui." icon="people-outline"/>:null}</>;
}

const st=StyleSheet.create({
 safe:{flex:1,backgroundColor:BG},center:{flex:1,alignItems:'center',justifyContent:'center',gap:12,backgroundColor:'#fff'},content:{padding:16,paddingBottom:24},
 header:{height:65,backgroundColor:'#fff',paddingHorizontal:16,flexDirection:'row',alignItems:'center',gap:10,borderBottomWidth:1,borderBottomColor:'#E8EDF4'},logo:{width:40,height:40,borderRadius:12,backgroundColor:BLUE,alignItems:'center',justifyContent:'center'},logoText:{fontSize:24,fontWeight:'900',color:'#fff'},headerTitle:{fontSize:17,fontWeight:'900',color:INK},headerSub:{fontSize:10,color:MUTED,marginTop:2},headerAction:{width:39,height:39,borderRadius:20,backgroundColor:'#EFF6FF',alignItems:'center',justifyContent:'center'},back:{width:32,justifyContent:'center'},
 hero:{backgroundColor:BLUE,borderRadius:21,padding:20,marginBottom:18},eyebrow:{fontSize:10,fontWeight:'900',letterSpacing:1,color:'#DCEAFF',marginBottom:9},heroTitle:{fontSize:26,lineHeight:32,fontWeight:'900',color:'#fff'},heroText:{fontSize:13,lineHeight:20,color:'#EAF2FF',marginVertical:12},welcome:{fontSize:20,fontWeight:'900',color:INK,marginBottom:3},stats:{flexDirection:'row',gap:8,marginVertical:17},stat:{flex:1,backgroundColor:'#fff',borderWidth:1,borderColor:'#E6ECF4',borderRadius:13,padding:11},statNumber:{fontSize:20,fontWeight:'900',color:BLUE},statLabel:{fontSize:10,color:MUTED,marginTop:3},section:{fontSize:17,fontWeight:'900',color:INK,marginTop:13,marginBottom:10},sectionRow:{flexDirection:'row',justifyContent:'space-between',alignItems:'center'},link:{fontSize:12,fontWeight:'900',color:BLUE},quickGrid:{flexDirection:'row',flexWrap:'wrap',gap:8,marginBottom:10},quick:{width:'48%',flexGrow:1,backgroundColor:'#fff',borderWidth:1,borderColor:'#E6ECF4',borderRadius:13,padding:13,flexDirection:'row',alignItems:'center',gap:9},quickText:{fontSize:12,fontWeight:'800',color:INK},
 card:{backgroundColor:'#fff',borderRadius:15,borderWidth:1,borderColor:'#E6ECF4',padding:15,marginBottom:10},row:{flexDirection:'row',alignItems:'center',gap:10,marginBottom:9},mark:{width:42,height:42,borderRadius:12,backgroundColor:'#EFF6FF',alignItems:'center',justifyContent:'center',marginBottom:8},cardTitle:{fontSize:15,fontWeight:'900',color:INK},muted:{fontSize:11,color:MUTED,marginTop:3},meta:{fontSize:11,color:MUTED,marginTop:7},salary:{fontSize:14,fontWeight:'900',color:'#0F766E',marginTop:8},description:{fontSize:12,lineHeight:19,color:'#475569',marginTop:8},search:{height:47,backgroundColor:'#fff',borderRadius:12,borderWidth:1,borderColor:'#DCE4EF',paddingHorizontal:12,flexDirection:'row',alignItems:'center',gap:8,marginBottom:12},searchInput:{flex:1,color:INK,fontSize:13},
 button:{minHeight:45,backgroundColor:BLUE,borderRadius:11,alignItems:'center',justifyContent:'center',flexDirection:'row',gap:8,paddingHorizontal:14,marginTop:9},buttonText:{fontSize:13,fontWeight:'900',color:'#fff'},buttonSecondary:{backgroundColor:'#EFF6FF',borderWidth:1,borderColor:'#CFE1FF'},buttonTextSecondary:{color:BLUE},
 fieldWrap:{marginBottom:11},fieldLabel:{fontSize:12,fontWeight:'800',color:'#334155',marginBottom:5},input:{minHeight:45,borderWidth:1,borderColor:'#DCE4EF',backgroundColor:'#fff',borderRadius:10,paddingHorizontal:11,color:INK,fontSize:13},multiline:{minHeight:85,paddingTop:10},
 empty:{backgroundColor:'#fff',borderWidth:1,borderColor:'#E6ECF4',borderStyle:'dashed',borderRadius:15,padding:22,alignItems:'center',marginVertical:12},emptyTitle:{fontSize:14,fontWeight:'900',color:INK,marginTop:8},emptyText:{fontSize:12,lineHeight:18,color:MUTED,textAlign:'center',marginTop:5},
 title:{fontSize:23,fontWeight:'900',color:INK,marginBottom:5},status:{alignSelf:'flex-start',backgroundColor:'#EFF6FF',color:BLUE,borderRadius:20,overflow:'hidden',paddingHorizontal:10,paddingVertical:5,fontSize:11,fontWeight:'800',marginVertical:8},questionNumber:{fontSize:10,fontWeight:'900',letterSpacing:1,color:BLUE,marginBottom:8},question:{fontSize:15,fontWeight:'800',color:INK,lineHeight:22,marginBottom:12},option:{flexDirection:'row',alignItems:'center',gap:9,padding:12,borderWidth:1,borderColor:'#E6ECF4',borderRadius:10,marginBottom:8},optionOn:{borderColor:BLUE,backgroundColor:'#EFF6FF'},optionText:{fontSize:13,color:INK,flex:1},unread:{borderColor:'#93C5FD',backgroundColor:'#F8FBFF'},
 profile:{alignItems:'center',backgroundColor:'#fff',borderWidth:1,borderColor:'#E6ECF4',borderRadius:16,padding:18,marginBottom:12},avatar:{width:65,height:65,borderRadius:33,backgroundColor:'#DBEAFE',alignItems:'center',justifyContent:'center',marginBottom:9},avatarText:{fontSize:27,fontWeight:'900',color:BLUE},role:{fontSize:11,fontWeight:'900',color:BLUE,marginTop:6},menu:{minHeight:48,flexDirection:'row',alignItems:'center',gap:10,borderBottomWidth:1,borderBottomColor:'#F0F3F7'},menuText:{flex:1,fontSize:13,fontWeight:'800',color:INK},statusAction:{borderWidth:1,borderColor:'#CFE1FF',backgroundColor:'#EFF6FF',paddingHorizontal:9,paddingVertical:8,borderRadius:9,marginTop:9},statusActionText:{fontSize:10,fontWeight:'800',color:BLUE},
 bottom:{height:65,backgroundColor:'#fff',borderTopWidth:1,borderTopColor:'#E6ECF4',flexDirection:'row',alignItems:'center',justifyContent:'space-around'},tab:{flex:1,alignItems:'center',justifyContent:'center',gap:3},tabText:{fontSize:10,fontWeight:'700',color:MUTED},
 authPage:{flexGrow:1,alignItems:'center',justifyContent:'center',padding:20},authLogo:{width:58,height:58,borderRadius:18,backgroundColor:BLUE,alignItems:'center',justifyContent:'center'},brand:{fontSize:23,fontWeight:'900',color:INK,marginTop:10},authSub:{fontSize:13,color:MUTED,marginTop:3,marginBottom:20},authCard:{width:'100%',maxWidth:440,backgroundColor:'#fff',borderWidth:1,borderColor:'#E6ECF4',borderRadius:18,padding:18},authLink:{fontSize:12,fontWeight:'800',color:BLUE,textAlign:'center',marginTop:13},legal:{fontSize:10,color:MUTED,textAlign:'center',marginTop:15},choice:{flex:1,borderWidth:1,borderColor:'#DCE4EF',borderRadius:10,padding:10,alignItems:'center'},choiceOn:{borderColor:BLUE,backgroundColor:'#EFF6FF'},choiceText:{fontSize:12,fontWeight:'800',color:BLUE}
});
