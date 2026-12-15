import React, { useMemo, useState } from "react";
import { SafeAreaView, ScrollView, StatusBar, StyleSheet, Text, TextInput, TouchableOpacity, View } from "react-native";

type Tab = "Início" | "Vagas" | "Marketplace" | "Exames" | "Perfil";

const BLUE = "#0866FF";
const jobs = [
  { title: "Assistente Administrativo", company: "Oportunidade de exemplo", location: "Ondjiva · Cunene", type: "Tempo inteiro" },
  { title: "Técnico de Informática", company: "Empresa de exemplo", location: "Cunene · Angola", type: "Tempo inteiro" },
  { title: "Atendimento ao Cliente", company: "Anúncio demonstrativo", location: "Remoto · Angola", type: "Part-time" }
];

function JobCard({ item }: { item: typeof jobs[number] }) {
  return <View style={styles.card}>
    <View style={styles.rowBetween}>
      <Text style={styles.tag}>VAGA</Text>
      <Text style={styles.muted}>{item.type}</Text>
    </View>
    <Text style={styles.cardTitle}>{item.title}</Text>
    <Text style={styles.body}>{item.company}</Text>
    <Text style={styles.muted}>📍 {item.location}</Text>
    <TouchableOpacity style={styles.outlineButton} accessibilityRole="button" onPress={() => {}}>
      <Text style={styles.outlineText}>Ver oportunidade</Text>
    </TouchableOpacity>
  </View>;
}

export default function App() {
  const [tab, setTab] = useState<Tab>("Início");
  const [query, setQuery] = useState("");
  const filteredJobs = useMemo(() => jobs.filter(j => (j.title + j.company + j.location).toLowerCase().includes(query.toLowerCase())), [query]);

  return <SafeAreaView style={styles.safe}>
    <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />
    <View style={styles.header}>
      <View style={styles.brandMark}><Text style={styles.brandLetter}>C</Text></View>
      <View style={{ flex: 1 }}>
        <Text style={styles.brand}>CuneneVagas</Text>
        <Text style={styles.brandSub}>Oportunidades para crescer</Text>
      </View>
      <TouchableOpacity style={styles.iconButton} accessibilityLabel="Notificações"><Text style={styles.icon}>♧</Text></TouchableOpacity>
    </View>
    <ScrollView contentContainerStyle={styles.content}>
      {tab === "Início" && <>
        <View style={styles.hero}>
          <Text style={styles.heroEyebrow}>OPORTUNIDADES EM ANGOLA</Text>
          <Text style={styles.heroTitle}>O próximo passo da tua carreira começa aqui.</Text>
          <Text style={styles.heroText}>Encontra vagas, empresas, formação e oportunidades de negócio.</Text>
          <TouchableOpacity style={styles.primaryButton} onPress={() => setTab("Vagas")}><Text style={styles.primaryText}>Explorar vagas</Text></TouchableOpacity>
        </View>
        <Text style={styles.sectionTitle}>Explora a plataforma</Text>
        <View style={styles.quickGrid}>
          {(["Vagas","Marketplace","Exames","Perfil"] as Tab[]).map((name, i) => <TouchableOpacity key={name} style={styles.quickCard} onPress={() => setTab(name)}>
            <Text style={styles.quickIcon}>{["💼","🛍️","📝","👤"][i]}</Text><Text style={styles.quickTitle}>{name}</Text><Text style={styles.muted}>Aceder</Text>
          </TouchableOpacity>)}
        </View>
        <Text style={styles.sectionTitle}>Oportunidades recentes</Text>
        {jobs.slice(0,2).map((job) => <JobCard key={job.title} item={job} />)}
      </>}
      {tab === "Vagas" && <>
        <Text style={styles.pageTitle}>Encontrar vagas</Text>
        <Text style={styles.pageIntro}>Pesquisa oportunidades e acompanha as tuas candidaturas.</Text>
        <TextInput value={query} onChangeText={setQuery} placeholder="Cargo, empresa ou localização" placeholderTextColor="#64748B" style={styles.search} accessibilityLabel="Pesquisar vagas" />
        {filteredJobs.map(job => <JobCard key={job.title} item={job} />)}
        {filteredJobs.length === 0 && <Text style={styles.empty}>Não encontrámos vagas com essa pesquisa.</Text>}
      </>}
      {tab === "Marketplace" && <Placeholder title="Marketplace" description="Descobre produtos, vendedores e lojas. A ligação ao catálogo real será ativada com o Supabase existente." icon="🛍️" />}
      {tab === "Exames" && <Placeholder title="Exames" description="Consulta exames disponíveis, realiza provas e acompanha os resultados." icon="📝" />}
      {tab === "Perfil" && <Placeholder title="O teu perfil" description="Acede aos teus dados, currículo, candidaturas, loja e definições da conta." icon="👤" />}
    </ScrollView>
    <View style={styles.bottomNav}>
      {(["Início","Vagas","Marketplace","Exames","Perfil"] as Tab[]).map((name, i) => <TouchableOpacity key={name} onPress={() => setTab(name)} style={styles.navItem} accessibilityRole="button" accessibilityState={{ selected: tab === name }}>
        <Text style={[styles.navIcon, tab === name && styles.navActive]}>{["⌂","⌕","▦","▤","◉"][i]}</Text>
        <Text style={[styles.navLabel, tab === name && styles.navActive]}>{name}</Text>
      </TouchableOpacity>)}
    </View>
  </SafeAreaView>;
}

