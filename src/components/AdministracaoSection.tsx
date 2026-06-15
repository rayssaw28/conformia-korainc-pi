import { responsiveFontSize } from '@/constants/responsive';
import { useMemo, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { isAxiosError } from 'axios';
import { Plus } from 'lucide-react-native';

import { api } from '@/api/client';
import {
  ApiError,
  CargoResponse,
  DepartamentoResponse,
  FuncionarioResponse,
  TermoLgpdResponse,
} from '@/api/types';
import { SearchInput } from '@/components/SearchInput';

type TipoCadastro = 'cargo' | 'departamento';

export function AdministracaoSection({
  cargos,
  departamentos,
  funcionarios,
  termo,
  onAtualizar,
}: {
  cargos: CargoResponse[];
  departamentos: DepartamentoResponse[];
  funcionarios: FuncionarioResponse[];
  termo: TermoLgpdResponse | null;
  onAtualizar: () => Promise<void>;
}) {
  const [tipo, setTipo] = useState<TipoCadastro | null>(null);
  const [id, setId] = useState<number | null>(null);
  const [nome, setNome] = useState('');
  const [descricao, setDescricao] = useState('');
  const [departamentoId, setDepartamentoId] = useState('');
  const [liderDiretoId, setLiderDiretoId] = useState('');
  const [buscaLider, setBuscaLider] = useState('');
  const [termoAberto, setTermoAberto] = useState(false);
  const [versao, setVersao] = useState('');
  const [url, setUrl] = useState('');
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);
  const departamentoSelecionado = departamentos.find(
    (departamento) => String(departamento.id) === departamentoId,
  );
  const diretoriaSelecionada = departamentoSelecionado?.nome
    .trim()
    .toLocaleLowerCase('pt-BR') === 'diretoria';
  const lideresDisponiveis = useMemo(() => {
    if (!departamentoId) return [];
    const termo = buscaLider.trim().toLocaleLowerCase('pt-BR');
    return funcionarios
      .filter((funcionario) => funcionario.perfil !== 'ADMIN')
      .filter((funcionario) => diretoriaSelecionada
        ? funcionario.cargoNome?.trim().toLocaleLowerCase('pt-BR') === 'ceo'
        : funcionario.perfil === 'GESTOR'
          && String(funcionario.departamentoId) === departamentoId
          && funcionario.cargoNome?.trim().toLocaleLowerCase('pt-BR') !== 'ceo')
      .filter((funcionario) => !termo
        || funcionario.nome.toLocaleLowerCase('pt-BR').includes(termo)
        || (funcionario.cargoNome ?? '').toLocaleLowerCase('pt-BR').includes(termo))
      .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
  }, [buscaLider, departamentoId, diretoriaSelecionada, funcionarios]);

  function abrirCadastro(tipoCadastro: TipoCadastro, item?: CargoResponse | DepartamentoResponse) {
    setTipo(tipoCadastro);
    setId(item?.id ?? null);
    setNome(item?.nome ?? '');
    setDescricao(item?.descricao ?? '');
    if (tipoCadastro === 'cargo' && item && 'liderDiretoId' in item) {
      setDepartamentoId(String(item.departamentoId ?? ''));
      setLiderDiretoId(String(item.liderDiretoId ?? ''));
    } else {
      setDepartamentoId('');
      setLiderDiretoId('');
    }
    setBuscaLider('');
    setErro(null);
  }

  async function salvarCadastro() {
    if (!tipo || !nome.trim()) {
      setErro('Informe o nome.');
      return;
    }
    if (tipo === 'cargo' && !departamentoId) {
      setErro('Nome e departamento são obrigatórios.');
      return;
    }
    setSalvando(true);
    setErro(null);
    try {
      const base = tipo === 'cargo' ? '/api/cargos' : '/api/departamentos';
      const body = tipo === 'cargo'
        ? {
            nome: nome.trim(),
            descricao: descricao.trim() || null,
            departamentoId: Number(departamentoId),
            liderDiretoId: liderDiretoId ? Number(liderDiretoId) : null,
          }
        : { nome: nome.trim(), descricao: descricao.trim() || null };
      if (id) await api.put(`${base}/${id}`, body);
      else await api.post(base, body);
      setTipo(null);
      await onAtualizar();
    } catch (e) {
      setErro(mensagemErro(e, 'Não foi possível salvar.'));
    } finally {
      setSalvando(false);
    }
  }

  async function remover(tipoCadastro: TipoCadastro, itemId: number) {
    try {
      await api.delete(`${tipoCadastro === 'cargo' ? '/api/cargos' : '/api/departamentos'}/${itemId}`);
      await onAtualizar();
    } catch (e) {
      setErro(mensagemErro(e, 'Não foi possível remover. Verifique se o cadastro está em uso.'));
    }
  }

  async function publicarTermo() {
    if (!versao.trim() || !url.trim()) {
      setErro('Informe a versão e o link do termo.');
      return;
    }
    setSalvando(true);
    setErro(null);
    try {
      await api.post('/api/termos/lgpd', { versao: versao.trim(), url: url.trim() });
      setTermoAberto(false);
      setVersao('');
      setUrl('');
      await onAtualizar();
    } catch (e) {
      setErro(mensagemErro(e, 'Não foi possível publicar o termo.'));
    } finally {
      setSalvando(false);
    }
  }

  return (
    <View style={styles.stack}>
      {erro ? <Text style={styles.error}>{erro}</Text> : null}
      <CadastroCard
        titulo="Cargos"
        itens={cargos}
        onAdicionar={() => abrirCadastro('cargo')}
        onEditar={(item) => abrirCadastro('cargo', item)}
        onRemover={(itemId) => remover('cargo', itemId)}
      />
      <CadastroCard
        titulo="Departamentos"
        itens={departamentos}
        onAdicionar={() => abrirCadastro('departamento')}
        onEditar={(item) => abrirCadastro('departamento', item)}
        onRemover={(itemId) => remover('departamento', itemId)}
      />
      <View style={styles.card}>
        <View style={styles.header}>
          <View style={styles.headerText}>
            <Text style={styles.title}>Termo LGPD</Text>
            <Text style={styles.subtitle}>
              Atual: {termo?.versao ?? 'Nenhum termo publicado'}
            </Text>
          </View>
          <Pressable style={styles.add} onPress={() => setTermoAberto(true)}>
            <Text style={styles.addText}>Publicar nova versão</Text>
          </Pressable>
        </View>
        {termo ? <Text style={styles.link}>{termo.url}</Text> : null}
      </View>

      <Modal visible={tipo !== null} transparent animationType="fade" onRequestClose={() => setTipo(null)}>
        <View style={styles.overlay}>
          <View style={styles.modal}>
            <Text style={styles.modalTitle}>{id ? 'Editar' : 'Adicionar'} {tipo}</Text>
            <Campo label={tipo === 'cargo' ? 'Nome *' : 'Nome'} value={nome} onChangeText={setNome} />
            <Campo label="Descrição" value={descricao} onChangeText={setDescricao} multiline />
            {tipo === 'cargo' ? (
              <>
                <Text style={styles.label}>Departamento *</Text>
                <View style={styles.chips}>
                  {departamentos.map((item) => (
                    <Pressable
                      key={item.id}
                      style={[
                        styles.chip,
                        departamentoId === String(item.id) && styles.chipActive,
                      ]}
                      onPress={() => {
                        setDepartamentoId(String(item.id));
                        setLiderDiretoId('');
                        setBuscaLider('');
                      }}
                    >
                      <Text style={[
                        styles.chipText,
                        departamentoId === String(item.id) && styles.chipTextActive,
                      ]}>
                        {item.nome}
                      </Text>
                    </Pressable>
                  ))}
                </View>
                {departamentoId ? (
                  <>
                    <Text style={styles.label}>Líder direto</Text>
                    <View style={styles.field}>
                      <Text style={styles.label}>Pesquisar por nome ou cargo</Text>
                      <SearchInput value={buscaLider}
                        onChangeText={setBuscaLider} />
                    </View>
                    <ScrollView
                      style={styles.leaders}
                      contentContainerStyle={styles.leadersContent}
                      nestedScrollEnabled
                      showsVerticalScrollIndicator>
                      {diretoriaSelecionada ? (
                        <Pressable
                          style={[styles.leader, !liderDiretoId && styles.leaderActive]}
                          onPress={() => setLiderDiretoId('')}>
                          <Text style={styles.itemTitle}>Sem líder direto</Text>
                          <Text style={styles.subtitle}>Cargo raiz do organograma</Text>
                        </Pressable>
                      ) : null}
                      {lideresDisponiveis.map((funcionario) => (
                      <Pressable key={funcionario.id}
                        style={[
                          styles.leader,
                          liderDiretoId === String(funcionario.id) && styles.leaderActive,
                        ]}
                        onPress={() => setLiderDiretoId(String(funcionario.id))}>
                        <Text style={styles.itemTitle}>{funcionario.nome}</Text>
                        <Text style={styles.subtitle}>
                          {funcionario.perfil === 'GESTOR' ? 'Gestor · ' : ''}
                          {funcionario.cargoNome ?? 'Cargo não informado'}
                          {funcionario.departamentoNome ? ` · ${funcionario.departamentoNome}` : ''}
                        </Text>
                      </Pressable>
                      ))}
                      {!lideresDisponiveis.length && !diretoriaSelecionada ? (
                        <Text style={styles.subtitle}>
                          Nenhum gestor cadastrado neste departamento.
                        </Text>
                      ) : null}
                    </ScrollView>
                  </>
                ) : (
                  <Text style={styles.subtitle}>
                    Selecione um departamento para escolher o líder direto.
                  </Text>
                )}
              </>
            ) : null}
            <Rodape salvando={salvando} onCancelar={() => setTipo(null)} onSalvar={salvarCadastro} />
          </View>
        </View>
      </Modal>

      <Modal visible={termoAberto} transparent animationType="fade" onRequestClose={() => setTermoAberto(false)}>
        <View style={styles.overlay}>
          <View style={styles.modal}>
            <Text style={styles.modalTitle}>Publicar termo LGPD</Text>
            <Text style={styles.subtitle}>
              Todos os colaboradores receberão uma notificação para aceitar novamente.
            </Text>
            <Campo label="Versão" value={versao} onChangeText={setVersao} />
            <Campo label="Link externo" value={url} onChangeText={setUrl} />
            <Rodape salvando={salvando} onCancelar={() => setTermoAberto(false)} onSalvar={publicarTermo} />
          </View>
        </View>
      </Modal>
    </View>
  );
}

