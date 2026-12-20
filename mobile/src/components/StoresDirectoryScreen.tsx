import React, { useMemo, useState } from 'react';
import { Image, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
const BLUE='#1877F2',INK='#172B4D',MUTED='#64748B';
export type DirectoryCompany={id:string;name:string;industry?:string|null;business_type?:string|null;business_category?:string|null;municipality?:string|null;logo_url?:string|null;slogan?:string|null;website?:string|null};
export default function StoresDirectoryScreen({companies,onOpen}:{companies:DirectoryCompany[];onOpen:(item:DirectoryCompany)=>void}){
 const [search,setSearch]=useState(''),[kind,setKind]=useState<'all'|'loja'|'empresa'>('all');
 const filtered=useMemo(()=>companies.filter(c=>(kind==='all'||(c.business_type||'empresa')===kind)&&[c.name,c.industry,c.business_category,c.municipality].join(' ').toLowerCase().includes(search.toLowerCase())),[companies,kind,search]);
 return <ScrollView contentContainerStyle={{paddingBottom:20}}>
  <View style={{backgroundColor:BLUE,borderRadius:16,padding:17,marginBottom:13}}><Text style={{color:'#DCEAFF',fontSize:10,fontWeight:'900'}}>DIRECTÓRIO DE NEGÓCIOS</Text><Text style={{color:'#fff',fontSize:22,fontWeight:'900',marginTop:6}}>Lojas e empresas</Text><Text style={{color:'#EAF2FF',fontSize:12,marginTop:5}}>Descobre fornecedores, marcas e organizações em Angola.</Text></View>
  <View style={{height:46,borderWidth:1,borderColor:'#DCE4EF',borderRadius:11,backgroundColor:'#fff',paddingHorizontal:11,flexDirection:'row',alignItems:'center',gap:8}}><Ionicons name="search" size={18} color={MUTED}/><TextInput value={search} onChangeText={setSearch} placeholder="Pesquisar loja, empresa ou sector" placeholderTextColor="#94A3B8" style={{flex:1,color:INK,fontSize:13}}/></View>
  <View style={{flexDirection:'row',gap:8,marginVertical:12}}>{[['all','Todas'],['loja','Lojas'],['empresa','Empresas']].map(([v,label])=><Pressable key={v} onPress={()=>setKind(v as any)} style={{paddingHorizontal:14,paddingVertical:9,borderRadius:20,backgroundColor:kind===v?BLUE:'#EFF6FF'}}><Text style={{color:kind===v?'#fff':BLUE,fontSize:11,fontWeight:'800'}}>{label}</Text></Pressable>)}</View>
  <Text style={{color:MUTED,fontSize:11,marginBottom:9}}>{filtered.length} organização(ões)</Text>
  {filtered.map(c=><Pressable key={c.id} onPress={()=>onOpen(c)} style={{backgroundColor:'#fff',borderWidth:1,borderColor:'#E6ECF4',borderRadius:14,padding:13,marginBottom:9,flexDirection:'row',gap:12,alignItems:'center'}}>
   {c.logo_url?<Image source={{uri:c.logo_url}} style={{width:58,height:58,borderRadius:13}}/>:<View style={{width:58,height:58,borderRadius:13,backgroundColor:'#EFF6FF',alignItems:'center',justifyContent:'center'}}><Ionicons name={(c.business_type||'empresa')==='loja'?'storefront-outline':'business-outline'} color={BLUE} size={25}/></View>}
   <View style={{flex:1}}><Text style={{fontSize:14,fontWeight:'900',color:INK}}>{c.name}</Text><Text style={{fontSize:11,color:MUTED,marginTop:3}}>{c.business_category||c.industry||'Comércio e serviços'}</Text><Text style={{fontSize:10,color:MUTED,marginTop:4}}>{c.municipality||'Angola'} · {(c.business_type||'empresa')==='loja'?'Loja':'Empresa'}</Text></View><Ionicons name="chevron-forward" color={MUTED} size={18}/>
  </Pressable>)}
  {!filtered.length?<View style={{padding:24,alignItems:'center'}}><Ionicons name="storefront-outline" color={MUTED} size={30}/><Text style={{fontWeight:'800',color:INK,marginTop:8}}>Nenhuma organização encontrada</Text><Text style={{fontSize:11,color:MUTED,textAlign:'center',marginTop:4}}>As lojas e empresas registadas serão apresentadas aqui.</Text></View>:null}
 </ScrollView>;
}
