import React,{useMemo,useState} from 'react';
import {Image,Pressable,ScrollView,Text,TextInput,View} from 'react-native';
import {Ionicons} from '@expo/vector-icons';
const BLUE='#1877F2',INK='#172B4D',MUTED='#64748B';
export type DirectoryCompany={id:string;name:string;industry?:string|null;business_type?:string|null;business_category?:string|null;municipality?:string|null;logo_url?:string|null;slogan?:string|null;website?:string|null};
export default function StoresDirectoryScreen({companies,onOpen}:{companies:DirectoryCompany[];onOpen:(item:DirectoryCompany)=>void}){
 const [search,setSearch]=useState(''),[kind,setKind]=useState<'all'|'loja'|'empresa'>('all');
 const filtered=useMemo(()=>companies.filter(c=>(kind==='all'||(c.business_type||'empresa')===kind)&&[c.name,c.industry,c.business_category,c.municipality].join(' ').toLowerCase().includes(search.toLowerCase())),[companies,kind,search]);
 return <ScrollView contentContainerStyle={{paddingBottom:24}}>
  <View style={{backgroundColor:BLUE,borderRadius:16,padding:18,marginBottom:13}}><Text style={{color:'#DCEAFF',fontSize:11,fontWeight:'900'}}>DIRECTÓRIO DE NEGÓCIOS</Text><Text style={{color:'#fff',fontSize:23,fontWeight:'900',marginTop:6}}>Lojas e empresas</Text><Text style={{color:'#EAF2FF',fontSize:13,lineHeight:19,marginTop:5}}>Visita páginas, acompanha novidades e descobre produtos e serviços em Angola.</Text></View>
  <View style={{height:48,borderWidth:1,borderColor:'#DCE4EF',borderRadius:11,backgroundColor:'#fff',paddingHorizontal:12,flexDirection:'row',alignItems:'center',gap:9}}><Ionicons name="search" size={20} color={MUTED}/><TextInput value={search} onChangeText={setSearch} placeholder="Pesquisar loja ou empresa" placeholderTextColor="#94A3B8" style={{flex:1,color:INK,fontSize:14}}/></View>
  <View style={{flexDirection:'row',gap:8,marginVertical:12}}>{[['all','Todas'],['loja','Lojas'],['empresa','Empresas']].map(([v,label])=><Pressable key={v} onPress={()=>setKind(v as any)} style={{paddingHorizontal:15,paddingVertical:10,borderRadius:20,backgroundColor:kind===v?BLUE:'#EFF6FF'}}><Text style={{color:kind===v?'#fff':BLUE,fontSize:12,fontWeight:'900'}}>{label}</Text></Pressable>)}</View>
  <Text style={{color:MUTED,fontSize:11,marginBottom:9}}>{filtered.length} organização(ões) aprovadas</Text>
  <View style={{flexDirection:'row',flexWrap:'wrap',justifyContent:'space-between'}}>
  {filtered.map(c=><Pressable key={c.id} onPress={()=>onOpen(c)} style={{width:'48.8%',backgroundColor:'#fff',borderWidth:1,borderColor:'#E6ECF4',borderRadius:14,padding:11,marginBottom:10,minHeight:178}}>
   <View style={{width:'100%',height:92,borderRadius:11,backgroundColor:'#EFF6FF',alignItems:'center',justifyContent:'center',overflow:'hidden'}}>{c.logo_url?<Image source={{uri:c.logo_url}} style={{width:'100%',height:'100%'}} resizeMode="cover"/>:<Ionicons name={(c.business_type||'empresa')==='loja'?'storefront-outline':'business-outline'} color={BLUE} size={34}/>}</View>
   <Text numberOfLines={2} style={{fontSize:13,fontWeight:'900',color:INK,marginTop:9}}>{c.name}</Text>
   <Text numberOfLines={1} style={{fontSize:10,color:MUTED,marginTop:4}}>{c.business_category||c.industry||'Comércio e serviços'}</Text>
   <View style={{flexDirection:'row',alignItems:'center',gap:4,marginTop:7}}><Ionicons name="location-outline" size={13} color={MUTED}/><Text numberOfLines={1} style={{fontSize:10,color:MUTED,flex:1}}>{c.municipality||'Angola'}</Text></View>
   <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',marginTop:8}}><Text style={{fontSize:10,fontWeight:'900',color:BLUE}}>{c.business_type==='loja'?'Loja':'Empresa'}</Text><Ionicons name="arrow-forward-circle" color={BLUE} size={19}/></View>
  </Pressable>)}
  </View>
  {!filtered.length?<View style={{padding:24,alignItems:'center'}}><Ionicons name="storefront-outline" color={MUTED} size={32}/><Text style={{fontWeight:'900',color:INK,marginTop:8}}>Nenhuma organização encontrada</Text><Text style={{fontSize:12,color:MUTED,textAlign:'center',marginTop:4}}>As lojas e empresas aprovadas serão apresentadas aqui.</Text></View>:null}
 </ScrollView>;
}
