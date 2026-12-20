import React, { useEffect, useRef, useState } from 'react';
import { FlatList, ImageBackground, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';

export type Destaque = {
  id: string;
  titulo: string;
  subtitulo?: string;
  imagem?: string;
  preco?: string;
};

type Props = {
  items: Destaque[];
  onPressItem: (item: Destaque) => void;
  onVerTodos: () => void;
  autoPlayMs?: number;
};

const GAP = 12;
const SIDE = 16;

export default function DestaquesCarousel({ items, onPressItem, onVerTodos, autoPlayMs = 4500 }: Props) {
  const { width } = useWindowDimensions();
  const cardW = Math.max(220, width - SIDE * 2 - 24);
  const step = cardW + GAP;
  const listRef = useRef<FlatList<Destaque>>(null);
  const indexRef = useRef(0);
  const pausedRef = useRef(false);
  const resumeRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (items.length < 2) return;
    const timer = setInterval(() => {
      if (pausedRef.current) return;
      const next = (indexRef.current + 1) % items.length;
      listRef.current?.scrollToOffset({ offset: next * step, animated: true });
      indexRef.current = next;
      setIndex(next);
    }, autoPlayMs);
    return () => {
      clearInterval(timer);
      if (resumeRef.current) clearTimeout(resumeRef.current);
    };
  }, [items.length, step, autoPlayMs]);

  if (!items.length) return null;
  const onScroll = (event: any) => {
    const next = Math.max(0, Math.min(items.length - 1, Math.round(event.nativeEvent.contentOffset.x / step)));
    if (next !== indexRef.current) {
      indexRef.current = next;
      setIndex(next);
    }
  };
  const pause = () => {
    pausedRef.current = true;
    if (resumeRef.current) clearTimeout(resumeRef.current);
  };
  const resumeLater = () => {
    if (resumeRef.current) clearTimeout(resumeRef.current);
    resumeRef.current = setTimeout(() => { pausedRef.current = false; }, autoPlayMs);
  };

  return <View style={s.wrap}>
    <View style={s.header}>
      <Text style={s.title}>Destaques</Text>
      <Pressable onPress={onVerTodos} hitSlop={8}><Text style={s.link}>Ver todos</Text></Pressable>
    </View>
    <FlatList ref={listRef} data={items} horizontal keyExtractor={item => item.id}
      showsHorizontalScrollIndicator={false} snapToInterval={step} decelerationRate="fast"
      contentContainerStyle={{ paddingHorizontal: SIDE }} ItemSeparatorComponent={() => <View style={{ width: GAP }} />}
      scrollEventThrottle={16} onScroll={onScroll} onScrollBeginDrag={pause}
      onScrollEndDrag={resumeLater} onMomentumScrollEnd={resumeLater}
      renderItem={({ item }) => <Pressable onPress={() => onPressItem(item)} style={{ width: cardW }}>
        <ImageBackground source={item.imagem ? { uri: item.imagem } : undefined} style={s.card} imageStyle={s.cardImg}>
          <View style={s.shade} />
          <View style={s.badge}><Text style={s.badgeTxt}>Premium</Text></View>
          <View style={s.info}><Text style={s.cardTitle} numberOfLines={2}>{item.titulo}</Text>
            {!!item.subtitulo && <Text style={s.cardSub} numberOfLines={1}>{item.subtitulo}</Text>}
            {!!item.preco && <Text style={s.price}>{item.preco}</Text>}
          </View>
        </ImageBackground>
      </Pressable>} />
    {items.length > 1 ? <View style={s.dots}>{items.map((item, i) => <View key={item.id} style={[s.dot, i === index && s.dotOn]} />)}</View> : null}
  </View>;
}

const s = StyleSheet.create({
  wrap: { marginTop: 8, marginBottom: 8 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', paddingHorizontal: SIDE, marginBottom: 12 },
  title: { fontSize: 20, fontWeight: '800', color: '#172B4D' },
  link: { fontSize: 14, fontWeight: '700', color: '#1877F2' },
  card: { height: 176, borderRadius: 20, overflow: 'hidden', backgroundColor: '#1877F2', justifyContent: 'flex-end' },
  cardImg: { borderRadius: 20 },
  shade: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(8,20,48,0.38)' },
  badge: { position: 'absolute', top: 14, left: 14, backgroundColor: '#1877F2', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  badgeTxt: { fontSize: 12, fontWeight: '800', color: '#FFFFFF' },
  info: { padding: 16 },
  cardTitle: { fontSize: 19, fontWeight: '800', color: '#FFFFFF' },
  cardSub: { fontSize: 14, color: '#EAF2FF', marginTop: 2 },
  price: { fontSize: 16, fontWeight: '800', color: '#FFFFFF', marginTop: 6 },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 6, marginTop: 12 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#C5D3E8' },
  dotOn: { width: 18, backgroundColor: '#1877F2' },
});
