import { responsiveFontSize } from '@/constants/responsive';
import { useEffect, useMemo, useState } from 'react';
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
import { ChevronDown, Pencil, Plus } from 'lucide-react-native';

import { api } from '@/api/client';
import {
  ApiError,
  DadosBancariosResponse,
  Escolaridade,
  FormacaoAcademicaResponse,
  TipoContaBancaria,
} from '@/api/types';

type Opcao = readonly [string, string];

const TIPOS_CONTA: readonly Opcao[] = [
  ['CORRENTE', 'Conta corrente'],
  ['POUPANCA', 'Conta poupança'],
  ['SALARIO', 'Conta salário'],
  ['PAGAMENTO', 'Conta de pagamento'],
];

const ESCOLARIDADES: readonly Opcao[] = [
  ['ENSINO_FUNDAMENTAL', 'Ensino fundamental'],
  ['ENSINO_MEDIO', 'Ensino médio'],
  ['TECNICO', 'Técnico'],
  ['TECNOLOGO', 'Tecnólogo'],
  ['GRADUACAO', 'Graduação'],
  ['POS_GRADUACAO', 'Pós-graduação'],
  ['MBA', 'MBA'],
  ['MESTRADO', 'Mestrado'],
  ['DOUTORADO', 'Doutorado'],
  ['POS_DOUTORADO', 'Pós-doutorado'],
];

type FormBanco = {
  banco: string;
  tipoConta: TipoContaBancaria | '';
  agencia: string;
  conta: string;
  chavePix: string;
};

type FormFormacao = {
  id?: number;
  escolaridade: Escolaridade | '';
  instituicaoEnsino: string;
  curso: string;
  anoConclusao: string;
};

const BANCO_VAZIO: FormBanco = {
  banco: '',
  tipoConta: '',
  agencia: '',
  conta: '',
  chavePix: '',
};

const FORMACAO_VAZIA: FormFormacao = {
  escolaridade: '',
  instituicaoEnsino: '',
  curso: '',
  anoConclusao: '',
};

export function DadosBancariosSection() {
  const [dados, setDados] = useState<DadosBancariosResponse | null>(null);
  const [form, setForm] = useState<FormBanco>(BANCO_VAZIO);
  const [editando, setEditando] = useState(false);
  const [carregando, setCarregando] = useState(true);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    carregar();
  }, []);

  async function carregar() {
    try {
      const { data } = await api.get<DadosBancariosResponse>(
        '/api/funcionarios/me/dados-bancarios',
      );
      setDados(data);
      setForm(criarFormBanco(data));
    } catch (e) {
      setErro(mensagemErro(e, 'Não foi possível carregar os dados bancários.'));
    } finally {
      setCarregando(false);
    }
  }

  function cancelar() {
    setForm(criarFormBanco(dados));
    setErro(null);
    setEditando(false);
  }

  async function salvar() {
    if (!form.banco.trim() || !form.tipoConta || !form.agencia.trim()
        || !form.conta.trim() || !form.chavePix.trim()) {
      setErro('Preencha todos os dados bancários.');
      return;
    }

    setSalvando(true);
    setErro(null);
    try {
      const { data } = await api.put<DadosBancariosResponse>(
        '/api/funcionarios/me/dados-bancarios',
        {
          banco: form.banco.trim(),
          tipoConta: form.tipoConta,
          agencia: form.agencia.trim(),
          conta: form.conta.trim(),
          chavePix: form.chavePix.trim(),
        },
      );
      setDados(data);
      setForm(criarFormBanco(data));
      setEditando(false);
    } catch (e) {
      setErro(mensagemErro(e, 'Não foi possível salvar os dados bancários.'));
    } finally {
      setSalvando(false);
    }
  }

  return (
    <Card
      titulo="Dados bancários"
      subtitulo={editando ? 'Edite os dados obrigatórios da conta' : 'Obrigatório para a pré-admissão'}
      editando={editando}
      onEditar={() => setEditando(true)}
    >
      {carregando ? <ActivityIndicator color="#2563EB" /> : null}
      {erro ? <Text style={styles.error}>{erro}</Text> : null}
      {!carregando && editando ? (
        <View style={styles.form}>
          <Campo label="Banco" value={form.banco}
            onChangeText={(banco) => setForm((atual) => ({ ...atual, banco }))} />
          <Seletor label="Tipo de conta" valor={form.tipoConta} opcoes={TIPOS_CONTA}
            onChange={(tipoConta) => setForm((atual) => ({
              ...atual,
              tipoConta: tipoConta as TipoContaBancaria,
            }))} />
          <Campo label="Agência" value={form.agencia}
            onChangeText={(agencia) => setForm((atual) => ({ ...atual, agencia }))} />
          <Campo label="Conta" value={form.conta}
            onChangeText={(conta) => setForm((atual) => ({ ...atual, conta }))} />
          <Campo label="Chave Pix" value={form.chavePix}
            onChangeText={(chavePix) => setForm((atual) => ({ ...atual, chavePix }))} />
          <Acoes salvando={salvando} onCancelar={cancelar} onSalvar={salvar} />
        </View>
      ) : null}
      {!carregando && !editando ? (
        <View>
          <Linha label="Banco" valor={dados?.banco} />
          <Linha label="Tipo de conta" valor={rotulo(TIPOS_CONTA, dados?.tipoConta)} />
          <Linha label="Agência" valor={dados?.agencia} />
          <Linha label="Conta" valor={dados?.conta} />
          <Linha label="Chave Pix" valor={dados?.chavePix} />
        </View>
      ) : null}
    </Card>
  );
}