function Placeholder({ title, description, icon }: { title: string; description: string; icon: string }) {
  return <View style={styles.placeholder}><Text style={styles.placeholderIcon}>{icon}</Text><Text style={styles.pageTitle}>{title}</Text><Text style={styles.pageIntro}>{description}</Text><View style={styles.notice}><Text style={styles.noticeText}>Área inicial da aplicação. A integração de dados será feita após validar as tabelas e permissões já existentes, sem alterações destrutivas.</Text></View></View>;
}

const styles = StyleSheet.create({
  safe:{flex:1,backgroundColor:"#F7F9FC"},
  header:{height:68,backgroundColor:"#FFFFFF",paddingHorizontal:18,flexDirection:"row",alignItems:"center",borderBottomWidth:1,borderBottomColor:"#E5EAF2",gap:11},
  brandMark:{width:42,height:42,borderRadius:13,backgroundColor:BLUE,alignItems:"center",justifyContent:"center"},
  brandLetter:{color:"#FFFFFF",fontSize:24,fontWeight:"900"},
  brand:{fontSize:18,fontWeight:"800",color:"#172B4D"},
  brandSub:{fontSize:11,color:"#64748B",marginTop:2},
  iconButton:{width:42,height:42,borderRadius:21,backgroundColor:"#EEF4FF",alignItems:"center",justifyContent:"center"},
  icon:{fontSize:22,color:BLUE},
  content:{padding:16,paddingBottom:28},
  hero:{backgroundColor:BLUE,borderRadius:22,padding:22,marginBottom:24},
  heroEyebrow:{color:"#DCE9FF",fontSize:10,fontWeight:"800",letterSpacing:1.2,marginBottom:12},
  heroTitle:{color:"#FFFFFF",fontSize:27,lineHeight:33,fontWeight:"900",maxWidth:310},
  heroText:{color:"#EAF2FF",fontSize:14,lineHeight:21,marginTop:10},
  primaryButton:{marginTop:20,backgroundColor:"#FFFFFF",paddingVertical:13,paddingHorizontal:17,borderRadius:12,alignSelf:"flex-start",minHeight:46,justifyContent:"center"},
  primaryText:{color:BLUE,fontWeight:"800",fontSize:14},
  sectionTitle:{fontSize:19,fontWeight:"800",color:"#172B4D",marginBottom:12,marginTop:4},
  quickGrid:{flexDirection:"row",flexWrap:"wrap",gap:10,marginBottom:24},
  quickCard:{width:"48%",flexGrow:1,backgroundColor:"#FFFFFF",borderRadius:16,padding:15,borderWidth:1,borderColor:"#E5EAF2",minHeight:112},
  quickIcon:{fontSize:23,marginBottom:8},
  quickTitle:{fontSize:14,fontWeight:"800",color:"#172B4D",marginBottom:3},
  card:{backgroundColor:"#FFFFFF",borderRadius:16,padding:16,marginBottom:12,borderWidth:1,borderColor:"#E5EAF2"},
  rowBetween:{flexDirection:"row",justifyContent:"space-between",alignItems:"center",marginBottom:10},
  tag:{color:BLUE,fontSize:10,fontWeight:"900",letterSpacing:1},
  cardTitle:{fontSize:17,fontWeight:"800",color:"#172B4D",marginBottom:5},
  body:{fontSize:13,color:"#475569",marginBottom:8},
  muted:{fontSize:12,color:"#64748B"},
  outlineButton:{borderWidth:1,borderColor:BLUE,borderRadius:10,alignItems:"center",justifyContent:"center",minHeight:44,marginTop:13},
  outlineText:{color:BLUE,fontSize:13,fontWeight:"800"},
  pageTitle:{fontSize:25,fontWeight:"900",color:"#172B4D",marginBottom:8},
  pageIntro:{fontSize:14,color:"#475569",lineHeight:21,marginBottom:18},
  search:{backgroundColor:"#FFFFFF",borderWidth:1,borderColor:"#CBD5E1",borderRadius:12,paddingHorizontal:14,minHeight:48,fontSize:14,color:"#172B4D",marginBottom:16},
  empty:{color:"#64748B",textAlign:"center",padding:24},
  placeholder:{paddingTop:28,alignItems:"flex-start"},
  placeholderIcon:{fontSize:42,marginBottom:18},
  notice:{backgroundColor:"#EAF2FF",borderRadius:14,padding:15,borderWidth:1,borderColor:"#CFE0FF"},
  noticeText:{fontSize:13,color:"#24446F",lineHeight:20},
  bottomNav:{height:68,backgroundColor:"#FFFFFF",borderTopWidth:1,borderTopColor:"#E5EAF2",flexDirection:"row",justifyContent:"space-around",alignItems:"center",paddingHorizontal:4},
  navItem:{flex:1,alignItems:"center",justifyContent:"center",minHeight:54,gap:3},
  navIcon:{fontSize:20,color:"#64748B"},
  navLabel:{fontSize:10,color:"#64748B",fontWeight:"600"},
  navActive:{color:BLUE,fontWeight:"900"}
});