function CadastroCard({
  titulo,
  itens,
  onAdicionar,
  onEditar,
  onRemover,
}: {
  titulo: string;
  itens: (CargoResponse | DepartamentoResponse)[];
  onAdicionar: () => void;
  onEditar: (item: CargoResponse | DepartamentoResponse) => void;
  onRemover: (id: number) => void;
}) {
  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <Text style={styles.title}>{titulo}</Text>
        <Pressable style={styles.plus} onPress={onAdicionar}>
          <Plus color="#FFFFFF" size={20} strokeWidth={2.4} />
        </Pressable>
      </View>
      <ScrollView contentContainerStyle={styles.list}>
        {itens.map((item) => (
          <View key={item.id} style={styles.item}>
            <View style={styles.itemText}>
              <Text style={styles.itemTitle}>{item.nome}</Text>
              <Text style={styles.subtitle}>{item.descricao ?? 'Sem descrição'}</Text>
              {'liderDiretoId' in item ? (
                <Text style={styles.organization}>
                  {item.departamentoNome ?? 'Sem departamento'} · responde a{' '}
                  {item.liderDiretoNome ?? 'ninguém'}
                </Text>
              ) : null}
            </View>
            <Pressable style={styles.edit} onPress={() => onEditar(item)}>
              <Text style={styles.editText}>Editar</Text>
            </Pressable>
            <Pressable style={styles.remove} onPress={() => onRemover(item.id)}>
              <Text style={styles.removeText}>Remover</Text>
            </Pressable>
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

function Campo({ label, value, onChangeText, multiline }: {
  label: string; value: string; onChangeText: (value: string) => void; multiline?: boolean;
}) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput style={[styles.input, multiline && styles.multiline]} value={value}
        onChangeText={onChangeText} multiline={multiline} autoCapitalize="sentences" />
    </View>
  );
}

function Rodape({ salvando, onCancelar, onSalvar }: {
  salvando: boolean; onCancelar: () => void; onSalvar: () => void;
}) {
  return (
    <View style={styles.footer}>
      <Pressable style={styles.cancel} onPress={onCancelar}><Text style={styles.cancelText}>Cancelar</Text></Pressable>
      <Pressable style={styles.save} onPress={onSalvar} disabled={salvando}>
        <Text style={styles.saveText}>{salvando ? 'Salvando...' : 'Salvar'}</Text>
      </Pressable>
    </View>
  );
}

function mensagemErro(e: unknown, fallback: string): string {
  if (isAxiosError(e)) return (e.response?.data as ApiError | undefined)?.message ?? fallback;
  return fallback;
}

const styles = StyleSheet.create({
  stack: { gap: 14 },
  card: { backgroundColor: '#FFF', borderRadius: 24, borderWidth: 1, borderColor: '#E2E8F0', padding: 20, gap: 16, shadowColor: '#0F172A', shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.05, shadowRadius: 18, elevation: 2 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 },
  headerText: { flex: 1, gap: 2 },
  title: { color: '#0F172A', fontSize: responsiveFontSize(19), fontWeight: '900', letterSpacing: -0.4 },
  subtitle: { color: '#64748B', fontSize: responsiveFontSize(12) },
  plus: { width: 36, height: 36, borderRadius: 18, backgroundColor: '#2563EB', alignItems: 'center', justifyContent: 'center' },
  add: { backgroundColor: '#2563EB', borderRadius: 16, paddingHorizontal: 11, paddingVertical: 9 },
  addText: { color: '#FFF', fontSize: responsiveFontSize(11), fontWeight: '800' },
  list: { gap: 8 },
  item: { borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 18, padding: 13, flexDirection: 'row', alignItems: 'center', gap: 9, backgroundColor: '#F8FAFC' },
  itemText: { flex: 1, gap: 2 },
  itemTitle: { color: '#0F172A', fontSize: responsiveFontSize(13), fontWeight: '900' },
  edit: { backgroundColor: '#EFF6FF', borderRadius: 12, padding: 8 },
  editText: { color: '#2563EB', fontSize: responsiveFontSize(10), fontWeight: '400' },
  remove: { backgroundColor: '#FFF1F2', borderRadius: 12, padding: 8 },
  removeText: { color: '#BE123C', fontSize: responsiveFontSize(10), fontWeight: '400' },
  link: { color: '#2563EB', fontSize: responsiveFontSize(12) },
  overlay: { flex: 1, backgroundColor: 'rgba(15,23,42,0.58)', alignItems: 'center', justifyContent: 'center', padding: 20 },
  modal: { width: '100%', maxWidth: 520, maxHeight: '92%', borderRadius: 24, backgroundColor: '#FFF', padding: 22, gap: 14 },
  modalTitle: { color: '#0F172A', fontSize: responsiveFontSize(18), fontWeight: '900' },
  field: { gap: 6 },
  label: { color: '#475569', fontSize: responsiveFontSize(12), fontWeight: '700' },
  input: { borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 16, padding: 11, color: '#0F172A' },
  multiline: { minHeight: 80, textAlignVertical: 'top' },
  footer: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8 },
  cancel: { borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 16, paddingHorizontal: 15, paddingVertical: 10 },
  cancelText: { color: '#334155', fontSize: responsiveFontSize(12), fontWeight: '800' },
  save: { backgroundColor: '#2563EB', borderRadius: 16, paddingHorizontal: 15, paddingVertical: 10 },
  saveText: { color: '#FFF', fontSize: responsiveFontSize(12), fontWeight: '800' },
  error: { color: '#BE123C', backgroundColor: '#FFF1F2', borderRadius: 16, padding: 10, fontSize: responsiveFontSize(12) },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  chip: {
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  chipActive: { backgroundColor: '#2563EB', borderColor: '#2563EB' },
  chipText: { color: '#475569', fontSize: responsiveFontSize(10), fontWeight: '800' },
  chipTextActive: { color: '#FFF' },
  organization: { color: '#2563EB', fontSize: responsiveFontSize(10), fontWeight: '800' },
  leaders: { maxHeight: 180 },
  leadersContent: { gap: 6, paddingRight: 4 },
  leader: { borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 16, padding: 9 },
  leaderActive: { borderColor: '#2563EB', backgroundColor: '#EFF6FF' },
  clearLeader: { alignSelf: 'flex-start', paddingVertical: 5 },
  clearLeaderText: { color: '#BE123C', fontSize: responsiveFontSize(11), fontWeight: '800' },
});
