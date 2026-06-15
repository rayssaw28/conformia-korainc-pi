import { isDesktopWeb, responsiveFontSize } from '@/constants/responsive';
import { useMemo, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';

import { OrganogramaNode } from '@/api/types';
import { SearchInput } from '@/components/SearchInput';

type PessoaOrganograma = OrganogramaNode & {
  gestorNome: string | null;
};

export function OrganogramaSection({ organograma }: { organograma: OrganogramaNode[] }) {
  const { width } = useWindowDimensions();
  const desktopWeb = isDesktopWeb(width);
  const areaColumns = width >= 1260 ? 3 : 2;
  const availableWidth = Math.min(width - 104, 1280);
  const desktopAreaWidth = desktopWeb
    ? Math.floor((availableWidth - (areaColumns - 1) * 16) / areaColumns)
    : undefined;
  const [pesquisa, setPesquisa] = useState('');
  const pessoas = useMemo(() => achatarOrganograma(organograma), [organograma]);
  const termo = pesquisa.trim().toLocaleLowerCase('pt-BR');
  const resultados = termo
    ? pessoas.filter((pessoa) =>
        `${pessoa.nome} ${pessoa.cargoNome ?? ''} ${pessoa.departamentoNome ?? ''}`
          .toLocaleLowerCase('pt-BR')
          .includes(termo),
      )
    : [];
  const raiz = organograma.find((pessoa) =>
    `${pessoa.cargoNome ?? ''} ${pessoa.departamentoNome ?? ''}`
      .toLocaleLowerCase('pt-BR')
      .includes('ceo'),
  ) ?? organograma.find((pessoa) =>
    pessoa.departamentoNome?.toLocaleLowerCase('pt-BR').includes('presid'),
  ) ?? organograma.find((pessoa) => pessoa.perfil === 'GESTOR' && pessoa.subordinados.length)
    ?? organograma[0];
  const diretorias = raiz
    ? [
        ...raiz.subordinados,
        ...organograma.filter((pessoa) => pessoa.id !== raiz.id),
      ]
    : [];

  return (
    <View style={styles.section}>
      <View style={styles.header}>
        <Text style={styles.title}>Organograma</Text>
        <Text style={styles.subtitle}>Estrutura de liderança da Kora Inc.</Text>
      </View>

      <SearchInput
        value={pesquisa}
        onChangeText={setPesquisa}
        placeholder="Pesquisar pessoa, cargo ou departamento"
      />

      {termo ? (
        <View style={styles.results}>
          {resultados.length ? (
            resultados.map((pessoa) => (
              <View key={pessoa.id} style={styles.resultCard}>
                <PessoaResumo pessoa={pessoa} />
                <View style={styles.leaderLine}>
                  <Text style={styles.leaderLabel}>Responde a</Text>
                  <Text style={styles.leaderValue}>
                    {pessoa.gestorNome ?? 'Conselho / acionistas'}
                  </Text>
                </View>
              </View>
            ))
          ) : (
            <Text style={styles.empty}>Nenhuma pessoa encontrada.</Text>
          )}
        </View>
      ) : null}

      {raiz ? (
        <View style={styles.organization}>
          <View style={styles.executive}>
            <Text style={styles.levelLabel}>Liderança executiva</Text>
            <PessoaCard pessoa={raiz} destaque />
          </View>

          <View style={styles.divider}>
            <View style={styles.dividerLine} />
            <Text style={styles.dividerText}>Diretorias</Text>
            <View style={styles.dividerLine} />
          </View>

          <ScrollView
            horizontal={!desktopWeb}
            showsHorizontalScrollIndicator={!desktopWeb}
            contentContainerStyle={[styles.areas, desktopWeb && styles.areasWeb]}
          >
            {diretorias.map((diretor) => (
              <AreaLideranca
                key={diretor.id}
                lider={diretor}
                desktopWidth={desktopAreaWidth}
              />
            ))}
          </ScrollView>
        </View>
      ) : (
        <Text style={styles.empty}>Nenhum organograma encontrado.</Text>
      )}
    </View>
  );
}

function AreaLideranca({
  lider,
  desktopWidth,
}: {
  lider: OrganogramaNode;
  desktopWidth?: number;
}) {
  return (
    <View style={[styles.area, desktopWidth ? { width: desktopWidth } : null]}>
      <View style={styles.areaHeader}>
        <Text style={styles.areaDepartment}>
          {lider.departamentoNome ?? 'Área sem departamento'}
        </Text>
        <PessoaCard pessoa={lider} />
      </View>

      <Text style={styles.directReportsLabel}>
        {lider.subordinados.length
          ? `${lider.subordinados.length} reporte(s) direto(s)`
          : 'Sem reportes diretos'}
      </Text>

      <View style={styles.directReports}>
        {lider.subordinados.map((subordinado) => (
          <EquipeDireta key={subordinado.id} pessoa={subordinado} />
        ))}
      </View>
    </View>
  );
}

function EquipeDireta({ pessoa }: { pessoa: OrganogramaNode }) {
  return (
    <View style={styles.team}>
      <PessoaCard pessoa={pessoa} compacto />

      {pessoa.subordinados.length ? (
        <View style={styles.teamMembers}>
          <Text style={styles.teamLabel}>Equipe de {primeiroNome(pessoa.nome)}</Text>
          <View style={styles.membersGrid}>
            {pessoa.subordinados.map((membro) => (
              <View key={membro.id} style={styles.memberCard}>
                <PessoaResumo pessoa={membro} />
              </View>
            ))}
          </View>
        </View>
      ) : null}
    </View>
  );
}

function PessoaCard({
  pessoa,
  destaque,
  compacto,
}: {
  pessoa: OrganogramaNode;
  destaque?: boolean;
  compacto?: boolean;
}) {
  return (
    <View
      style={[
        styles.personCard,
        destaque && styles.personCardHighlight,
        compacto && styles.personCardCompact,
      ]}
    >
      <View style={[styles.avatar, destaque && styles.avatarHighlight]}>
        <Text style={styles.avatarText}>{iniciais(pessoa.nome)}</Text>
      </View>
      <PessoaResumo pessoa={pessoa} centralizado />
    </View>
  );
}

function PessoaResumo({
  pessoa,
  centralizado,
}: {
  pessoa: Pick<OrganogramaNode, 'nome' | 'cargoNome' | 'departamentoNome'>;
  centralizado?: boolean;
}) {
  return (
    <View style={[styles.personText, centralizado && styles.personTextCentered]}>
      <Text style={[styles.personName, centralizado && styles.centered]}>{pessoa.nome}</Text>
      <Text style={[styles.personRole, centralizado && styles.centered]}>
        {pessoa.cargoNome ?? 'Cargo não informado'}
      </Text>
      <Text style={[styles.personDepartment, centralizado && styles.centered]}>
        {pessoa.departamentoNome ?? 'Sem departamento'}
      </Text>
    </View>
  );
}

function achatarOrganograma(
  nodes: OrganogramaNode[],
  gestorNome: string | null = null,
): PessoaOrganograma[] {
  return nodes.flatMap((node) => [
    { ...node, gestorNome },
    ...achatarOrganograma(node.subordinados, node.nome),
  ]);
}

function primeiroNome(nome: string): string {
  return nome.trim().split(/\s+/)[0];
}

function iniciais(nome: string): string {
  return nome
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((parte) => parte[0])
    .join('')
    .toUpperCase();
}

const styles = StyleSheet.create({
  section: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 20,
    gap: 16,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.05,
    shadowRadius: 18,
    elevation: 2,
  },
  header: { gap: 2 },
  title: { fontSize: responsiveFontSize(17), color: '#0F172A', fontWeight: '800' },
  subtitle: { fontSize: responsiveFontSize(12), color: '#64748B' },
  results: { gap: 8 },
  resultCard: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#F8FAFC',
    padding: 12,
    gap: 8,
  },
  leaderLine: {
    paddingTop: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#CBD5E1',
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
  },
  leaderLabel: { color: '#64748B', fontSize: responsiveFontSize(12) },
  leaderValue: { color: '#0F172A', fontSize: responsiveFontSize(12), fontWeight: '800' },
  organization: { gap: 16 },
  executive: { alignItems: 'center', gap: 8 },
  levelLabel: {
    color: '#64748B',
    fontSize: responsiveFontSize(11),
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  divider: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  dividerLine: { flex: 1, height: 1, backgroundColor: '#E2E8F0' },
  dividerText: {
    color: '#64748B',
    fontSize: responsiveFontSize(11),
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  areas: { gap: 14, paddingBottom: 8 },
  areasWeb: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 16,
    width: '100%',
  },
  area: {
    width: 310,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#D7E4DD',
    backgroundColor: '#F7FAF8',
    padding: 12,
    gap: 12,
  },
  areaHeader: { gap: 8 },
  areaDepartment: {
    color: '#2563EB',
    fontSize: responsiveFontSize(12),
    fontWeight: '900',
    textTransform: 'uppercase',
    letterSpacing: 0.7,
  },
  directReportsLabel: {
    color: '#64748B',
    fontSize: responsiveFontSize(11),
    fontWeight: '800',
    paddingTop: 2,
  },
  directReports: { gap: 10 },
  team: {
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#FFFFFF',
    padding: 10,
    gap: 10,
  },
  teamMembers: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#E2E8F0',
    paddingTop: 10,
    gap: 8,
  },
  teamLabel: { color: '#64748B', fontSize: responsiveFontSize(11), fontWeight: '800' },
  membersGrid: { gap: 8 },
  memberCard: {
    borderRadius: 16,
    backgroundColor: '#F3F7F5',
    padding: 10,
  },
  personCard: {
    minWidth: 190,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#FFFFFF',
    padding: 12,
    alignItems: 'center',
  },
  personCardHighlight: {
    width: 260,
    backgroundColor: '#EFF6FF',
    borderColor: '#9DC3B5',
  },
  personCardCompact: {
    minWidth: 0,
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  avatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#2563EB',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  avatarHighlight: {
    width: 50,
    height: 50,
    borderRadius: 25,
  },
  avatarText: { color: '#FFFFFF', fontSize: responsiveFontSize(14), fontWeight: '900' },
  personText: { flex: 1, gap: 2 },
  personTextCentered: { alignItems: 'center' },
  personName: { color: '#0F172A', fontSize: responsiveFontSize(13), fontWeight: '900' },
  personRole: { color: '#2563EB', fontSize: responsiveFontSize(11), fontWeight: '800' },
  personDepartment: { color: '#64748B', fontSize: responsiveFontSize(10) },
  centered: { textAlign: 'center' },
  empty: { color: '#64748B', fontSize: responsiveFontSize(13) },
});
