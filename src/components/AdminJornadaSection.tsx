import { responsiveFontSize } from '@/constants/responsive';
import { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AtestadoResponse, EspelhoPontoResponse } from '@/api/types';
import { AtestadosSection } from '@/components/AtestadosSection';

export function AdminJornadaSection({
  atestados,
  pontos,
  onAtualizar,
  onAprovar,
  onReprovar,
  onRemover,
  onAbrirPonto,
}: {
  atestados: AtestadoResponse[];
  pontos: EspelhoPontoResponse[];
  onAtualizar: () => Promise<void>;
  onAprovar: (id: number) => void;
  onReprovar: (id: number, motivo: string) => void;
  onRemover: (id: number) => void;
  onAbrirPonto: () => void;
}) {
  const grupos = useMemo(() => {
    const mapa = new Map<string, EspelhoPontoResponse[]>();
    pontos.forEach((item) => {
      const chave = item.departamentoNome ?? 'Sem departamento';
      mapa.set(chave, [...(mapa.get(chave) ?? []), item]);
    });
    return [...mapa.entries()].sort(([a], [b]) => a.localeCompare(b, 'pt-BR'));
  }, [pontos]);

  return (
    <View style={styles.stack}>
      <AtestadosSection atestados={atestados} podeEnviar={false} isAdmin exibirColaborador
        onAtualizar={onAtualizar} onAprovar={onAprovar}
        onReprovar={onReprovar} onRemover={onRemover} />
      <View style={styles.section}>
        <View>
          <Text style={styles.title}>Ponto dos colaboradores</Text>
          <Text style={styles.subtitle}>Saldos positivos e negativos por departamento e mês</Text>
        </View>
        {grupos.map(([departamento, registros]) => (
          <View key={departamento} style={styles.group}>
            <Text style={styles.department}>{departamento}</Text>
            {registros.map((item) => (
              <View key={item.id} style={styles.item}>
                <View style={styles.itemText}>
                  <Text style={styles.name}>{item.funcionarioNome}</Text>
                  <Text style={styles.subtitle}>
                    {String(item.mes).padStart(2, '0')}/{item.ano}
                  </Text>
                </View>
                <Text style={[styles.balance, item.saldoMinutos < 0 && styles.negative]}>
                  {item.saldoMinutos > 0 ? '+' : ''}{item.saldoFormatado}
                </Text>
              </View>
            ))}
          </View>
        ))}
        {!grupos.length ? <Text style={styles.subtitle}>Nenhum saldo divergente.</Text> : null}
        <Pressable style={styles.link} onPress={onAbrirPonto}>
          <Text style={styles.linkText}>Ver mais informações</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: 14 },
  section: { backgroundColor: '#FFF', borderRadius: 24, borderWidth: 1, borderColor: '#E2E8F0', padding: 20, gap: 16, shadowColor: '#0F172A', shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.05, shadowRadius: 18, elevation: 2 },
  title: { color: '#0F172A', fontSize: responsiveFontSize(19), fontWeight: '900', letterSpacing: -0.4 },
  subtitle: { color: '#64748B', fontSize: responsiveFontSize(12) },
  group: { gap: 7 },
  department: { color: '#2563EB', fontSize: responsiveFontSize(12), fontWeight: '900', textTransform: 'uppercase' },
  item: { borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 18, padding: 13, flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: '#F8FAFC' },
  itemText: { flex: 1, gap: 2 },
  name: { color: '#0F172A', fontSize: responsiveFontSize(13), fontWeight: '900' },
  balance: { color: '#2563EB', fontSize: responsiveFontSize(13), fontWeight: '900' },
  negative: { color: '#BE123C' },
  link: { borderWidth: 1, borderColor: '#93C5FD', borderRadius: 16, padding: 10, alignItems: 'center' },
  linkText: { color: '#2563EB', fontSize: responsiveFontSize(12), fontWeight: '800' },
});
