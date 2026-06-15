import { responsiveFontSize, responsiveLineHeight } from '@/constants/responsive';
import { StyleSheet, Text, View } from 'react-native';

import { AvaliacaoResponse, ConsentimentoResponse } from '@/api/types';

export function HistoricoGestorSection({
  avaliacoes,
  consentimentos,
}: {
  avaliacoes: AvaliacaoResponse[];
  consentimentos: ConsentimentoResponse[];
}) {
  const ordenadas = [...avaliacoes].sort(
    (a, b) => new Date(b.atualizadoEm).getTime() - new Date(a.atualizadoEm).getTime(),
  );
  const assinaturas = [...consentimentos].sort(
    (a, b) => new Date(b.registradoEm).getTime() - new Date(a.registradoEm).getTime(),
  );

  return (
    <View style={styles.stack}>
      <View style={styles.card}>
        <Text style={styles.title}>Avaliações recebidas</Text>
        <Text style={styles.subtitle}>Histórico de desempenho do colaborador</Text>
        {ordenadas.length ? ordenadas.map((item) => (
          <View key={item.id} style={styles.item}>
            <View style={styles.header}>
              <View style={styles.text}>
                <Text style={styles.itemTitle}>Avaliação {item.periodo}</Text>
                <Text style={styles.meta}>
                  {item.avaliadorNome} · {formatarData(item.atualizadoEm)}
                </Text>
              </View>
              <Text style={styles.score}>{formatarNota(item.notaFinal)}</Text>
            </View>
            <Text style={styles.body}>{item.comentarioGeral || 'Sem comentário geral.'}</Text>
            {item.itens.map((criterio) => (
              <Text key={criterio.id} style={styles.criterion}>
                {criterio.criterio}: {criterio.nota}/5
              </Text>
            ))}
          </View>
        )) : <Text style={styles.empty}>Nenhuma avaliação disponível.</Text>}
      </View>

      <View style={styles.card}>
        <Text style={styles.title}>Consentimentos LGPD</Text>
        <Text style={styles.subtitle}>Versão e data das assinaturas registradas</Text>
        {assinaturas.length ? assinaturas.map((item) => (
          <View key={item.id} style={styles.item}>
            <View style={styles.header}>
              <View style={styles.text}>
                <Text style={styles.itemTitle}>{item.versaoTermo}</Text>
                <Text style={styles.meta}>{formatarData(item.registradoEm)}</Text>
                <Text style={styles.link}>{item.urlTermo ?? 'Link não informado'}</Text>
              </View>
              <Text style={item.aceito ? styles.accepted : styles.rejected}>
                {item.aceito ? 'Aceito' : 'Não aceito'}
              </Text>
            </View>
          </View>
        )) : <Text style={styles.empty}>Nenhum consentimento registrado.</Text>}
      </View>
    </View>
  );
}

function formatarData(valor: string): string {
  return new Date(valor).toLocaleString('pt-BR');
}

function formatarNota(valor: number | null): string {
  return valor === null ? '-' : Number(valor).toFixed(1).replace('.', ',');
}

const styles = StyleSheet.create({
  stack: { gap: 14 },
  card: { backgroundColor: '#FFF', borderRadius: 24, borderWidth: 1, borderColor: '#E2E8F0', padding: 20, gap: 14, shadowColor: '#0F172A', shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.05, shadowRadius: 18, elevation: 2 },
  title: { color: '#0F172A', fontSize: responsiveFontSize(17), fontWeight: '900' },
  subtitle: { color: '#64748B', fontSize: responsiveFontSize(12) },
  item: { borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 16, padding: 11, gap: 7 },
  header: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  text: { flex: 1, gap: 3 },
  itemTitle: { color: '#0F172A', fontSize: responsiveFontSize(13), fontWeight: '900' },
  meta: { color: '#64748B', fontSize: responsiveFontSize(11) },
  body: { color: '#38443E', fontSize: responsiveFontSize(12), lineHeight: responsiveLineHeight(18) },
  criterion: { color: '#53615A', fontSize: responsiveFontSize(11) },
  score: { color: '#2563EB', fontSize: responsiveFontSize(16), fontWeight: '900' },
  link: { color: '#2563EB', fontSize: responsiveFontSize(10) },
  accepted: { color: '#2563EB', fontSize: responsiveFontSize(10), fontWeight: '900' },
  rejected: { color: '#9B3333', fontSize: responsiveFontSize(10), fontWeight: '900' },
  empty: { color: '#64748B', fontSize: responsiveFontSize(13) },
});