export function FormacaoAcademicaSection() {
  const [formacoes, setFormacoes] = useState<FormacaoAcademicaResponse[]>([]);
  const [formularios, setFormularios] = useState<FormFormacao[]>([FORMACAO_VAZIA]);
  const [editando, setEditando] = useState(false);
  const [carregando, setCarregando] = useState(true);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const anos = useMemo(() => {
    const limite = new Date().getFullYear() + 20;
    return Array.from(
      { length: limite - 1899 },
      (_, index) => [String(limite - index), String(limite - index)] as const,
    );
  }, []);

  useEffect(() => {
    carregar();
  }, []);

  async function carregar() {
    try {
      const { data } = await api.get<FormacaoAcademicaResponse[]>(
        '/api/funcionarios/me/formacoes',
      );
      setFormacoes(data);
      setFormularios(criarFormsFormacao(data));
    } catch (e) {
      setErro(mensagemErro(e, 'Não foi possível carregar as formações.'));
    } finally {
      setCarregando(false);
    }
  }

  function atualizar(index: number, parcial: Partial<FormFormacao>) {
    setFormularios((atuais) =>
      atuais.map((item, atualIndex) => atualIndex === index ? { ...item, ...parcial } : item),
    );
  }

  function cancelar() {
    setFormularios(criarFormsFormacao(formacoes));
    setErro(null);
    setEditando(false);
  }

  async function salvar() {
    const incompleta = formularios.some(
      (item) => !item.escolaridade || !item.instituicaoEnsino.trim()
        || !item.curso.trim() || !item.anoConclusao,
    );
    if (incompleta) {
      setErro('Preencha todos os campos de cada formação acadêmica.');
      return;
    }

    setSalvando(true);
    setErro(null);
    try {
      const { data } = await api.put<FormacaoAcademicaResponse[]>(
        '/api/funcionarios/me/formacoes',
        {
          formacoes: formularios.map((item) => ({
            escolaridade: item.escolaridade,
            instituicaoEnsino: item.instituicaoEnsino.trim(),
            curso: item.curso.trim(),
            anoConclusao: Number(item.anoConclusao),
          })),
        },
      );
      setFormacoes(data);
      setFormularios(criarFormsFormacao(data));
      setEditando(false);
    } catch (e) {
      setErro(mensagemErro(e, 'Não foi possível salvar as formações.'));
    } finally {
      setSalvando(false);
    }
  }

  return (
    <Card
      titulo="Formação acadêmica"
      subtitulo={editando ? 'Edite ou adicione formações' : 'Histórico de escolaridade'}
      editando={editando}
      onEditar={() => setEditando(true)}
    >
      {carregando ? <ActivityIndicator color="#2563EB" /> : null}
      {erro ? <Text style={styles.error}>{erro}</Text> : null}
      {!carregando && editando ? (
        <View style={styles.form}>
          {formularios.map((item, index) => (
            <View key={`${item.id ?? 'nova'}-${index}`} style={styles.formacao}>
              <View style={styles.formacaoHeader}>
                <Text style={styles.formacaoTitle}>Formação {index + 1}</Text>
                {formularios.length > 1 ? (
                  <Pressable
                    onPress={() => setFormularios((atuais) =>
                      atuais.filter((_, atualIndex) => atualIndex !== index))}
                  >
                    <Text style={styles.removeText}>Remover</Text>
                  </Pressable>
                ) : null}
              </View>
              <Seletor label="Escolaridade" valor={item.escolaridade}
                opcoes={ESCOLARIDADES}
                onChange={(escolaridade) => atualizar(index, {
                  escolaridade: escolaridade as Escolaridade,
                })} />
              <Campo label="Instituição de ensino" value={item.instituicaoEnsino}
                onChangeText={(instituicaoEnsino) => atualizar(index, { instituicaoEnsino })} />
              <Campo label="Curso" value={item.curso}
                onChangeText={(curso) => atualizar(index, { curso })} />
              <Seletor label="Ano de conclusão" valor={item.anoConclusao}
                opcoes={anos}
                onChange={(anoConclusao) => atualizar(index, { anoConclusao })} />
            </View>
          ))}
          <Pressable
            style={styles.addButton}
            onPress={() => setFormularios((atuais) => [...atuais, { ...FORMACAO_VAZIA }])}
          >
            <Plus color="#2563EB" size={17} strokeWidth={2.2} />
            <Text style={styles.addText}>Adicionar outra formação acadêmica</Text>
          </Pressable>
          <Acoes salvando={salvando} onCancelar={cancelar} onSalvar={salvar} />
        </View>
      ) : null}
      {!carregando && !editando ? (
        <View style={styles.formacoesLista}>
          {formacoes.length ? formacoes.map((item, index) => (
            <View key={item.id} style={styles.formacaoResumo}>
              <Text style={styles.formacaoTitle}>Formação {index + 1}</Text>
              <Linha label="Escolaridade" valor={rotulo(ESCOLARIDADES, item.escolaridade)} />
              <Linha label="Instituição de ensino" valor={item.instituicaoEnsino} />
              <Linha label="Curso" valor={item.curso} />
              <Linha label="Ano de conclusão" valor={String(item.anoConclusao)} />
            </View>
          )) : <Text style={styles.empty}>Nenhuma formação cadastrada.</Text>}
        </View>
      ) : null}
    </Card>
  );
}

