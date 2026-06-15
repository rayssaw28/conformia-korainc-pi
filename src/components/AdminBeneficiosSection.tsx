import { responsiveFontSize, responsiveLineHeight } from '@/constants/responsive';
import { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Pencil, Plus, X } from 'lucide-react-native';

import {
  BeneficioAdminResponse,
  BeneficioLoteRequest,
  BeneficioRequest,
  FuncionarioResponse,
  TipoBeneficio,
} from '@/api/types';
import { SearchInput } from '@/components/SearchInput';

type Publico = 'TODOS' | 'DEPARTAMENTO' | 'COLABORADOR';

type GrupoBeneficio = {
  chave: string;
  ids: number[];
  funcionarioIds: number[];
  funcionarios: string[];
  tipo: TipoBeneficio;
  valor: number | null;
  descricao: string | null;
};

const TIPOS: { id: TipoBeneficio; label: string }[] = [
  { id: 'VALE_REFEICAO', label: 'Vale-refeição' },
  { id: 'VALE_ALIMENTACAO', label: 'Vale-alimentação' },
  { id: 'VALE_TRANSPORTE', label: 'Vale-transporte' },
  { id: 'PLANO_SAUDE', label: 'Plano de saúde' },
  { id: 'PLANO_ODONTOLOGICO', label: 'Plano odontológico' },
  { id: 'SEGURO_VIDA', label: 'Seguro de vida' },
  { id: 'AUXILIO_CRECHE', label: 'Auxílio-creche' },
  { id: 'OUTRO', label: 'Outro' },
];

