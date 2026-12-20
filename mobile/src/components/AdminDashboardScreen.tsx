import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '../lib/supabase';

const BLUE='#1877F2', INK='#172B4D', MUTED='#64748B';
type Snapshot={profiles:number;companies:number;jobs:number;applications:number;products:number;posts:number};
type RequestRow={id:string;plan_name:string;amount:number;currency:string;user_id:string;submitted_at:string;transaction_reference:string};

export default function AdminDashboardScreen(){
 const [allowed,setAllowed]=useState<boolean|null>(null),[busy,setBusy]=useState(true),[snapshot,setSnapshot]=useState<Snapshot|null>(null);
 const [users,setUsers]=useState<any[]>([]),[requests,setRequests]=useState<RequestRow[]>([]),[posts,setPosts]=useState<any[]>([]),[companies,setCompanies]=useState<any[]>([]),[section,setSection]=useState<'overview'|'users'|'payments'|'posts'|'companies'>('overview'),[userFilter,setUserFilter]=useState<'todos'|'candidato'|'empresa'>('todos');
 const load=useCallback(async()=>{
  setBusy(true);
  try{
   const {data:permission,error:permissionError}=await supabase.rpc('is_cunene_admin');
   if(permissionError) throw permissionError;
   const ok=permission===true; setAllowed(ok);
   if(!ok){setSnapshot(null);setUsers([]);setRequests([]);return;}
   const [profiles,companies,jobs,applications,products,posts,people,pending]=await Promise.all([
    supabase.from('profiles').select('id',{count:'exact',head:true}),
    supabase.from('companies').select('id',{count:'exact',head:true}),
    supabase.from('jobs').select('id',{count:'exact',head:true}),
    supabase.from('applications').select('id',{count:'exact',head:true}),
    supabase.from('marketplace').select('id',{count:'exact',head:true}),
    supabase.from('community_posts').select('id',{count:'exact',head:true}),
    supabase.from('profiles').select('id,full_name,role,municipio,created_at').order('created_at',{ascending:false}).limit(50),
    supabase.from('marketplace_plan_requests').select('id,plan_name,amount,currency,user_id,submitted_at,transaction_reference').eq('status','pending').order('submitted_at',{ascending:true}).limit(30)
   ]);
   for(const item of [profiles,companies,jobs,applications,products,posts,people,pending]) if(item.error) throw item.error;
   setSnapshot({profiles:profiles.count||0,companies:companies.count||0,jobs:jobs.count||0,applications:applications.count||0,products:products.count||0,posts:posts.count||0});
   setUsers(people.data||[]);setRequests(pending.data||[]);
   const {data:community,error:communityError}=await supabase.from('community_posts').select('id,author_name,content,is_pinned').order('created_at',{ascending:false}).limit(50);if(communityError)throw communityError;setPosts(community||[]);
   const {data:featuredCompanies,error:featuredError}=await supabase.from('companies').select('id,name,industry,logo_url,is_featured').order('created_at',{ascending:false}).limit(100);if(featuredError)throw featuredError;setCompanies(featuredCompanies||[]);
  }catch(error:any){Alert.alert('Painel de administração',error?.message||'Não foi possível carregar os dados.');}
  finally{setBusy(false);}
 },[]);
 useEffect(()=>{void load();},[load]);
 const review=async(item:RequestRow,approve:boolean)=>{
  Alert.alert(approve?'Aprovar pagamento':'Rejeitar pagamento',approve?'Confirmas a aprovação deste pedido?':'Confirmas a rejeição deste pedido?',[
   {text:'Cancelar',style:'cancel'},
   {text:approve?'Aprovar':'Rejeitar',style:approve?'default':'destructive',onPress:async()=>{
    setBusy(true);
    try{const {error}=await supabase.rpc('admin_review_marketplace_request',{p_request_id:item.id,p_approve:approve,p_admin_note:approve?'Pagamento validado no painel administrativo':'Pedido rejeitado após análise'});if(error)throw error;await load();Alert.alert('Pedido actualizado',approve?'O pagamento foi aprovado.':'O pedido foi rejeitado.');}
    catch(error:any){setBusy(false);Alert.alert('Não foi possível actualizar',error?.message||'Verifica as permissões e tenta novamente.');}
   }}
  ]);
 };
 if(busy&&allowed===null)return <View style={{padding:30,alignItems:'center'}}><ActivityIndicator color={BLUE}/><Text style={{color:MUTED,marginTop:8}}>A validar acesso administrativo…</Text></View>;
 if(allowed!==true)return <View style={{backgroundColor:'#fff',borderRadius:16,padding:22,alignItems:'center'}}><Ionicons name="shield-checkmark-outline" size={34} color={BLUE}/><Text style={{fontSize:17,fontWeight:'900',color:INK,marginTop:10}}>Acesso restrito</Text><Text style={{fontSize:12,color:MUTED,textAlign:'center',marginTop:6}}>Esta área só pode ser aberta por uma conta reconhecida pelo controlo administrativo do servidor.</Text><Pressable onPress={load} style={{marginTop:14,padding:12,backgroundColor:'#EFF6FF',borderRadius:10}}><Text style={{color:BLUE,fontWeight:'800'}}>Tentar novamente</Text></Pressable></View>;
 const metric=(label:string,value:number,icon:any)=><View key={label} style={{width:'48%',backgroundColor:'#fff',borderRadius:14,borderWidth:1,borderColor:'#E6ECF4',padding:13,marginBottom:9}}><Ionicons name={icon} color={BLUE} size={19}/><Text style={{fontSize:22,fontWeight:'900',color:INK,marginTop:8}}>{value}</Text><Text style={{fontSize:11,color:MUTED}}>{label}</Text></View>;
 const tab=(key:'overview'|'users'|'payments'|'posts'|'companies',label:string)=><Pressable key={key} onPress={()=>setSection(key)} style={{paddingHorizontal:12,paddingVertical:10,borderRadius:10,backgroundColor:section===key?BLUE:'#EFF6FF'}}><Text style={{fontSize:12,fontWeight:'800',color:section===key?'#fff':BLUE}}>{label}</Text></Pressable>;
 return <ScrollView contentContainerStyle={{paddingBottom:20}}>
  <View style={{backgroundColor:BLUE,borderRadius:17,padding:17,marginBottom:14}}><Text style={{color:'#DCEAFF',fontSize:10,fontWeight:'900',letterSpacing:1}}>CUNENEVAGAS · ADMINISTRAÇÃO</Text><Text style={{color:'#fff',fontSize:22,fontWeight:'900',marginTop:6}}>Centro de controlo</Text><Text style={{color:'#EAF2FF',fontSize:12,marginTop:5}}>Indicadores e operações reais da plataforma.</Text></View>
  <View style={{flexDirection:'row',flexWrap:'wrap',gap:7,marginBottom:13}}>{tab('overview','Visão geral')}{tab('users','Utilizadores')}{tab('payments','Pagamentos')}{tab('posts','Publicações')}{tab('companies','Empresas')}</View>
  {section==='overview'&&snapshot?<View style={{flexDirection:'row',flexWrap:'wrap',justifyContent:'space-between'}}>{metric('Contas registadas',snapshot.profiles,'people-outline')}{metric('Lojas e empresas',snapshot.companies,'business-outline')}{metric('Vagas publicadas',snapshot.jobs,'briefcase-outline')}{metric('Candidaturas',snapshot.applications,'document-text-outline')}{metric('Produtos',snapshot.products,'cube-outline')}{metric('Publicações',snapshot.posts,'newspaper-outline')}</View>:null}
  {section==='users'?<><Text style={{fontSize:16,fontWeight:'900',color:INK,marginBottom:9}}>Painel de candidatos e empresas</Text><View style={{flexDirection:'row',gap:7,marginBottom:10}}>{[['todos','Todas'],['candidato','Candidatos'],['empresa','Empresas']].map(([value,label])=><Pressable key={value} onPress={()=>setUserFilter(value as any)} style={{paddingHorizontal:11,paddingVertical:9,borderRadius:9,backgroundColor:userFilter===value?BLUE:'#EFF6FF'}}><Text style={{fontSize:11,fontWeight:'800',color:userFilter===value?'#fff':BLUE}}>{label}</Text></Pressable>)}</View><Text style={{fontSize:11,color:MUTED,marginBottom:8}}>{users.filter(person=>userFilter==='todos'||person.role===userFilter).length} conta(s)</Text>{users.filter(person=>userFilter==='todos'||person.role===userFilter).map(person=><View key={person.id} style={{backgroundColor:'#fff',borderRadius:12,padding:13,marginBottom:8,borderWidth:1,borderColor:'#E6ECF4'}}><Text style={{fontSize:13,fontWeight:'900',color:INK}}>{person.full_name||'Utilizador'}</Text><Text style={{fontSize:11,color:MUTED,marginTop:4}}>{person.role==='empresa'?'Conta de empresa':'Candidato'} · {person.municipio||'Angola'}</Text><Text style={{fontSize:10,color:MUTED,marginTop:3}}>{person.created_at?new Date(person.created_at).toLocaleDateString('pt-AO'):'Data não disponível'}</Text></View>)}</>:null}
  {section==='companies'?<><Text style={{fontSize:16,fontWeight:'900',color:INK,marginBottom:9}}>Empresas em destaque</Text>{companies.map(company=><View key={company.id} style={{backgroundColor:'#fff',borderRadius:12,padding:13,marginBottom:9,borderWidth:1,borderColor:company.is_featured?'#1877F2':'#E6ECF4'}}><Text style={{fontSize:13,fontWeight:'900',color:INK}}>{company.name||'Empresa'}</Text><Text style={{fontSize:11,color:MUTED,marginTop:4}}>{company.industry||'Organização'}</Text><Pressable onPress={async()=>{setBusy(true);try{const {data,error}=await supabase.rpc('admin_set_company_featured',{p_company_id:company.id,p_featured:!company.is_featured});if(error)throw error;if(data!==true)throw new Error('Empresa não encontrada.');await load();}catch(error:any){setBusy(false);Alert.alert('Não foi possível actualizar',error?.message||'Verifica as permissões.');}}} style={{marginTop:10,alignSelf:'flex-start',paddingHorizontal:12,paddingVertical:9,borderRadius:9,backgroundColor:company.is_featured?'#FFF1F2':'#EFF6FF'}}><Text style={{fontSize:11,fontWeight:'800',color:company.is_featured?'#BE123C':BLUE}}>{company.is_featured?'Remover dos destaques':'Destacar empresa'}</Text></Pressable></View>)}{!companies.length?<Text style={{color:MUTED,fontSize:12}}>Ainda não existem empresas.</Text>:null}</>:null}
  {section==='posts'?<><Text style={{fontSize:16,fontWeight:'900',color:INK,marginBottom:9}}>Publicações da comunidade</Text>{posts.map(post=><View key={post.id} style={{backgroundColor:'#fff',borderRadius:12,padding:13,marginBottom:9,borderWidth:1,borderColor:post.is_pinned?'#1877F2':'#E6ECF4'}}><Text style={{fontSize:13,fontWeight:'900',color:INK}}>{post.author_name||'Membro'}</Text><Text style={{fontSize:12,color:MUTED,marginTop:5}} numberOfLines={3}>{post.content}</Text><Pressable onPress={async()=>{setBusy(true);try{const {data,error}=await supabase.rpc('admin_set_community_post_pinned',{p_post_id:post.id,p_pinned:!post.is_pinned});if(error)throw error;if(data!==true)throw new Error('Publicação não encontrada.');await load();}catch(error:any){setBusy(false);Alert.alert('Não foi possível actualizar',error?.message||'Verifica as permissões.');}}} style={{marginTop:10,alignSelf:'flex-start',paddingHorizontal:12,paddingVertical:9,borderRadius:9,backgroundColor:post.is_pinned?'#FFF1F2':'#EFF6FF'}}><Text style={{fontSize:11,fontWeight:'800',color:post.is_pinned?'#BE123C':BLUE}}>{post.is_pinned?'Desafixar publicação':'Fixar no topo do feed'}</Text></Pressable></View>)}{!posts.length?<Text style={{color:MUTED,fontSize:12}}>Ainda não existem publicações.</Text>:null}</>:null}
  {section==='payments'?<><Text style={{fontSize:16,fontWeight:'900',color:INK,marginBottom:9}}>Pedidos de pagamento pendentes ({requests.length})</Text>{requests.map(item=><View key={item.id} style={{backgroundColor:'#fff',borderRadius:12,padding:13,marginBottom:9,borderWidth:1,borderColor:'#E6ECF4'}}><Text style={{fontSize:14,fontWeight:'900',color:INK}}>{item.plan_name}</Text><Text style={{fontSize:12,color:BLUE,fontWeight:'900',marginTop:4}}>{Number(item.amount||0).toLocaleString('pt-AO')} {item.currency||'AOA'}</Text><Text style={{fontSize:10,color:MUTED,marginTop:4}}>Referência: {item.transaction_reference||'Não indicada'}</Text><View style={{flexDirection:'row',gap:8,marginTop:10}}><Pressable onPress={()=>review(item,true)} style={{backgroundColor:BLUE,borderRadius:9,padding:10}}><Text style={{color:'#fff',fontSize:11,fontWeight:'800'}}>Aprovar</Text></Pressable><Pressable onPress={()=>review(item,false)} style={{backgroundColor:'#FFF1F2',borderRadius:9,padding:10}}><Text style={{color:'#BE123C',fontSize:11,fontWeight:'800'}}>Rejeitar</Text></Pressable></View></View>)}{!requests.length?<Text style={{color:MUTED,fontSize:12}}>Não existem pedidos pendentes.</Text>:null}</>:null}
  <Pressable onPress={load} style={{marginTop:8,alignSelf:'flex-start',padding:11,backgroundColor:'#EFF6FF',borderRadius:10,flexDirection:'row',gap:7}}><Ionicons name="refresh" color={BLUE} size={16}/><Text style={{color:BLUE,fontWeight:'800',fontSize:12}}>Actualizar dados</Text></Pressable>
 </ScrollView>;
}
