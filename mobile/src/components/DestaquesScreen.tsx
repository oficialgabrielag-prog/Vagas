import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Image, Pressable, RefreshControl, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import type { Destaque } from './DestaquesCarousel';

type Props = {
  fetchDestaques: () => Promise<Destaque[]>;
  onPressItem: (item: Destaque) => void;
};

const SIDE = 16;
const GAP = 12;

export default function DestaquesScreen({ fetchDestaques, onPressItem }: Props) {
  const { width } = useWindowDimensions();
  const cardW = (width - SIDE * 2 - GAP) / 2;
  const fetchRef = useRef(fetchDestaques);
  fetchRef.current = fetchDestaques;
  const [items, setItems] = useState<Destaque[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(false);

  const load = useCallback(async () => {
    try {
      setError(false);
      setItems(await fetchRef.current());
    } catch {
      setError(true);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);
  if (loading) return <View style={s.center}><ActivityIndicator size="large" color="#1877F2" /></View>;
  if (error) return <View style={s.center}>
    <Text style={s.msgTitle}>Não foi possível carregar os destaques</Text>
    <Text style={s.msgSub}>Verifique a ligação e tente outra vez.</Text>
    <Pressable style={s.btn} onPress={() => { setLoading(true); void load(); }}><Text style={s.btnTxt}>Tentar novamente</Text></Pressable>
  </View>;

  return <FlatList data={items} numColumns={2} keyExtractor={item => item.id} style={s.list}
    contentContainerStyle={s.content} columnWrapperStyle={{ gap: GAP }}
    refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); void load(); }} />}
    ListEmptyComponent={<View style={s.center}><Text style={s.msgTitle}>Ainda não há destaques</Text><Text style={s.msgSub}>Os produtos premium activos aparecem aqui depois da aprovação e activação.</Text></View>}
    renderItem={({ item }) => <Pressable style={[s.card, { width: cardW }]} onPress={() => onPressItem(item)}>
      <View style={s.imgWrap}>{item.imagem ? <Image source={{ uri: item.imagem }} style={s.img} /> : null}
        <View style={s.badge}><Text style={s.badgeTxt}>Premium</Text></View>
      </View>
      <View style={s.body}><Text style={s.name} numberOfLines={2}>{item.titulo}</Text>
        {!!item.subtitulo && <Text style={s.sub} numberOfLines={1}>{item.subtitulo}</Text>}
        {!!item.preco && <Text style={s.price}>{item.preco}</Text>}
      </View>
    </Pressable>} />;
}

const s = StyleSheet.create({
  list: { backgroundColor: '#F4F7FB' },
  content: { padding: SIDE, gap: GAP, flexGrow: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32 },
  msgTitle: { fontSize: 18, fontWeight: '800', color: '#172B4D', textAlign: 'center' },
  msgSub: { fontSize: 15, color: '#64748B', marginTop: 6, textAlign: 'center' },
  btn: { marginTop: 16, backgroundColor: '#1877F2', paddingHorizontal: 20, paddingVertical: 12, borderRadius: 14 },
  btnTxt: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
  card: { backgroundColor: '#FFFFFF', borderRadius: 18, borderWidth: 1, borderColor: '#DDE6F3', overflow: 'hidden' },
  imgWrap: { height: 120, backgroundColor: '#E6EEFA' },
  img: { width: '100%', height: '100%' },
  badge: { position: 'absolute', top: 10, left: 10, backgroundColor: '#1877F2', paddingHorizontal: 9, paddingVertical: 3, borderRadius: 999 },
  badgeTxt: { fontSize: 11, fontWeight: '800', color: '#FFFFFF' },
  body: { padding: 12 },
  name: { fontSize: 16, fontWeight: '800', color: '#172B4D' },
  sub: { fontSize: 13, color: '#64748B', marginTop: 2 },
  price: { fontSize: 15, fontWeight: '800', color: '#1877F2', marginTop: 6 },
});
