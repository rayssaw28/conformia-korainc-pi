import { responsiveFontSize, responsiveLineHeight } from '@/constants/responsive';
import { useMemo, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import { isAxiosError } from 'axios';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Paperclip,
  Plus,
} from 'lucide-react-native';

import { api } from '@/api/client';
import { baixarArquivo } from '@/api/download';
import {
  ApiError,
  DemonstrativoHoleriteResponse,
  FuncionarioResponse,
} from '@/api/types';
import { SearchInput } from '@/components/SearchInput';

type Arquivo = { uri: string; name: string; type: string };

const MESES = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro',
];

export function HoleritesSection({
  demonstrativos,
  funcionarios,
  funcionarioId,
  isAdmin,
  modoGeral = false,
  onAtualizar,
}: {
  demonstrativos: DemonstrativoHoleriteResponse[];
  funcionarios: FuncionarioResponse[];
  funcionarioId: number | null;
  isAdmin: boolean;
  modoGeral?: boolean;
  onAtualizar: () => Promise<void>;
}) {
  const hoje = useMemo(() => new Date(), []);
  const colaboradores = useMemo(
    () => funcionarios.filter((item) => item.perfil !== 'ADMIN'),
    [funcionarios],
  );
  const departamentos = useMemo(
    () => [...new Set(colaboradores.map((item) => item.departamentoNome).filter(Boolean))]
      .sort((a, b) => String(a).localeCompare(String(b), 'pt-BR')) as string[],
    [colaboradores],
  );

  const [aberto, setAberto] = useState(false);
  const [competenciaAberta, setCompetenciaAberta] = useState(false);
  const [alvoId, setAlvoId] = useState('');
  const [departamento, setDepartamento] = useState('');
  const [busca, setBusca] = useState('');
  const [buscaLista, setBuscaLista] = useState('');
  const [departamentoLista, setDepartamentoLista] = useState('');
  const [colaboradorListaId, setColaboradorListaId] = useState('');
  const [mes, setMes] = useState(hoje.getMonth() + 1);
  const [ano, setAno] = useState(hoje.getFullYear());
  const [arquivo, setArquivo] = useState<Arquivo | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);

  const demonstrativosOrdenados = useMemo(
    () => demonstrativos
      .filter((item) => modoGeral || item.funcionarioId === funcionarioId)
      .sort((a, b) => b.ano - a.ano || b.mes - a.mes || a.funcionarioNome.localeCompare(b.funcionarioNome, 'pt-BR')),
    [demonstrativos, funcionarioId, modoGeral],
  );

  const demonstrativosFiltrados = useMemo(() => {
    if (!modoGeral) return demonstrativosOrdenados;
    if (!departamentoLista) return [];
    return demonstrativosOrdenados.filter((item) => (
      item.departamentoNome === departamentoLista
      && (!colaboradorListaId || item.funcionarioId === Number(colaboradorListaId))
    ));
  }, [colaboradorListaId, demonstrativosOrdenados, departamentoLista, modoGeral]);

  const demonstrativoAtual = modoGeral && !colaboradorListaId
    ? null
    : demonstrativosFiltrados[0] ?? null;

  const colaboradoresLista = useMemo(() => {
    const termo = buscaLista.trim().toLocaleLowerCase('pt-BR');
    if (!departamentoLista) return [];
    return colaboradores
      .filter((item) => item.departamentoNome === departamentoLista)
      .filter((item) => !termo
        || `${item.nome} ${item.cargoNome ?? ''}`.toLocaleLowerCase('pt-BR').includes(termo))
      .sort(ordenarColaboradores);
  }, [buscaLista, colaboradores, departamentoLista]);

  const colaboradoresEnvio = useMemo(() => {
    const termo = busca.trim().toLocaleLowerCase('pt-BR');
    if (!departamento) return [];
    return colaboradores
      .filter((item) => item.departamentoNome === departamento)
      .filter((item) => !termo
        || `${item.nome} ${item.cargoNome ?? ''}`.toLocaleLowerCase('pt-BR').includes(termo))
      .sort(ordenarColaboradores);
  }, [busca, colaboradores, departamento]);

  function abrirEnvio() {
    const colaboradorAtual = colaboradores.find((item) => item.id === funcionarioId);
    setAlvoId(modoGeral ? '' : String(funcionarioId ?? ''));
    setDepartamento(modoGeral ? '' : colaboradorAtual?.departamentoNome ?? '');
    setBusca('');
    setArquivo(null);
    setErro(null);
    setAberto(true);
  }

  async function selecionarArquivo() {
    const resultado = await DocumentPicker.getDocumentAsync({
      type: 'application/pdf',
      copyToCacheDirectory: true,
    });
    if (!resultado.canceled && resultado.assets?.length) {
      const asset = resultado.assets[0];
      setArquivo({
        uri: asset.uri,
        name: asset.name,
        type: asset.mimeType ?? 'application/pdf',
      });
    }
  }

  async function enviar() {
    if (!departamento || !alvoId || !arquivo) {
      setErro('Selecione departamento, colaborador, competência e PDF.');
      return;
    }
    setSalvando(true);
    setErro(null);
    try {
      const form = new FormData();
      form.append('mes', String(mes));
      form.append('ano', String(ano));
      form.append('file', arquivo as never);
      await api.post(`/api/funcionarios/${alvoId}/holerites`, form, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setAberto(false);
      setDepartamentoLista(departamento);
      setColaboradorListaId(alvoId);
      await onAtualizar();
    } catch (e) {
      setErro(mensagemErro(e, 'Não foi possível enviar o holerite.'));
    } finally {
      setSalvando(false);
    }
  }

  async function remover(id: number) {
    try {
      await api.delete(`/api/holerites/${id}`);
      await onAtualizar();
    } catch (e) {
      setErro(mensagemErro(e, 'Não foi possível remover o holerite.'));
    }
  }

  return (
    <View style={styles.section}>
      <View style={styles.header}>
        <View style={styles.headerText}>
          <Text style={styles.title}>{modoGeral ? 'Holerite dos funcionários' : 'Meu holerite'}</Text>
          <Text style={styles.subtitle}>Folha de pagamento explicada por competência</Text>
        </View>
        {isAdmin ? (
          <Pressable style={styles.add} onPress={abrirEnvio}>
            <Plus color="#FFFFFF" size={22} strokeWidth={2.4} />
          </Pressable>
        ) : null}
      </View>

      {erro ? <Text style={styles.error}>{erro}</Text> : null}

      {modoGeral ? (
        <View style={styles.browser}>
          <SearchInput
            value={buscaLista}
            onChangeText={setBuscaLista}
            placeholder="Pesquisar funcionário por nome ou cargo"
            placeholderTextColor="#94A3B8"
          />
          <Text style={styles.filterLabel}>1. Selecione o departamento</Text>
          <View style={styles.chips}>
            {departamentos.map((item) => (
              <Chip key={item} label={item} selected={departamentoLista === item}
                onPress={() => {
                  setDepartamentoLista(item);
                  setColaboradorListaId('');
                }} />
            ))}
          </View>
          {departamentoLista ? (
            <>
              <Text style={styles.filterLabel}>2. Selecione o colaborador</Text>
              {colaboradoresLista.length ? (
                <View style={styles.chips}>
                  {colaboradoresLista.map((item) => (
                    <Chip
                      key={item.id}
                      label={item.nome}
                      selected={colaboradorListaId === String(item.id)}
                      onPress={() => setColaboradorListaId(String(item.id))}
                    />
                  ))}
                </View>
              ) : (
                <Text style={styles.empty}>Nenhum colaborador encontrado neste departamento.</Text>
              )}
            </>
          ) : (
            <Text style={styles.empty}>Selecione primeiro um departamento.</Text>
          )}
        </View>
      ) : null}

      {modoGeral && departamentoLista ? (
        <ResumoGestor demonstrativos={demonstrativosFiltrados} />
      ) : null}

      {demonstrativoAtual ? (
        <DemonstrativoCard
          item={demonstrativoAtual}
          isAdmin={isAdmin}
          onRemover={remover}
        />
      ) : (
        <Text style={styles.empty}>
          {modoGeral && !colaboradorListaId
            ? 'Selecione um colaborador para visualizar os valores do holerite.'
            : 'Nenhum demonstrativo disponível.'}
        </Text>
      )}

      {modoGeral && !colaboradorListaId && demonstrativosFiltrados.length > 1 ? (
        <View style={styles.table}>
          <Text style={styles.tableTitle}>Colaboradores do departamento</Text>
          {demonstrativosFiltrados.map((item) => (
            <View key={`${item.funcionarioId}-${item.mes}-${item.ano}`} style={styles.tableRow}>
              <View style={styles.tablePerson}>
                <Text style={styles.tableName}>{item.funcionarioNome}</Text>
                <Text style={styles.itemSubtitle}>{item.cargoNome ?? 'Cargo não informado'}</Text>
              </View>
              <Text style={styles.tableMoney}>{formatarDinheiro(item.salarioLiquido)}</Text>
              <Text style={[styles.tableFlag, item.qtdDiasFalta > 0 && styles.tableFlagAlert]}>
                {item.qtdDiasFalta > 0 ? `${item.qtdDiasFalta} falta(s)` : 'Sem faltas'}
              </Text>
            </View>
          ))}
        </View>
      ) : null}

      <Modal visible={aberto} transparent animationType="fade" onRequestClose={() => setAberto(false)}>
        <View style={styles.overlay}>
          <View style={styles.modal}>
            <Text style={styles.modalTitle}>Enviar holerite PDF</Text>
            {erro ? <Text style={styles.error}>{erro}</Text> : null}
            <Text style={styles.label}>Departamento *</Text>
            <View style={styles.chips}>
              {departamentos.map((item) => (
                <Chip key={item} label={item} selected={departamento === item}
                  onPress={() => {
                    setDepartamento(item);
                    setAlvoId('');
                  }} />
              ))}
            </View>
            {departamento ? (
              <>
                <Text style={styles.label}>Colaborador *</Text>
                <SearchInput value={busca} onChangeText={setBusca}
                  placeholder="Pesquisar por nome" placeholderTextColor="#94A3B8" />
                <ListaColaboradores
                  colaboradores={colaboradoresEnvio}
                  selecionadoId={alvoId}
                  onSelecionar={setAlvoId}
                />
              </>
            ) : (
              <Text style={styles.empty}>Selecione primeiro o departamento.</Text>
            )}
            <Text style={styles.label}>Competência</Text>
            <Pressable style={styles.selector} onPress={() => setCompetenciaAberta(true)}>
              <Text style={styles.selectorText}>{MESES[mes - 1]} de {ano}</Text>
            </Pressable>
            <Text style={styles.label}>PDF *</Text>
            <Pressable style={styles.file} onPress={selecionarArquivo}>
              <Paperclip color="#2563EB" size={17} strokeWidth={2.2} />
              <Text style={styles.fileText}>{arquivo?.name ?? 'Selecionar PDF'}</Text>
            </Pressable>
            <View style={styles.footer}>
              <Pressable style={styles.cancel} onPress={() => setAberto(false)}>
                <Text style={styles.cancelText}>Cancelar</Text>
              </Pressable>
              <Pressable style={styles.save} disabled={salvando} onPress={enviar}>
                <Text style={styles.saveText}>{salvando ? 'Enviando...' : 'Enviar'}</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      <Modal visible={competenciaAberta} transparent animationType="fade"
        onRequestClose={() => setCompetenciaAberta(false)}>
        <View style={styles.overlay}>
          <View style={styles.competencia}>
            <View style={styles.yearRow}>
              <Pressable
                accessibilityLabel="Ano anterior"
                style={styles.yearButton}
                onPress={() => setAno((valor) => valor - 1)}
              >
                <ChevronLeft color="#2563EB" size={22} strokeWidth={2.3} />
              </Pressable>
              <Text style={styles.modalTitle}>{ano}</Text>
              <Pressable
                accessibilityLabel="Próximo ano"
                style={styles.yearButton}
                onPress={() => setAno((valor) => valor + 1)}
              >
                <ChevronRight color="#2563EB" size={22} strokeWidth={2.3} />
              </Pressable>
            </View>
            <View style={styles.monthGrid}>
              {MESES.map((nome, index) => (
                <Pressable key={nome}
                  style={[styles.month, mes === index + 1 && styles.monthSelected]}
                  onPress={() => {
                    setMes(index + 1);
                    setCompetenciaAberta(false);
                  }}>
                  <Text style={[styles.monthText, mes === index + 1 && styles.monthTextSelected]}>
                    {nome.slice(0, 3)}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

function DemonstrativoCard({
  item,
  isAdmin,
  onRemover,
}: {
  item: DemonstrativoHoleriteResponse;
  isAdmin: boolean;
  onRemover: (id: number) => void;
}) {
  const adicionais = [
    ['Comissão', item.comissao],
    ['Insalubridade', item.adicionalInsalubridade],
    ['Periculosidade', item.adicionalPericulosidade],
    ['Adicional noturno', item.adicionalNoturno],
    ['Hora extra', item.horaExtra],
  ];

  return (
    <View style={styles.detail}>
      <View style={styles.detailHeader}>
        <View style={styles.itemText}>
          <Text style={styles.detailName}>{item.funcionarioNome}</Text>
          <Text style={styles.itemSubtitle}>
            {item.cargoNome ?? 'Cargo não informado'} - {String(item.mes).padStart(2, '0')}/{item.ano}
          </Text>
        </View>
        <View style={styles.netBox}>
          <Text style={styles.netLabel}>Líquido</Text>
          <Text style={styles.netValue}>{formatarDinheiro(item.salarioLiquido)}</Text>
        </View>
      </View>

      <Text style={[styles.alert, item.qtdDiasFalta > 0 && styles.alertDanger]}>
        {item.alertaPrincipal}
      </Text>
      <Text style={styles.explain}>{item.resumoCalculo}</Text>

      <View style={styles.kpiGrid}>
        <Kpi label="Base" value={formatarDinheiro(item.salarioBase)} />
        <Kpi label="Bruto" value={formatarDinheiro(item.salarioBruto)} />
        <Kpi label="INSS" value={`-${formatarDinheiro(item.descontoInss)}`} tone="danger" />
        <Kpi label="IRRF" value={`-${formatarDinheiro(item.descontoIrrf)}`} tone="danger" />
        <Kpi label="FGTS" value={formatarDinheiro(item.fgts)} />
        <Kpi label="Faltas" value={`-${formatarDinheiro(item.descontoFaltas)}`} tone={item.qtdDiasFalta > 0 ? 'danger' : 'normal'} />
      </View>

      {item.arquivo ? (
        <View style={styles.officialFile}>
          <View style={styles.itemText}>
            <Text style={styles.itemTitle}>PDF oficial anexado</Text>
            <Text style={styles.itemSubtitle}>{item.arquivo.nomeArquivo}</Text>
          </View>
          <View style={styles.actions}>
            <Pressable style={styles.download}
              onPress={() => baixarArquivo(`/api/holerites/${item.arquivo?.id}/download`, item.arquivo?.nomeArquivo ?? 'holerite.pdf')}>
              <Download color="#2563EB" size={15} strokeWidth={2.2} />
              <Text style={styles.downloadText}>Baixar</Text>
            </Pressable>
            {isAdmin ? (
              <Pressable style={styles.remove} onPress={() => item.arquivo && onRemover(item.arquivo.id)}>
                <Text style={styles.removeText}>Remover</Text>
              </Pressable>
            ) : null}
          </View>
        </View>
      ) : (
        <Text style={styles.noFile}>Nenhum PDF anexado a este demonstrativo.</Text>
      )}

      <View style={styles.columns}>
        <View style={styles.column}>
          <Text style={styles.tableTitle}>O que somou</Text>
          <Linha label="Salário base" value={item.salarioBase} />
          {adicionais.map(([label, value]) => (
            <Linha key={label} label={String(label)} value={Number(value)} muted={Number(value) === 0} />
          ))}
        </View>
        <View style={styles.column}>
          <Text style={styles.tableTitle}>O que descontou</Text>
          <Linha label="INSS" value={item.descontoInss} danger />
          <Linha label="IRRF" value={item.descontoIrrf} danger />
          <Linha label="Faltas" value={item.descontoFaltas} danger muted={item.descontoFaltas === 0} />
        </View>
      </View>

      <View style={styles.absenceBox}>
        <Text style={styles.tableTitle}>Dias de falta</Text>
        {item.diasFalta.length ? (
          <View style={styles.absenceChips}>
            {item.diasFalta.map((dia) => (
              <Text key={dia} style={styles.absenceChip}>{formatarData(dia)}</Text>
            ))}
          </View>
        ) : (
          <Text style={styles.empty}>Nenhuma falta registrada nesta competência.</Text>
        )}
      </View>

    </View>
  );
}

function ResumoGestor({ demonstrativos }: { demonstrativos: DemonstrativoHoleriteResponse[] }) {
  const totalLiquido = demonstrativos.reduce((total, item) => total + item.salarioLiquido, 0);
  const totalFaltas = demonstrativos.reduce((total, item) => total + item.qtdDiasFalta, 0);
  const totalFgts = demonstrativos.reduce((total, item) => total + item.fgts, 0);
  return (
    <View style={styles.summary}>
      <Kpi label="Funcionários" value={String(demonstrativos.length)} />
      <Kpi label="Líquido total" value={formatarDinheiro(totalLiquido)} />
      <Kpi label="FGTS total" value={formatarDinheiro(totalFgts)} />
      <Kpi label="Faltas" value={String(totalFaltas)} tone={totalFaltas > 0 ? 'danger' : 'normal'} />
    </View>
  );
}

function Kpi({ label, value, tone = 'normal' }: { label: string; value: string; tone?: 'normal' | 'danger' }) {
  return (
    <View style={[styles.kpi, tone === 'danger' && styles.kpiDanger]}>
      <Text style={styles.kpiLabel}>{label}</Text>
      <Text style={[styles.kpiValue, tone === 'danger' && styles.kpiValueDanger]}>{value}</Text>
    </View>
  );
}

function Linha({ label, value, danger = false, muted = false }: {
  label: string;
  value: number;
  danger?: boolean;
  muted?: boolean;
}) {
  return (
    <View style={[styles.line, muted && styles.lineMuted]}>
      <Text style={styles.lineLabel}>{label}</Text>
      <Text style={[styles.lineValue, danger && styles.lineDanger]}>
        {danger ? '-' : '+'}{formatarDinheiro(value)}
      </Text>
    </View>
  );
}

function ListaColaboradores({
  colaboradores,
  selecionadoId,
  onSelecionar,
}: {
  colaboradores: FuncionarioResponse[];
  selecionadoId: string;
  onSelecionar: (id: string) => void;
}) {
  return (
    <ScrollView style={styles.people}>
      {colaboradores.map((item) => (
        <Pressable key={item.id}
          style={[styles.person, selecionadoId === String(item.id) && styles.personSelected]}
          onPress={() => onSelecionar(String(item.id))}>
          <Text style={styles.itemTitle}>{item.nome}</Text>
          <Text style={styles.itemSubtitle}>{item.cargoNome ?? 'Cargo não informado'}</Text>
        </Pressable>
      ))}
    </ScrollView>
  );
}

function Chip({ label, selected, onPress }: {
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable style={[styles.chip, selected && styles.chipSelected]} onPress={onPress}>
      <Text style={[styles.chipText, selected && styles.chipTextSelected]}>{label}</Text>
    </Pressable>
  );
}

function ordenarColaboradores(a: FuncionarioResponse, b: FuncionarioResponse) {
  const cargo = (a.cargoNome ?? '').localeCompare(b.cargoNome ?? '', 'pt-BR');
  return cargo || a.nome.localeCompare(b.nome, 'pt-BR');
}

function mensagemErro(e: unknown, fallback: string): string {
  if (isAxiosError(e)) return (e.response?.data as ApiError | undefined)?.message ?? fallback;
  return fallback;
}

function formatarDinheiro(valor: number): string {
  return valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

function formatarData(valor: string): string {
  const data = new Date(`${valor}T12:00:00`);
  if (Number.isNaN(data.getTime())) return valor;
  return data.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
}

const styles = StyleSheet.create({
  section: {
    backgroundColor: '#FFF',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 20,
    gap: 16,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.05,
    shadowRadius: 14,
    elevation: 2,
  },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 },
  headerText: { flex: 1, gap: 2 },
  title: { color: '#0F172A', fontSize: responsiveFontSize(18), fontWeight: '900' },
  subtitle: { color: '#64748B', fontSize: responsiveFontSize(13) },
  add: { width: 42, height: 42, borderRadius: 21, backgroundColor: '#2563EB', alignItems: 'center', justifyContent: 'center' },
  browser: { gap: 9 },
  filterLabel: { color: '#475569', fontSize: responsiveFontSize(12), fontWeight: '900' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 999, paddingHorizontal: 11, paddingVertical: 8, backgroundColor: '#FFF' },
  chipSelected: { backgroundColor: '#2563EB', borderColor: '#2563EB' },
  chipText: { color: '#475569', fontSize: responsiveFontSize(11), fontWeight: '800' },
  chipTextSelected: { color: '#FFF' },
  summary: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  kpiGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  kpi: { minWidth: 128, flexGrow: 1, borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 16, padding: 12, backgroundColor: '#FFFFFF', gap: 5 },
  kpiDanger: { backgroundColor: '#FFF4ED', borderColor: '#F0B58E' },
  kpiLabel: { color: '#64748B', fontSize: responsiveFontSize(11), fontWeight: '900', textTransform: 'uppercase' },
  kpiValue: { color: '#047857', fontSize: responsiveFontSize(16), fontWeight: '900' },
  kpiValueDanger: { color: '#BF3D2E' },
  detail: { borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 20, padding: 16, gap: 14, backgroundColor: '#F8FAFC' },
  detailHeader: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, alignItems: 'flex-start' },
  detailName: { color: '#0F172A', fontSize: responsiveFontSize(20), fontWeight: '900' },
  netBox: { backgroundColor: '#ECFDF5', borderRadius: 16, padding: 12, minWidth: 150, alignItems: 'flex-end', borderWidth: 1, borderColor: '#B6E0CB' },
  netLabel: { color: '#527167', fontSize: responsiveFontSize(10), fontWeight: '900', textTransform: 'uppercase' },
  netValue: { color: '#047857', fontSize: responsiveFontSize(20), fontWeight: '900' },
  alert: { color: '#047857', backgroundColor: '#ECFDF5', borderRadius: 16, padding: 12, fontSize: responsiveFontSize(13), fontWeight: '900', borderLeftWidth: 5, borderLeftColor: '#2563EB' },
  alertDanger: { color: '#BE123C', backgroundColor: '#FFF1F2', borderLeftColor: '#E11D48' },
  explain: { color: '#475569', fontSize: responsiveFontSize(14), lineHeight: responsiveLineHeight(21) },
  columns: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  column: { flex: 1, minWidth: 240, borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 16, padding: 12, gap: 8, backgroundColor: '#FFF' },
  tableTitle: { color: '#0F172A', fontSize: responsiveFontSize(14), fontWeight: '900' },
  line: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#E2E8F0', paddingVertical: 7, gap: 10 },
  lineMuted: { opacity: 0.48 },
  lineLabel: { color: '#475569', fontSize: responsiveFontSize(13), flex: 1 },
  lineValue: { color: '#047857', fontSize: responsiveFontSize(13), fontWeight: '900' },
  lineDanger: { color: '#BF3D2E' },
  absenceBox: { borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 16, padding: 12, gap: 8, backgroundColor: '#FFF' },
  absenceChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  absenceChip: { color: '#BE123C', backgroundColor: '#FFF1F2', borderRadius: 999, paddingHorizontal: 11, paddingVertical: 7, fontSize: responsiveFontSize(12), fontWeight: '900' },
  officialFile: { borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 16, padding: 12, flexDirection: 'row', gap: 10, alignItems: 'center', backgroundColor: '#FFF' },
  table: { borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 16, padding: 12, gap: 8, backgroundColor: '#FFFFFF' },
  tableRow: { flexDirection: 'row', alignItems: 'center', gap: 8, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#E2E8F0', paddingVertical: 10 },
  tablePerson: { flex: 1, minWidth: 120 },
  tableName: { color: '#0F172A', fontSize: responsiveFontSize(13), fontWeight: '900' },
  tableMoney: { color: '#047857', fontSize: responsiveFontSize(13), fontWeight: '900', minWidth: 104, textAlign: 'right' },
  tableFlag: { color: '#2563EB', backgroundColor: '#EFF6FF', borderRadius: 999, paddingHorizontal: 8, paddingVertical: 5, fontSize: responsiveFontSize(10), fontWeight: '900', overflow: 'hidden' },
  tableFlagAlert: { color: '#BE123C', backgroundColor: '#FFF1F2' },
  itemText: { flex: 1, gap: 2 },
  itemTitle: { color: '#0F172A', fontSize: responsiveFontSize(14), fontWeight: '900' },
  itemSubtitle: { color: '#64748B', fontSize: responsiveFontSize(12) },
  actions: { flexDirection: 'row', gap: 6 },
  download: { paddingHorizontal: 11, paddingVertical: 9, borderRadius: 12, backgroundColor: '#EFF6FF', flexDirection: 'row', alignItems: 'center', gap: 6 },
  downloadText: { color: '#2563EB', fontSize: responsiveFontSize(11), fontWeight: '800' },
  remove: { paddingHorizontal: 11, paddingVertical: 9, borderRadius: 12, backgroundColor: '#FFF1F2' },
  removeText: { color: '#BE123C', fontSize: responsiveFontSize(11), fontWeight: '400' },
  noFile: { color: '#64748B', fontSize: responsiveFontSize(12), borderWidth: 1, borderStyle: 'dashed', borderColor: '#C9DAD2', borderRadius: 16, padding: 11, backgroundColor: '#FFF' },
  empty: { color: '#64748B', fontSize: responsiveFontSize(13) },
  overlay: { flex: 1, backgroundColor: 'rgba(15,23,42,0.58)', alignItems: 'center', justifyContent: 'center', padding: 20 },
  modal: { width: '100%', maxWidth: 620, maxHeight: '92%', borderRadius: 24, backgroundColor: '#FFF', padding: 16, gap: 10 },
  modalTitle: { color: '#0F172A', fontSize: responsiveFontSize(18), fontWeight: '900' },
  label: { color: '#475569', fontSize: responsiveFontSize(12), fontWeight: '800' },
  people: { maxHeight: 220 },
  person: { borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 16, padding: 9, marginBottom: 6 },
  personSelected: { borderColor: '#2563EB', backgroundColor: '#EFF6FF' },
  selector: { borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 16, padding: 11 },
  selectorText: { color: '#0F172A', fontSize: responsiveFontSize(13) },
  file: { borderWidth: 1, borderStyle: 'dashed', borderColor: '#93C5FD', borderRadius: 16, padding: 12, flexDirection: 'row', alignItems: 'center', gap: 8 },
  fileText: { color: '#2563EB', fontSize: responsiveFontSize(12), fontWeight: '800' },
  footer: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8 },
  cancel: { borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 16, paddingHorizontal: 15, paddingVertical: 10 },
  cancelText: { color: '#334155', fontSize: responsiveFontSize(12), fontWeight: '800' },
  save: { backgroundColor: '#2563EB', borderRadius: 16, paddingHorizontal: 15, paddingVertical: 10 },
  saveText: { color: '#FFF', fontSize: responsiveFontSize(12), fontWeight: '800' },
  error: { color: '#BE123C', backgroundColor: '#FFF1F2', borderRadius: 16, padding: 10, fontSize: responsiveFontSize(12) },
  competencia: { width: '100%', maxWidth: 420, borderRadius: 12, backgroundColor: '#FFF', padding: 18, gap: 16 },
  yearRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  yearButton: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: '#EFF6FF' },
  monthGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  month: { width: '30%', flexGrow: 1, borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 16, paddingVertical: 12, alignItems: 'center' },
  monthSelected: { backgroundColor: '#2563EB', borderColor: '#2563EB' },
  monthText: { color: '#475569', fontSize: responsiveFontSize(12), fontWeight: '800' },
  monthTextSelected: { color: '#FFF' },
});