function Card({
  titulo,
  subtitulo,
  editando,
  onEditar,
  children,
}: {
  titulo: string;
  subtitulo: string;
  editando: boolean;
  onEditar: () => void;
  children: React.ReactNode;
}) {
  return (
    <View style={styles.section}>
      <View style={styles.header}>
        <View style={styles.headerText}>
          <Text style={styles.title}>{titulo}</Text>
          <Text style={styles.subtitle}>{subtitulo}</Text>
        </View>
        {!editando ? (
          <Pressable
            accessibilityLabel={`Editar ${titulo}`}
            style={styles.editButton}
            onPress={onEditar}
          >
            <Pencil color="#2563EB" size={18} strokeWidth={2.2} />
          </Pressable>
        ) : null}
      </View>
      {children}
    </View>
  );
}

function Campo({
  label,
  value,
  onChangeText,
}: {
  label: string;
  value: string;
  onChangeText: (valor: string) => void;
}) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        style={styles.input}
        value={value}
        onChangeText={onChangeText}
        placeholderTextColor="#94A3B8"
      />
    </View>
  );
}

function Seletor({
  label,
  valor,
  opcoes,
  onChange,
}: {
  label: string;
  valor: string;
  opcoes: readonly Opcao[];
  onChange: (valor: string) => void;
}) {
  const [aberto, setAberto] = useState(false);
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <Pressable style={styles.selector} onPress={() => setAberto(true)}>
        <Text style={[styles.selectorText, !valor && styles.placeholder]}>
          {rotulo(opcoes, valor) || 'Selecionar'}
        </Text>
        <ChevronDown color="#64748B" size={18} strokeWidth={2.2} />
      </Pressable>
      <Modal visible={aberto} transparent animationType="fade"
        onRequestClose={() => setAberto(false)}>
        <View style={styles.overlay}>
          <View style={styles.modal}>
            <Text style={styles.modalTitle}>{label}</Text>
            <ScrollView style={styles.options}>
              {opcoes.map(([codigo, texto]) => (
                <Pressable
                  key={codigo}
                  style={[styles.option, valor === codigo && styles.optionActive]}
                  onPress={() => {
                    onChange(codigo);
                    setAberto(false);
                  }}
                >
                  <Text style={styles.optionText}>{texto}</Text>
                </Pressable>
              ))}
            </ScrollView>
            <Pressable style={styles.cancelButton} onPress={() => setAberto(false)}>
              <Text style={styles.cancelText}>Fechar</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </View>
  );
}

function Linha({ label, valor }: { label: string; valor?: string | null }) {
  return (
    <View style={styles.line}>
      <Text style={styles.lineLabel}>{label}</Text>
      <Text style={styles.lineValue}>{valor || 'Não informado'}</Text>
    </View>
  );
}

function Acoes({
  salvando,
  onCancelar,
  onSalvar,
}: {
  salvando: boolean;
  onCancelar: () => void;
  onSalvar: () => void;
}) {
  return (
    <View style={styles.actions}>
      <Pressable style={styles.cancelButton} onPress={onCancelar}>
        <Text style={styles.cancelText}>Cancelar</Text>
      </Pressable>
      <Pressable style={styles.saveButton} disabled={salvando} onPress={onSalvar}>
        <Text style={styles.saveText}>{salvando ? 'Salvando...' : 'Salvar'}</Text>
      </Pressable>
    </View>
  );
}

