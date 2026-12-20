import React, {useCallback,useEffect,useState} from 'react';
import {ActivityIndicator,Alert,Pressable,ScrollView,Text,TextInput,View} from 'react-native';
import {Ionicons} from '@expo/vector-icons';
import * as api from '../lib/api';
import {supabase} from '../lib/supabase';

const BLUE='#1877F2',INK='#172B4D',MUTED='#64748B';
type Row={id:string;title:string;type:'company'|'job'|'product'|'exam'|'post';pinned?:boolean;until?:string|null;status?:string};
export default function AdminOperationsScreen(){
 const [section,setSection]=useState<'approvals'|'pins'|'broadcast'>('approvals');
 const [busy,setBusy]=useState(true),[allowed,setAllowed]=useState(false);
 const [pending,setPending]=useState<Row[]>([]),[pinRows,setPinRows]=useState<Row[]>([]);
 const [title,setTitle]=useState(''),[message,setMessage]=useState(''),[sending,setSending]=useState(false);
 const load=useCallback(async()=>{
  setBusy(true);
  try{
   const ok=await api.isCuneneAdmin();setAllowed(ok);
   if(!ok){setPending([]);setPinRows([]);return;}
   const [companies,jobs,products,exams,posts]=await Promise.all([
    supabase.from('companies').select('id,name,business_type,industry,created_at,approval_status,is_featured,featured_until').order('created_at',{ascending:false}).limit(100),
    supabase.from('jobs').select('id,titulo,approval_status,status,is_pinned,pinned_until,created_at').order('created_at',{ascending:false}).limit(100),
    supabase.from('marketplace').select('id,titulo,approval_status,status,is_pinned,pinned_until,created_at').order('created_at',{ascending:false}).limit(100),
    supabase.from('recruitment_exams').select('id,title,approval_status,status,created_at').order('created_at',{ascending:false}).limit(100),
    supabase.from('community_posts').select('id,author_name,content,is_pinned,pinned_until,created_at').order('created_at',{ascending:false}).limit(100)
   ]);
   for(const q of [companies,jobs,products,exams,posts])if(q.error)throw q.error;
   setPending([
    ...(companies.data||[]).filter((r:any)=>r.approval_status==='pending_review').map((r:any)=>({id:r.id,title:r.name||'Loja / empresa',type:'company' as const,status:r.approval_status})),
    ...(jobs.data||[]).filter((r:any)=>r.approval_status==='pending_review').map((r:any)=>({id:r.id,title:r.titulo||'Vaga',type:'job' as const,status:r.approval_status})),
    ...(products.data||[]).filter((r:any)=>r.approval_status==='pending_review').map((r:any)=>({id:r.id,title:r.titulo||'Produto',type:'product' as const,status:r.approval_status})),
    ...(exams.data||[]).filter((r:any)=>r.approval_status==='pending_review'&&r.status==='pending_review').map((r:any)=>({id:r.id,title:r.title||'Teste',type:'exam' as const,status:r.approval_status}))
   ]);
   setPinRows([
    ...(companies.data||[]).filter((r:any)=>r.approval_status==='approved').map((r:any)=>({id:r.id,title:r.name||'Empresa',type:'company' as const,pinned:!!r.is_featured,until:r.featured_until})),
    ...(jobs.data||[]).filter((r:any)=>r.approval_status==='approved').map((r:any)=>({id:r.id,title:r.titulo||'Vaga',type:'job' as const,pinned:!!r.is_pinned,until:r.pinned_until})),
    ...(products.data||[]).filter((r:any)=>r.approval_status==='approved').map((r:any)=>({id:r.id,title:r.titulo||'Produto',type:'product' as const,pinned:!!r.is_pinned,until:r.pinned_until})),
    ...(posts.data||[]).map((r:any)=>({id:r.id,title:(r.author_name||'Publicação')+' — '+String(r.content||'').slice(0,70),type:'post' as const,pinned:!!r.is_pinned,until:r.pinned_until}))
   ]);
  }catch(e:any){Alert.alert('Administração',e?.message||'Não foi possível carregar os pedidos.');}
  finally{setBusy(false);}
 },[]);
 useEffect(()=>{void load();},[load]);
 const review=async(row:Row,approve:boolean)=>{
  try{setBusy(true);await api.reviewPlatformContent(row.type as any,row.id,approve,approve?'Aprovado pelo administrador':'Não aprovado após revisão');await load();Alert.alert(approve?'Conteúdo aprovado':'Conteúdo recusado',approve?'O conteúdo já pode ser apresentado na plataforma.':'O autor será notificado da decisão.');}
  catch(e:any){setBusy(false);Alert.alert('Não foi possível concluir',e?.message||'Verifica as permissões.');}
 };
 const pin=async(row:Row,days:number|null)=>{
  try{setBusy(true);await api.setContentPinned(row.type as any,row.id,days!==null,days||30);await load();Alert.alert(days===null?'Destaque removido':'Destaque actualizado',days===null?'O conteúdo foi desafixado.':'O conteúdo ficará fixado durante '+days+' dias.');}
  catch(e:any){setBusy(false);Alert.alert('Não foi possível fixar',e?.message||'Verifica as permissões.');}
 };
 const broadcast=async()=>{
  if(title.trim().length<3||message.trim().length<3)return Alert.alert('Mensagem incompleta','Preenche o título e a mensagem.');
  Alert.alert('Enviar para todos?','A mensagem será enviada para a caixa de notificações de todos os utilizadores registados.',[
   {text:'Cancelar',style:'cancel'},
   {text:'Enviar',onPress:async()=>{setSending(true);try{const count=await api.sendBroadcastNotification(title,message);setTitle('');setMessage('');Alert.alert('Notificação enviada','Mensagem entregue a '+count+' utilizador(es).');}catch(e:any){Alert.alert('Falha no envio',e?.message||'Não foi possível enviar.');}finally{setSending(false);}}}
  ]);
 };
 const tab=(key:'approvals'|'pins'|'broadcast',label:string,icon:any)=><Pressable key={key} onPress={()=>setSection(key)} style={{flex:1,minHeight:44,borderRadius:11,backgroundColor:section===key?BLUE:'#EFF6FF',alignItems:'center',justifyContent:'center',flexDirection:'row',gap:6}}><Ionicons name={icon} size={18} color={section===key?'#fff':BLUE}/><Text style={{fontSize:11,fontWeight:'900',color:section===key?'#fff':BLUE}}>{label}</Text></Pressable>;
 const card=(row:Row,pinMode=false)=><View key={row.type+row.id} style={{backgroundColor:'#fff',borderWidth:1,borderColor:'#E6ECF4',borderRadius:13,padding:13,marginBottom:9}}><View style={{flexDirection:'row',alignItems:'center',gap:9}}><View style={{width:38,height:38,borderRadius:11,backgroundColor:'#EFF6FF',alignItems:'center',justifyContent:'center'}}><Ionicons name={row.type==='company'?'business-outline':row.type==='job'?'briefcase-outline':row.type==='product'?'cube-outline':row.type==='exam'?'document-text-outline':'newspaper-outline'} size={20} color={BLUE}/></View><View style={{flex:1}}><Text style={{fontSize:13,fontWeight:'900',color:INK}} numberOfLines={2}>{row.title}</Text><Text style={{fontSize:10,color:MUTED,marginTop:3}}>{({company:'Loja / empresa',job:'Vaga',product:'Produto',exam:'Teste',post:'Publicação'} as any)[row.type]}</Text></View></View>
 {pinMode?<><Text style={{fontSize:10,color:MUTED,marginTop:8}}>{row.pinned?'Fixado'+(row.until?' até '+new Date(row.until).toLocaleDateString('pt-AO'):''):'Não fixado'}</Text><View style={{flexDirection:'row',flexWrap:'wrap',gap:7,marginTop:9}}>{[30,90,180,365].map(days=><Pressable key={days} onPress={()=>void pin(row,days)} style={{paddingHorizontal:11,paddingVertical:9,borderRadius:9,backgroundColor:'#EFF6FF'}}><Text style={{fontSize:10,fontWeight:'900',color:BLUE}}>{days===30?'30 dias':days===90?'3 meses':days===180?'6 meses':'1 ano'}</Text></Pressable>)}{row.pinned?<Pressable onPress={()=>void pin(row,null)} style={{paddingHorizontal:11,paddingVertical:9,borderRadius:9,backgroundColor:'#FFF1F2'}}><Text style={{fontSize:10,fontWeight:'900',color:'#BE123C'}}>Desafixar</Text></Pressable>:null}</View></>:<View style={{flexDirection:'row',gap:8,marginTop:11}}><Pressable onPress={()=>void review(row,true)} style={{flex:1,minHeight:42,borderRadius:9,backgroundColor:BLUE,alignItems:'center',justifyContent:'center',flexDirection:'row',gap:5}}><Ionicons name="checkmark-circle-outline" size={17} color="#fff"/><Text style={{fontSize:11,fontWeight:'900',color:'#fff'}}>Aprovar</Text></Pressable><Pressable onPress={()=>void review(row,false)} style={{flex:1,minHeight:42,borderRadius:9,backgroundColor:'#FFF1F2',alignItems:'center',justifyContent:'center',flexDirection:'row',gap:5}}><Ionicons name="close-circle-outline" size={17} color="#BE123C"/><Text style={{fontSize:11,fontWeight:'900',color:'#BE123C'}}>Recusar</Text></Pressable></View>}</View>;
 if(!allowed&&!busy)return <View style={{padding:18,backgroundColor:'#fff',borderRadius:14}}><Text style={{fontSize:14,fontWeight:'900',color:INK}}>Acesso restrito</Text><Text style={{fontSize:12,color:MUTED,marginTop:5}}>Apenas o administrador pode gerir aprovações, destaques e mensagens gerais.</Text></View>;
 return <View style={{marginTop:18}}><View style={{backgroundColor:'#fff',borderWidth:1,borderColor:'#E6ECF4',borderRadius:15,padding:13,marginBottom:11}}><Text style={{fontSize:16,fontWeight:'900',color:INK}}>Gestão avançada</Text><Text style={{fontSize:11,color:MUTED,marginTop:4}}>Aprova publicações, fixa conteúdos por prazo e comunica com todos.</Text><View style={{flexDirection:'row',gap:7,marginTop:12}}>{tab('approvals','Aprovações','shield-checkmark-outline')}{tab('pins','Fixar','pin-outline')}{tab('broadcast','Avisos','megaphone-outline')}</View></View>
 {busy?<View style={{padding:18,alignItems:'center'}}><ActivityIndicator color={BLUE}/></View>:section==='approvals'?<><Text style={{fontSize:14,fontWeight:'900',color:INK,marginBottom:9}}>A aguardar revisão ({pending.length})</Text>{pending.map(row=>card(row))}{!pending.length?<Text style={{fontSize:12,color:MUTED,backgroundColor:'#fff',padding:14,borderRadius:12}}>Não existem pedidos pendentes.</Text>:null}</>:section==='pins'?<><Text style={{fontSize:14,fontWeight:'900',color:INK,marginBottom:9}}>Fixar lojas, empresas, vagas, produtos e publicações</Text>{pinRows.map(row=>card(row,true))}{!pinRows.length?<Text style={{fontSize:12,color:MUTED,backgroundColor:'#fff',padding:14,borderRadius:12}}>Ainda não existem conteúdos para fixar.</Text>:null}</>:<View style={{backgroundColor:'#fff',borderWidth:1,borderColor:'#E6ECF4',borderRadius:13,padding:14}}><Text style={{fontSize:14,fontWeight:'900',color:INK}}>Enviar mensagem a todos</Text><Text style={{fontSize:11,color:MUTED,marginTop:4,marginBottom:12}}>A mensagem entra na caixa de notificações internas de cada conta.</Text><Text style={{fontSize:11,fontWeight:'800',color:INK,marginBottom:5}}>Título</Text><TextInput value={title} onChangeText={setTitle} maxLength={120} placeholder="Ex.: Novidade no CuneneVagas" style={{minHeight:44,borderWidth:1,borderColor:'#DCE4EF',borderRadius:10,paddingHorizontal:11,color:INK,marginBottom:11}}/><Text style={{fontSize:11,fontWeight:'800',color:INK,marginBottom:5}}>Mensagem</Text><TextInput value={message} onChangeText={setMessage} multiline maxLength={2000} placeholder="Escreve o aviso para todos os utilizadores" textAlignVertical="top" style={{minHeight:110,borderWidth:1,borderColor:'#DCE4EF',borderRadius:10,padding:11,color:INK}}/><Pressable disabled={sending} onPress={broadcast} style={{minHeight:46,backgroundColor:BLUE,borderRadius:10,alignItems:'center',justifyContent:'center',marginTop:12,flexDirection:'row',gap:8}}><Ionicons name="send-outline" size={18} color="#fff"/><Text style={{fontSize:12,fontWeight:'900',color:'#fff'}}>{sending?'A enviar…':'Enviar para todos'}</Text></Pressable></View>}
 <Pressable onPress={()=>void load()} style={{alignSelf:'flex-start',padding:10,borderRadius:9,backgroundColor:'#EFF6FF',flexDirection:'row',alignItems:'center',gap:6,marginTop:9}}><Ionicons name="refresh" size={16} color={BLUE}/><Text style={{fontSize:11,fontWeight:'900',color:BLUE}}>Actualizar gestão</Text></Pressable>
 </View>;
}
