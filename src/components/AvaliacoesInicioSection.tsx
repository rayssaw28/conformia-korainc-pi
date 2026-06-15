import { responsiveFontSize, responsiveLineHeight } from '@/constants/responsive';
import { useCallback, useEffect, useMemo, useState } from 'react';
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
import { isAxiosError } from 'axios';
import { Plus, X } from 'lucide-react-native';

import { api } from '@/api/client';
import {
  ApiError,
  AvaliacaoResponse,
  FuncionarioFeedbackResumo,
} from '@/api/types';
import { SearchInput } from '@/components/SearchInput';

const CRITERIOS = [
  'Colaboracao',
  'Comunicacao',
  'Qualidade das entregas',
  'Organizacao',
  'Proatividade',
  'Lideranca',
  'Desenvolvimento tecnico',
];

export function AvaliacoesInicioSection({
  avaliacoes,
  visualizadas,
  onVisualizar,
  funcionarios,
  meuId,
}: {
  avaliacoes: AvaliacaoResponse[];
  visualizadas: number[];
  onVisualizar: (id: number) => void;
  funcionarios: FuncionarioFeedbackResumo[];
  meuId: number | null;
}) {
  const [enviadas, setEnviadas] = useState<AvaliacaoResponse[]>([]);
  const [listaAberta, setListaAberta] = useState(false);
  const [selecionada, setSelecionada] = useState<AvaliacaoResponse | null>(null);
  const [formAberto, setFormAberto] = useState(false);
  const [editando, setEditando] = useState<AvaliacaoResponse | null>(null);
  const [departamentoId, setDepartamentoId] = useState<number | null>(null);
  const [busca, setBusca] = useState('');
  const [destinatarioId, setDestinatarioId] = useState<number | null>(null);
  const [periodo, setPeriodo] = useState('');
  const [comentario, setComentario] = useState('');
  const [criterios, setCriterios] = useState<Record<string, number>>({});
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const carregarEnviadas = useCallback(async () => {
    try {
      const { data } = await api.get<AvaliacaoResponse[]>(
        '/api/funcionarios/me/avaliacoes-enviadas',
      );
      setEnviadas(data);
    } catch (e) {
      setErro(mensagemErro(e, 'Não foi possível carregar as avaliações enviadas.'));
    }
  }, []);

  useEffect(() => {
    carregarEnviadas();
  }, [carregarEnviadas]);

  const finalizadas = useMemo(
    () => [...avaliacoes]
      .filter((item) => item.status === 'FINALIZADA')
      .sort((a, b) => dataOrdenacao(b) - dataOrdenacao(a)),
    [avaliacoes],
  );
  const ultima = finalizadas[0];
  const destinatarios = useMemo(
    () => funcionarios.filter((item) => item.id !== meuId),
    [funcionarios, meuId],
  );
  const departamentos = useMemo(() => {
    const unicos = new Map<number, string>();
    destinatarios.forEach((item) => {
      if (item.departamentoId && item.departamentoNome) {
        unicos.set(item.departamentoId, item.departamentoNome);
      }
    });
    return [...unicos.entries()].map(([id, nome]) => ({ id, nome }));
  }, [destinatarios]);
  const filtrados = useMemo(() => {
    const termo = busca.trim().toLocaleLowerCase('pt-BR');
    if (departamentoId === null && !termo) return [];
    return destinatarios.filter((item) => {
      const departamentoOk = departamentoId === null
        || item.departamentoId === departamentoId;
      const buscaOk = !termo
        || item.nome.toLocaleLowerCase('pt-BR').includes(termo)
        || (item.cargoNome ?? '').toLocaleLowerCase('pt-BR').includes(termo);
      return departamentoOk && buscaOk;
    });
  }, [busca, departamentoId, destinatarios]);

  function abrirNovo() {
    setEditando(null);
    setDepartamentoId(null);
    setBusca('');
    setDestinatarioId(null);
    setPeriodo('');
    setComentario('');
    setCriterios({});
    setErro(null);
    setFormAberto(true);
  }

  function abrirEdicao(item: AvaliacaoResponse) {
    setEditando(item);
    setDestinatarioId(item.avaliadoId);
    setPeriodo(item.periodo);
    setComentario(item.comentarioGeral ?? '');
    setCriterios(Object.fromEntries(
      item.itens.map((criterio) => [criterio.criterio, criterio.nota]),
    ));
    setErro(null);
    setFormAberto(true);
  }

  function alternarCriterio(criterio: string) {
    setCriterios((atuais) => {
      const proximos = { ...atuais };
      if (criterio in proximos) delete proximos[criterio];
      else proximos[criterio] = 3;
      return proximos;
    });
  }

  async function salvar(finalizar: boolean) {
    if (!destinatarioId || !periodo.trim() || !comentario.trim()) {
      setErro('Selecione o colaborador e informe período e feedback.');
      return;
    }
    setSalvando(true);
    setErro(null);
    try {
      const itens = Object.entries(criterios).map(([criterio, nota]) => ({
        criterio,
        nota,
        comentario: null,
      }));
      let id = editando?.id;
      if (id) {
        await api.put(`/api/avaliacoes/${id}`, {
          periodo: periodo.trim(),
          comentarioGeral: comentario.trim(),
          itens,
        });
      } else {
        const { data } = await api.post<AvaliacaoResponse>('/api/feedbacks', {
          destinatarioId,
          periodo: periodo.trim(),
          comentario: comentario.trim(),
          criterios: itens,
        });
        id = data.id;
      }
      if (finalizar && id) await api.post(`/api/avaliacoes/${id}/finalizar`);
      setFormAberto(false);
      await carregarEnviadas();
    } catch (e) {
      setErro(mensagemErro(e, 'Não foi possível salvar a avaliação.'));
    } finally {
      setSalvando(false);
    }
  }

  async function finalizar(id: number) {
    try {
      await api.post(`/api/avaliacoes/${id}/finalizar`);
      await carregarEnviadas();
    } catch (e) {
      setErro(mensagemErro(e, 'Não foi possível finalizar a avaliação.'));
    }
  }

  async function excluir(id: number) {
    try {
      await api.delete(`/api/avaliacoes/${id}`);
      await carregarEnviadas();
    } catch (e) {
      setErro(mensagemErro(e, 'Não foi possível excluir a avaliação.'));
    }
  }

  function abrirDetalhes(item: AvaliacaoResponse) {
    onVisualizar(item.id);
    setListaAberta(false);
    setSelecionada(item);
  }

  return (
    <View style={styles.section}>
      <View style={styles.header}>
        <View style={styles.headerText}>
          <Text style={styles.title}>Avaliações de desempenho e feedback</Text>
          <Text style={styles.subtitle}>Recebidas, rascunhos e avaliações enviadas</Text>
        </View>
        <Pressable style={styles.plus} onPress={abrirNovo}>
          <Plus color="#FFFFFF" size={21} strokeWidth={2.4} />
        </Pressable>
      </View>

      {erro ? <Text style={styles.error}>{erro}</Text> : null}

      <Text style={styles.blockTitle}>Último feedback recebido</Text>
      {ultima ? (
        <Pressable style={styles.latest} onPress={() => abrirDetalhes(ultima)}>
          <View style={styles.itemText}>
            <Text style={styles.itemTitle}>Avaliação {ultima.periodo}</Text>
            <Text style={styles.meta}>{ultima.avaliadorNome} - {formatarData(ultima.atualizadoEm)}</Text>
            <Text style={styles.feedback} numberOfLines={2}>
              {ultima.comentarioGeral || 'Sem comentário geral.'}
            </Text>
          </View>
          <Text style={styles.score}>{formatarNota(ultima.notaFinal)}</Text>
        </Pressable>
      ) : <Text style={styles.empty}>Nenhuma avaliação finalizada recebida.</Text>}

      {finalizadas.length ? (
        <Pressable style={styles.secondaryButton} onPress={() => setListaAberta(true)}>
          <Text style={styles.secondaryText}>Ver mais avaliações recebidas</Text>
        </Pressable>
      ) : null}

      <Text style={styles.blockTitle}>Avaliações que você enviou</Text>
      {enviadas.length ? enviadas.map((item) => (
        <View key={item.id} style={styles.sentItem}>
          <View style={styles.itemText}>
            <Text style={styles.itemTitle}>{item.avaliadoNome} - {item.periodo}</Text>
            <Text style={styles.meta}>
              {item.status === 'RASCUNHO'
                ? 'Rascunho'
                : `Finalizada - média ${formatarNota(item.notaFinal)}`}
            </Text>
          </View>
          {item.status === 'RASCUNHO' ? (
            <>
              <Pressable style={styles.smallButton} onPress={() => abrirEdicao(item)}>
                <Text style={styles.smallButtonText}>Editar</Text>
              </Pressable>
              <Pressable style={styles.finishButton} onPress={() => finalizar(item.id)}>
                <Text style={styles.finishText}>Finalizar</Text>
              </Pressable>
            </>
          ) : null}
          <Pressable style={styles.deleteButton} onPress={() => excluir(item.id)}>
            <Text style={styles.deleteText}>Excluir</Text>
          </Pressable>
        </View>
      )) : <Text style={styles.empty}>Nenhuma avaliação enviada.</Text>}

      <Modal visible={formAberto} transparent animationType="fade"
        onRequestClose={() => setFormAberto(false)}>
        <View style={styles.overlay}>
          <View style={styles.formModal}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {editando ? 'Editar avaliação' : 'Nova avaliação e feedback'}
              </Text>
              <Pressable
                accessibilityLabel="Fechar"
                style={styles.closeButton}
                onPress={() => setFormAberto(false)}
              >
                <X color="#64748B" size={19} strokeWidth={2.2} />
              </Pressable>
            </View>
            <ScrollView contentContainerStyle={styles.form}>
              {erro ? <Text style={styles.error}>{erro}</Text> : null}
              {!editando ? (
                <>
                  <View style={styles.field}>
                    <Text style={styles.label}>Pesquisar colaborador</Text>
                    <SearchInput value={busca}
                      onChangeText={setBusca} placeholder="Nome ou cargo" />
                  </View>
                  <Text style={styles.label}>Departamento</Text>
                  <View style={styles.chips}>
                    <Chip label="Todos" ativo={departamentoId === null}
                      onPress={() => setDepartamentoId(null)} />
                    {departamentos.map((item) => (
                      <Chip key={item.id} label={item.nome}
                        ativo={departamentoId === item.id}
                        onPress={() => setDepartamentoId(item.id)} />
                    ))}
                  </View>
                  <View style={styles.recipientList}>
                    {filtrados.map((item) => (
                      <Pressable key={item.id}
                        style={[styles.recipient, destinatarioId === item.id && styles.recipientActive]}
                        onPress={() => setDestinatarioId(item.id)}>
                        <Text style={styles.itemTitle}>{item.nome}</Text>
                        <Text style={styles.meta}>{item.cargoNome ?? 'Cargo não informado'}</Text>
                      </Pressable>
                    ))}
                  </View>
                </>
              ) : (
                <Text style={styles.selectedPerson}>Para: {editando.avaliadoNome}</Text>
              )}
              <Campo label="Período" value={periodo} onChangeText={setPeriodo}
                placeholder="Ex.: 1º semestre/2026" />
              <Campo label="Feedback" value={comentario} onChangeText={setComentario}
                placeholder="Escreva o feedback" multiline />
              <Text style={styles.label}>Critérios opcionais</Text>
              <View style={styles.chips}>
                {CRITERIOS.map((criterio) => (
                  <Chip key={criterio} label={rotuloCriterio(criterio)} ativo={criterio in criterios}
                    onPress={() => alternarCriterio(criterio)} />
                ))}
              </View>
              {Object.entries(criterios).map(([criterio, nota]) => (
                <View key={criterio} style={styles.ratingRow}>
                  <Text style={styles.ratingLabel}>{rotuloCriterio(criterio)}</Text>
                  <View style={styles.ratingButtons}>
                    {[1, 2, 3, 4, 5].map((valor) => (
                      <Pressable key={valor}
                        style={[styles.rating, nota === valor && styles.ratingActive]}
                        onPress={() => setCriterios((atuais) => ({ ...atuais, [criterio]: valor }))}>
                        <Text style={[styles.ratingText, nota === valor && styles.ratingTextActive]}>
                          {valor}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                </View>
              ))}
              <View style={styles.formActions}>
                <Pressable style={styles.cancel} onPress={() => setFormAberto(false)}>
                  <Text style={styles.cancelText}>Cancelar</Text>
                </Pressable>
                <Pressable style={styles.draft} disabled={salvando} onPress={() => salvar(false)}>
                  <Text style={styles.draftText}>Salvar rascunho</Text>
                </Pressable>
                <Pressable style={styles.submit} disabled={salvando} onPress={() => salvar(true)}>
                  {salvando ? <ActivityIndicator color="#FFF" /> : <Text style={styles.submitText}>Finalizar</Text>}
                </Pressable>
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>

      <Modal visible={listaAberta} transparent animationType="fade"
        onRequestClose={() => setListaAberta(false)}>
        <View style={styles.overlay}><View style={styles.listModal}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Avaliações recebidas</Text>
            <Pressable
              accessibilityLabel="Fechar"
              style={styles.closeButton}
              onPress={() => setListaAberta(false)}
            >
              <X color="#64748B" size={19} strokeWidth={2.2} />
            </Pressable>
          </View>
          <ScrollView contentContainerStyle={styles.form}>
            {finalizadas.map((item) => (
              <Pressable key={item.id} style={styles.receivedItem}
                onPress={() => abrirDetalhes(item)}>
                {!visualizadas.includes(item.id) ? <View style={styles.unread} /> : null}
                <View style={styles.itemText}>
                  <Text style={styles.itemTitle}>Avaliação {item.periodo}</Text>
                  <Text style={styles.meta}>{item.avaliadorNome}</Text>
                </View>
                <Text style={styles.score}>{formatarNota(item.notaFinal)}</Text>
              </Pressable>
            ))}
          </ScrollView>
        </View></View>
      </Modal>

      <Modal visible={Boolean(selecionada)} transparent animationType="fade"
        onRequestClose={() => setSelecionada(null)}>
        <View style={styles.overlay}><View style={styles.listModal}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Avaliação {selecionada?.periodo}</Text>
            <Pressable
              accessibilityLabel="Fechar"
              style={styles.closeButton}
              onPress={() => setSelecionada(null)}
            >
              <X color="#64748B" size={19} strokeWidth={2.2} />
            </Pressable>
          </View>
          {selecionada ? (
            <ScrollView contentContainerStyle={styles.form}>
              <Text style={styles.meta}>Avaliado por {selecionada.avaliadorNome}</Text>
              <Text style={styles.fullFeedback}>{selecionada.comentarioGeral}</Text>
              {selecionada.itens.map((item) => (
                <View key={item.id} style={styles.criterion}>
                  <Text style={styles.itemTitle}>{rotuloCriterio(item.criterio)}</Text>
                  <Text style={styles.score}>{item.nota}/5</Text>
                </View>
              ))}
            </ScrollView>
          ) : null}
        </View></View>
      </Modal>
    </View>
  );
}

function Campo({ label, value, onChangeText, placeholder, multiline }: {
  label: string; value: string; onChangeText: (valor: string) => void;
  placeholder: string; multiline?: boolean;
}) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput style={[styles.input, multiline && styles.textarea]} value={value}
        onChangeText={onChangeText} placeholder={placeholder}
        placeholderTextColor="#94A3B8" multiline={multiline} />
    </View>
  );
}

function Chip({ label, ativo, onPress }: {
  label: string; ativo: boolean; onPress: () => void;
}) {
  return (
    <Pressable style={[styles.chip, ativo && styles.chipActive]} onPress={onPress}>
      <Text style={[styles.chipText, ativo && styles.chipTextActive]}>{label}</Text>
    </Pressable>
  );
}

function mensagemErro(e: unknown, fallback: string): string {
  if (isAxiosError(e)) return (e.response?.data as ApiError | undefined)?.message ?? fallback;
  return fallback;
}

function dataOrdenacao(item: AvaliacaoResponse): number {
  return new Date(item.atualizadoEm || item.criadoEm).getTime();
}

function rotuloCriterio(criterio: string): string {
  const rotulos: Record<string, string> = {
    Colaboracao: 'Colaboração',
    Comunicacao: 'Comunicação',
    Organizacao: 'Organização',
    Lideranca: 'Liderança',
    'Desenvolvimento tecnico': 'Desenvolvimento técnico',
  };
  return rotulos[criterio] ?? criterio;
}

function formatarNota(nota: number | null): string {
  return nota === null ? '-' : nota.toFixed(2);
}

function formatarData(valor: string): string {
  return new Date(valor).toLocaleDateString('pt-BR');
}

const styles = StyleSheet.create({
  section: { backgroundColor: '#FFF', borderRadius: 24, borderWidth: 1, borderColor: '#E2E8F0', padding: 20, gap: 14 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 },
  headerText: { flex: 1, gap: 2 },
  title: { color: '#0F172A', fontSize: responsiveFontSize(17), fontWeight: '900' },
  subtitle: { color: '#64748B', fontSize: responsiveFontSize(12) },
  plus: { width: 38, height: 38, borderRadius: 19, backgroundColor: '#2563EB', alignItems: 'center', justifyContent: 'center' },
  blockTitle: { color: '#475569', fontSize: responsiveFontSize(12), fontWeight: '900', marginTop: 3 },
  latest: { borderWidth: 1, borderColor: '#CFE0D8', borderRadius: 9, padding: 12, flexDirection: 'row', gap: 10, backgroundColor: '#F7FBF9' },
  itemText: { flex: 1, gap: 3 },
  itemTitle: { color: '#0F172A', fontSize: responsiveFontSize(13), fontWeight: '900' },
  meta: { color: '#64748B', fontSize: responsiveFontSize(11) },
  feedback: { color: '#475569', fontSize: responsiveFontSize(12), lineHeight: responsiveLineHeight(17) },
  score: { color: '#2563EB', fontSize: responsiveFontSize(13), fontWeight: '900' },
  secondaryButton: { alignItems: 'center', borderWidth: 1, borderColor: '#93C5FD', borderRadius: 16, padding: 9 },
  secondaryText: { color: '#2563EB', fontSize: responsiveFontSize(11), fontWeight: '800' },
  sentItem: { borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 16, padding: 10, flexDirection: 'row', alignItems: 'center', gap: 6 },
  smallButton: { padding: 8, borderRadius: 12, backgroundColor: '#EFF6FF' },
  smallButtonText: { color: '#2563EB', fontSize: responsiveFontSize(10), fontWeight: '400' },
  finishButton: { padding: 8, borderRadius: 12, backgroundColor: '#2563EB' },
  finishText: { color: '#FFF', fontSize: responsiveFontSize(10), fontWeight: '800' },
  deleteButton: { padding: 8, borderRadius: 12, backgroundColor: '#FFF1F2' },
  deleteText: { color: '#BE123C', fontSize: responsiveFontSize(10), fontWeight: '400' },
  empty: { color: '#64748B', fontSize: responsiveFontSize(12) },
  error: { color: '#BE123C', backgroundColor: '#FFF1F2', borderRadius: 16, padding: 10, fontSize: responsiveFontSize(12) },
  overlay: { flex: 1, backgroundColor: 'rgba(15,23,42,0.58)', alignItems: 'center', justifyContent: 'center', padding: 20 },
  formModal: { width: '100%', maxWidth: 660, maxHeight: '92%', backgroundColor: '#FFF', borderRadius: 24, padding: 20, gap: 14 },
  listModal: { width: '100%', maxWidth: 600, maxHeight: '85%', backgroundColor: '#FFF', borderRadius: 24, padding: 20, gap: 14 },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  modalTitle: { color: '#0F172A', fontSize: responsiveFontSize(18), fontWeight: '900' },
  closeButton: { width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: '#F1F5F9' },
  form: { gap: 11 },
  field: { gap: 6 },
  label: { color: '#475569', fontSize: responsiveFontSize(12), fontWeight: '800' },
  input: { borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 16, padding: 11, color: '#0F172A' },
  textarea: { minHeight: 90, textAlignVertical: 'top' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  chip: { borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 7 },
  chipActive: { backgroundColor: '#2563EB', borderColor: '#2563EB' },
  chipText: { color: '#475569', fontSize: responsiveFontSize(10), fontWeight: '800' },
  chipTextActive: { color: '#FFF' },
  recipientList: { gap: 7 },
  recipient: { borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 16, padding: 10 },
  recipientActive: { borderColor: '#2563EB', backgroundColor: '#EFF6FF' },
  selectedPerson: { color: '#2563EB', fontSize: responsiveFontSize(13), fontWeight: '900' },
  ratingRow: { borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 16, padding: 10, gap: 8 },
  ratingLabel: { color: '#0F172A', fontSize: responsiveFontSize(12), fontWeight: '800' },
  ratingButtons: { flexDirection: 'row', gap: 7 },
  rating: { width: 32, height: 32, borderRadius: 16, borderWidth: 1, borderColor: '#CBD5E1', alignItems: 'center', justifyContent: 'center' },
  ratingActive: { backgroundColor: '#2563EB', borderColor: '#2563EB' },
  ratingText: { color: '#475569', fontWeight: '800' },
  ratingTextActive: { color: '#FFF' },
  formActions: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', gap: 8 },
  cancel: { borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 16, paddingHorizontal: 13, paddingVertical: 10 },
  cancelText: { color: '#334155', fontSize: responsiveFontSize(11), fontWeight: '800' },
  draft: { backgroundColor: '#EFF6FF', borderRadius: 16, paddingHorizontal: 13, paddingVertical: 10 },
  draftText: { color: '#2563EB', fontSize: responsiveFontSize(11), fontWeight: '800' },
  submit: { backgroundColor: '#2563EB', borderRadius: 16, paddingHorizontal: 13, paddingVertical: 10 },
  submitText: { color: '#FFF', fontSize: responsiveFontSize(11), fontWeight: '800' },
  receivedItem: { borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 16, padding: 10, flexDirection: 'row', alignItems: 'center', gap: 8 },
  unread: { width: 9, height: 9, borderRadius: 5, backgroundColor: '#20A96B' },
  fullFeedback: { color: '#475569', fontSize: responsiveFontSize(13), lineHeight: responsiveLineHeight(19) },
  criterion: { borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 16, padding: 10, flexDirection: 'row', justifyContent: 'space-between' },
});