function criarFormBanco(dados: DadosBancariosResponse | null): FormBanco {
  return {
    banco: dados?.banco ?? '',
    tipoConta: dados?.tipoConta ?? '',
    agencia: dados?.agencia ?? '',
    conta: dados?.conta ?? '',
    chavePix: dados?.chavePix ?? '',
  };
}

function criarFormsFormacao(formacoes: FormacaoAcademicaResponse[]): FormFormacao[] {
  return formacoes.length
    ? formacoes.map((item) => ({
        id: item.id,
        escolaridade: item.escolaridade,
        instituicaoEnsino: item.instituicaoEnsino,
        curso: item.curso,
        anoConclusao: String(item.anoConclusao),
      }))
    : [{ ...FORMACAO_VAZIA }];
}

function rotulo(opcoes: readonly Opcao[], valor?: string | null): string {
  return opcoes.find(([codigo]) => codigo === valor)?.[1] ?? '';
}

function mensagemErro(e: unknown, fallback: string): string {
  if (isAxiosError(e)) {
    return (e.response?.data as ApiError | undefined)?.message ?? fallback;
  }
  return fallback;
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
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  headerText: { flex: 1, gap: 2 },
  title: { fontSize: responsiveFontSize(17), color: '#0F172A', fontWeight: '800' },
  subtitle: { fontSize: responsiveFontSize(12), color: '#64748B' },
  editButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#EFF6FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  form: { gap: 13 },
  field: { gap: 6 },
  label: { color: '#475569', fontSize: responsiveFontSize(13), fontWeight: '700' },
  input: {
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 11,
    color: '#0F172A',
    fontSize: responsiveFontSize(15),
    backgroundColor: '#FFFFFF',
  },
  selector: {
    minHeight: 46,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 11,
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  selectorText: { flex: 1, color: '#0F172A', fontSize: responsiveFontSize(15) },
  placeholder: { color: '#94A3B8' },
  line: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#E2E8F0',
    paddingVertical: 10,
    gap: 4,
  },
  lineLabel: { color: '#475569', fontSize: responsiveFontSize(13), fontWeight: '700' },
  lineValue: { color: '#0F172A', fontSize: responsiveFontSize(14), fontWeight: '700' },
  actions: { flexDirection: 'row', gap: 8, justifyContent: 'flex-end' },
  saveButton: {
    borderRadius: 16,
    paddingHorizontal: 18,
    paddingVertical: 11,
    alignItems: 'center',
    backgroundColor: '#2563EB',
  },
  saveText: { color: '#FFFFFF', fontSize: responsiveFontSize(13), fontWeight: '800' },
  cancelButton: {
    borderRadius: 16,
    paddingHorizontal: 18,
    paddingVertical: 11,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    backgroundColor: '#FFFFFF',
  },
  cancelText: { color: '#334155', fontSize: responsiveFontSize(13), fontWeight: '800' },
  error: {
    color: '#BE123C',
    backgroundColor: '#FFF1F2',
    borderRadius: 16,
    padding: 10,
    fontSize: responsiveFontSize(13),
  },
  formacao: {
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 16,
    padding: 12,
    gap: 12,
    backgroundColor: '#F8FAFC',
  },
  formacaoHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  formacaoTitle: { color: '#0F172A', fontSize: responsiveFontSize(14), fontWeight: '800' },
  removeText: { color: '#E11D48', fontSize: responsiveFontSize(12), fontWeight: '400' },
  addButton: {
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: '#93C5FD',
    borderRadius: 16,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  addText: { color: '#2563EB', fontSize: responsiveFontSize(13), fontWeight: '800' },
  formacoesLista: { gap: 12 },
  formacaoResumo: {
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 16,
    padding: 12,
    backgroundColor: '#F8FAFC',
  },
  empty: { color: '#64748B', fontSize: responsiveFontSize(13) },
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(17, 28, 23, 0.45)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  modal: {
    width: '100%',
    maxWidth: 480,
    maxHeight: '82%',
    borderRadius: 24,
    backgroundColor: '#FFFFFF',
    padding: 16,
    gap: 12,
  },
  modalTitle: { color: '#0F172A', fontSize: responsiveFontSize(17), fontWeight: '800', textAlign: 'center' },
  options: { maxHeight: 430 },
  option: {
    minHeight: 44,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#E2E8F0',
    paddingHorizontal: 10,
    paddingVertical: 11,
  },
  optionActive: { backgroundColor: '#EFF6FF' },
  optionText: { color: '#334155', fontSize: responsiveFontSize(14), fontWeight: '700' },
});