export function AdminBeneficiosSection({
  funcionarios,
  beneficios,
  onCadastrar,
  onEditar,
  onRemover,
}: {
  funcionarios: FuncionarioResponse[];
  beneficios: BeneficioAdminResponse[];
  onCadastrar: (request: BeneficioLoteRequest) => Promise<void>;
  onEditar: (ids: number[], request: BeneficioRequest) => Promise<void>;
  onRemover: (ids: number[]) => Promise<void>;
}) {
  const [modalAberto, setModalAberto] = useState(false);
  const [grupoEdicao, setGrupoEdicao] = useState<GrupoBeneficio | null>(null);
  const [grupoRemocao, setGrupoRemocao] = useState<GrupoBeneficio | null>(null);
  const [publico, setPublico] = useState<Publico>('TODOS');
  const [departamento, setDepartamento] = useState('');
  const [busca, setBusca] = useState('');
  const [colaboradorId, setColaboradorId] = useState<number | null>(null);
  const [tipo, setTipo] = useState<TipoBeneficio>('VALE_REFEICAO');
  const [valor, setValor] = useState('');
  const [descricao, setDescricao] = useState('');
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);

  const ativos = useMemo(
    () => funcionarios.filter((funcionario) => funcionario.statusAdmissao === 'ATIVO'),
    [funcionarios],
  );
  const departamentos = useMemo(
    () => Array.from(new Set(
      ativos
        .map((funcionario) => funcionario.departamentoNome)
        .filter((nome): nome is string => Boolean(nome)),
    )).sort((a, b) => a.localeCompare(b, 'pt-BR')),
    [ativos],
  );
  const colaboradoresFiltrados = useMemo(() => {
    const termo = busca.trim().toLocaleLowerCase('pt-BR');
    if (!termo) return [];
    return ativos
      .filter((funcionario) => !departamento || funcionario.departamentoNome === departamento)
      .filter((funcionario) => [
        funcionario.nome,
        funcionario.cargoNome,
        funcionario.departamentoNome,
      ].some((campo) => campo?.toLocaleLowerCase('pt-BR').includes(termo)))
      .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
  }, [ativos, busca, departamento]);
  const grupos = useMemo(() => agruparBeneficios(beneficios), [beneficios]);
  const destinatarios = useMemo(() => {
    if (publico === 'TODOS') return ativos;
    if (publico === 'DEPARTAMENTO') {
      return ativos.filter((funcionario) => departamento
        && funcionario.departamentoNome === departamento);
    }
    return ativos.filter((funcionario) => funcionario.id === colaboradorId);
  }, [ativos, colaboradorId, departamento, publico]);

  function abrirCadastro() {
    setGrupoEdicao(null);
    setPublico('TODOS');
    setDepartamento('');
    setBusca('');
    setColaboradorId(null);
    setTipo('VALE_REFEICAO');
    setValor('');
    setDescricao('');
    setErro(null);
    setModalAberto(true);
  }

  function abrirEdicao(grupo: GrupoBeneficio) {
    setGrupoEdicao(grupo);
    setTipo(grupo.tipo);
    setValor(grupo.valor === null ? '' : String(grupo.valor).replace('.', ','));
    setDescricao(grupo.descricao ?? '');
    setErro(null);
    setModalAberto(true);
  }

  async function salvar() {
    const valorNormalizado = valor.trim()
      ? Number(valor.replace(',', '.'))
      : null;
    if (valorNormalizado !== null && (!Number.isFinite(valorNormalizado) || valorNormalizado < 0)) {
      setErro('Informe um valor válido.');
      return;
    }
    if (!grupoEdicao && !destinatarios.length) {
      setErro('Selecione ao menos um colaborador para receber o benefício.');
      return;
    }

    const request: BeneficioRequest = {
      tipo,
      valor: valorNormalizado,
      descricao: descricao.trim() || null,
    };
    setSalvando(true);
    setErro(null);
    try {
      if (grupoEdicao) {
        await onEditar(grupoEdicao.ids, request);
      } else {
        await onCadastrar({
          ...request,
          funcionarioIds: destinatarios.map((funcionario) => funcionario.id),
        });
      }
      setModalAberto(false);
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível salvar o benefício.');
    } finally {
      setSalvando(false);
    }
  }

  async function remover() {
    if (!grupoRemocao) return;
    setSalvando(true);
    try {
      await onRemover(grupoRemocao.ids);
      setGrupoRemocao(null);
    } catch {
      setGrupoRemocao(null);
    } finally {
      setSalvando(false);
    }
  }

  return (
    <View style={styles.section}>
      <View style={styles.header}>
        <View style={styles.headerText}>
          <Text style={styles.title}>Benefícios de colaboradores</Text>
          <Text style={styles.subtitle}>Cadastro e manutenção dos benefícios oferecidos</Text>
        </View>
        <Pressable
          accessibilityLabel="Adicionar benefício"
          style={styles.addButton}
          onPress={abrirCadastro}
        >
          <Plus color="#FFFFFF" size={20} strokeWidth={2.4} />
        </Pressable>
      </View>

      {grupos.length ? (
        <View style={styles.list}>
          {grupos.map((grupo) => (
            <View key={grupo.chave} style={styles.item}>
              <View style={styles.itemTop}>
                <View style={styles.itemText}>
                  <Text style={styles.itemTitle}>{rotuloTipo(grupo.tipo)}</Text>
                  <Text style={styles.itemMeta}>
                    {grupo.funcionarios.length} colaborador(es)
                    {grupo.valor === null ? '' : ` · ${formatarDinheiro(grupo.valor)}`}
                  </Text>
                </View>
                <Pressable
                  accessibilityLabel={`Editar ${rotuloTipo(grupo.tipo)}`}
                  style={styles.editButton}
                  onPress={() => abrirEdicao(grupo)}
                >
                  <Pencil color="#2563EB" size={16} strokeWidth={2.2} />
                </Pressable>
              </View>
              <Text style={styles.description}>{grupo.descricao || 'Sem descrição'}</Text>
              <Text style={styles.people} numberOfLines={2}>
                {resumirNomes(grupo.funcionarios)}
              </Text>
              <Pressable style={styles.removeButton} onPress={() => setGrupoRemocao(grupo)}>
                <Text style={styles.removeText}>Remover</Text>
              </Pressable>
            </View>
          ))}
        </View>
      ) : (
        <Text style={styles.empty}>Nenhum benefício oferecido.</Text>
      )}

      <Modal
        visible={modalAberto}
        transparent
        animationType="fade"
        onRequestClose={() => setModalAberto(false)}
      >
        <View style={styles.overlay}>
          <View style={styles.modal}>
            <View style={styles.header}>
              <View style={styles.headerText}>
                <Text style={styles.modalTitle}>
                  {grupoEdicao ? 'Editar benefício' : 'Novo benefício'}
                </Text>
                <Text style={styles.subtitle}>
                  {grupoEdicao
                    ? `Alteração para ${grupoEdicao.funcionarios.length} colaborador(es)`
                    : 'Selecione o público e os dados do benefício'}
                </Text>
              </View>
              <Pressable
                accessibilityLabel="Fechar"
                style={styles.closeButton}
                onPress={() => setModalAberto(false)}
              >
                <X color="#64748B" size={19} strokeWidth={2.2} />
              </Pressable>
            </View>

            <ScrollView contentContainerStyle={styles.form}>
              {erro ? <Text style={styles.error}>{erro}</Text> : null}

              {!grupoEdicao ? (
                <>
                  <FieldLabel label="Aplicar para" />
                  <View style={styles.wrap}>
                    {([
                      ['TODOS', 'Todos'],
                      ['DEPARTAMENTO', 'Departamento'],
                      ['COLABORADOR', 'Colaborador'],
                    ] as [Publico, string][]).map(([id, label]) => (
                      <Chip
                        key={id}
                        label={label}
                        selected={publico === id}
                        onPress={() => {
                          setPublico(id);
                          setDepartamento('');
                          setBusca('');
                          setColaboradorId(null);
                        }}
                      />
                    ))}
                  </View>

                  {publico === 'DEPARTAMENTO' || publico === 'COLABORADOR' ? (
                    <>
                      <FieldLabel label="Departamento" />
                      <View style={styles.wrap}>
                        {departamentos.map((item) => (
                          <Chip
                            key={item}
                            label={item}
                            selected={departamento === item}
                            onPress={() => {
                              setDepartamento(item);
                              setColaboradorId(null);
                            }}
                          />
                        ))}
                      </View>
                    </>
                  ) : null}

                  {publico === 'COLABORADOR' ? (
                    <>
                      <FieldLabel label="Pesquisar colaborador" />
                      <SearchInput
                        value={busca}
                        onChangeText={(texto) => {
                          setBusca(texto);
                          setColaboradorId(null);
                        }}
                        placeholder="Nome, cargo ou departamento"
                      />
                      <View style={styles.peopleList}>
                        {colaboradoresFiltrados.map((funcionario) => (
                          <Pressable
                            key={funcionario.id}
                            style={[
                              styles.person,
                              colaboradorId === funcionario.id && styles.personSelected,
                            ]}
                            onPress={() => setColaboradorId(funcionario.id)}
                          >
                            <View style={styles.itemText}>
                              <Text style={styles.personName}>{funcionario.nome}</Text>
                              <Text style={styles.itemMeta}>
                                {funcionario.cargoNome ?? 'Cargo não informado'} ·{' '}
                                {funcionario.departamentoNome ?? 'Sem departamento'}
                              </Text>
                            </View>
                          </Pressable>
                        ))}
                      </View>
                    </>
                  ) : null}

                  <Text style={styles.selectionCount}>
                    {destinatarios.length} colaborador(es) selecionado(s)
                  </Text>
                </>
              ) : null}

              <FieldLabel label="Tipo de benefício" />
              <View style={styles.wrap}>
                {TIPOS.map((item) => (
                  <Chip
                    key={item.id}
                    label={item.label}
                    selected={tipo === item.id}
                    onPress={() => setTipo(item.id)}
                  />
                ))}
              </View>

              <FieldLabel label="Valor mensal (opcional)" />
              <TextInput
                style={styles.input}
                value={valor}
                onChangeText={setValor}
                keyboardType="decimal-pad"
                placeholder="0,00"
                placeholderTextColor="#94A3B8"
              />

              <FieldLabel label="Descrição (opcional)" />
              <TextInput
                style={[styles.input, styles.textArea]}
                value={descricao}
                onChangeText={setDescricao}
                multiline
                maxLength={255}
                textAlignVertical="top"
                placeholder="Detalhes do benefício"
                placeholderTextColor="#94A3B8"
              />
            </ScrollView>

            <View style={styles.actions}>
              <Pressable style={styles.cancelButton} onPress={() => setModalAberto(false)}>
                <Text style={styles.cancelText}>Cancelar</Text>
              </Pressable>
              <Pressable style={styles.saveButton} disabled={salvando} onPress={salvar}>
                {salvando
                  ? <ActivityIndicator color="#FFF" />
                  : <Text style={styles.saveText}>Salvar</Text>}
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      <Modal
        visible={Boolean(grupoRemocao)}
        transparent
        animationType="fade"
        onRequestClose={() => setGrupoRemocao(null)}
      >
        <View style={styles.overlay}>
          <View style={styles.confirmModal}>
            <Text style={styles.modalTitle}>Remover benefício?</Text>
            <Text style={styles.description}>
              O benefício será removido de {grupoRemocao?.funcionarios.length ?? 0} colaborador(es).
            </Text>
            <View style={styles.actions}>
              <Pressable style={styles.cancelButton} onPress={() => setGrupoRemocao(null)}>
                <Text style={styles.cancelText}>Cancelar</Text>
              </Pressable>
              <Pressable style={styles.dangerButton} disabled={salvando} onPress={remover}>
                <Text style={[styles.saveText, styles.actionTextRegular]}>
                  {salvando ? 'Removendo...' : 'Remover'}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

function Chip({
  label,
  selected,
  onPress,
}: {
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

function FieldLabel({ label }: { label: string }) {
  return <Text style={styles.label}>{label}</Text>;
}

function agruparBeneficios(beneficios: BeneficioAdminResponse[]): GrupoBeneficio[] {
  const grupos = new Map<string, GrupoBeneficio>();
  beneficios.forEach((beneficio) => {
    const chave = JSON.stringify([
      beneficio.tipo,
      beneficio.valor,
      beneficio.descricao?.trim() || null,
    ]);
    const atual = grupos.get(chave);
    if (atual) {
      atual.ids.push(beneficio.id);
      atual.funcionarioIds.push(beneficio.funcionarioId);
      atual.funcionarios.push(beneficio.funcionarioNome);
      return;
    }
    grupos.set(chave, {
      chave,
      ids: [beneficio.id],
      funcionarioIds: [beneficio.funcionarioId],
      funcionarios: [beneficio.funcionarioNome],
      tipo: beneficio.tipo,
      valor: beneficio.valor,
      descricao: beneficio.descricao,
    });
  });
  return [...grupos.values()].sort((a, b) => rotuloTipo(a.tipo)
    .localeCompare(rotuloTipo(b.tipo), 'pt-BR'));
}

function rotuloTipo(tipo: TipoBeneficio): string {
  return TIPOS.find((item) => item.id === tipo)?.label ?? tipo.replace(/_/g, ' ');
}

function resumirNomes(nomes: string[]): string {
  const ordenados = [...nomes].sort((a, b) => a.localeCompare(b, 'pt-BR'));
  if (ordenados.length <= 3) return ordenados.join(', ');
  return `${ordenados.slice(0, 3).join(', ')} e mais ${ordenados.length - 3}`;
}

function formatarDinheiro(valor: number): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(valor);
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
    shadowRadius: 18,
    elevation: 2,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
  },
  headerText: { flex: 1, gap: 2 },
  title: { color: '#0F172A', fontSize: responsiveFontSize(19), fontWeight: '900', letterSpacing: -0.4 },
  subtitle: { color: '#64748B', fontSize: responsiveFontSize(12) },
  addButton: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#2563EB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  list: { gap: 10 },
  item: {
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 16,
    backgroundColor: '#FFFFFF',
    padding: 15,
    gap: 8,
  },
  itemTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  itemText: { flex: 1, gap: 3 },
  itemTitle: { color: '#0F172A', fontSize: responsiveFontSize(14), fontWeight: '800' },
  itemMeta: { color: '#64748B', fontSize: responsiveFontSize(11) },
  description: { color: '#475569', fontSize: responsiveFontSize(12), lineHeight: responsiveLineHeight(18) },
  people: { color: '#64748B', fontSize: responsiveFontSize(11), lineHeight: responsiveLineHeight(16) },
  editButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFF',
  },
  removeButton: {
    alignSelf: 'flex-start',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#FECDD3',
    backgroundColor: '#FFF',
    paddingHorizontal: 11,
    paddingVertical: 7,
  },
  removeText: { color: '#BE123C', fontSize: responsiveFontSize(11), fontWeight: '400' },
  empty: { color: '#64748B', fontSize: responsiveFontSize(13) },
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(15,23,42,0.58)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  modal: {
    width: '100%',
    maxWidth: 760,
    maxHeight: '92%',
    borderRadius: 24,
    backgroundColor: '#FFF',
    padding: 22,
    gap: 16,
  },
  confirmModal: {
    width: '100%',
    maxWidth: 430,
    borderRadius: 24,
    backgroundColor: '#FFF',
    padding: 18,
    gap: 14,
  },
  modalTitle: { color: '#0F172A', fontSize: responsiveFontSize(19), fontWeight: '900' },
  closeButton: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F1F5F9',
  },
  form: { gap: 11, paddingBottom: 2 },
  label: { color: '#475569', fontSize: responsiveFontSize(13), fontWeight: '800', marginTop: 3 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 18,
    backgroundColor: '#FFF',
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  chipSelected: { borderColor: '#2563EB', backgroundColor: '#EFF6FF' },
  chipText: { color: '#64748B', fontSize: responsiveFontSize(12), fontWeight: '700' },
  chipTextSelected: { color: '#2563EB' },
  input: {
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 16,
    backgroundColor: '#FFF',
    color: '#0F172A',
    fontSize: responsiveFontSize(13),
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  textArea: { minHeight: 85 },
  peopleList: { gap: 7 },
  person: {
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 16,
    backgroundColor: '#F8FAFC',
    padding: 10,
  },
  personSelected: { borderColor: '#2563EB', backgroundColor: '#EFF6FF' },
  personName: { color: '#0F172A', fontSize: responsiveFontSize(13), fontWeight: '800' },
  selectionCount: { color: '#2563EB', fontSize: responsiveFontSize(12), fontWeight: '800' },
  error: {
    borderRadius: 12,
    backgroundColor: '#FFF1F2',
    color: '#BE123C',
    fontSize: responsiveFontSize(12),
    padding: 10,
  },
  actions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 9,
  },
  cancelButton: {
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  cancelText: { color: '#64748B', fontSize: responsiveFontSize(12), fontWeight: '800' },
  saveButton: {
    minWidth: 100,
    borderRadius: 16,
    backgroundColor: '#2563EB',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  dangerButton: {
    minWidth: 100,
    borderRadius: 16,
    backgroundColor: '#E11D48',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  saveText: { color: '#FFF', fontSize: responsiveFontSize(12), fontWeight: '800' },
  actionTextRegular: { fontWeight: '400' },
});
