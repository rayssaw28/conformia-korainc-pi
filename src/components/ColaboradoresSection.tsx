import { isDesktopWeb, responsiveFontSize, responsiveLineHeight } from '@/constants/responsive';
import { useMemo, useState, type ReactNode } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import { ChevronDown, X } from 'lucide-react-native';

import {
  CargoResponse,
  DepartamentoResponse,
  FuncionarioResponse,
  Perfil,
} from '@/api/types';
import { SearchInput } from '@/components/SearchInput';

export type SecaoColaborador = 'dados' | 'documentos' | 'beneficios' | 'avaliacoes' | 'jornada';

export type NovoColaborador = {
  nome: string;
  cpf: string;
  email: string;
  senha: string;
  perfil: Perfil;
  departamentoId: number | null;
  cargoId: number | null;
  gestorId: number | null;
};

type Formulario = {
  nome: string;
  cpf: string;
  email: string;
  senha: string;
  perfil: Perfil;
  departamentoId: string;
  cargoId: string;
  gestorId: string;
};

const FORMULARIO_VAZIO: Formulario = {
  nome: '',
  cpf: '',
  email: '',
  senha: '',
  perfil: 'FUNCIONARIO',
  departamentoId: '',
  cargoId: '',
  gestorId: '',
};

const SECOES: { id: SecaoColaborador; label: string }[] = [
  { id: 'dados', label: 'Dados' },
  { id: 'documentos', label: 'Documentos' },
  { id: 'beneficios', label: 'Benefícios e salário' },
  { id: 'avaliacoes', label: 'Avaliações e LGPD' },
  { id: 'jornada', label: 'Jornada' },
];

export function ColaboradoresSection({
  funcionarios,
  funcionariosDesligados = [],
  departamentos,
  cargos,
  selecionadoId,
  secao,
  onSelecionar,
  onSecaoChange,
  onCadastrar,
  conteudo,
  podeCadastrar,
  secoesDisponiveis,
}: {
  funcionarios: FuncionarioResponse[];
  funcionariosDesligados?: FuncionarioResponse[];
  departamentos: DepartamentoResponse[];
  cargos: CargoResponse[];
  selecionadoId: number | null;
  secao: SecaoColaborador;
  onSelecionar: (id: number) => void | Promise<void>;
  onSecaoChange: (secao: SecaoColaborador) => void;
  onCadastrar: (dados: NovoColaborador) => Promise<void>;
  conteudo: Record<SecaoColaborador, ReactNode>;
  podeCadastrar: boolean;
  secoesDisponiveis: SecaoColaborador[];
}) {
  const { width } = useWindowDimensions();
  const desktopWeb = isDesktopWeb(width);
  const [pesquisa, setPesquisa] = useState('');
  const [departamento, setDepartamento] = useState('');
  const [cadastroAberto, setCadastroAberto] = useState(false);
  const [modoLista, setModoLista] = useState<'ativos' | 'desligados'>('ativos');
  const [desligadoSelecionadoId, setDesligadoSelecionadoId] = useState<number | null>(null);
  const [form, setForm] = useState<Formulario>(FORMULARIO_VAZIO);
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);
  const mapa = useMemo(
    () => new Map(funcionarios.map((funcionario) => [funcionario.id, funcionario])),
    [funcionarios],
  );
  const cargosDisponiveis = useMemo(
    () => cargos.filter((item) => String(item.departamentoId) === form.departamentoId),
    [cargos, form.departamentoId],
  );
  const lideresDisponiveis = useMemo(() => {
    if (!form.departamentoId || !form.cargoId) return [];
    const cargo = cargos.find((item) => String(item.id) === form.cargoId);
    const ceo = funcionarios.find(isCeo);
    if (!cargo?.liderDiretoId) return ceo ? [ceo] : [];

    const elegiveis: FuncionarioResponse[] = [];
    const visitados = new Set<number>();
    let atual = mapa.get(cargo.liderDiretoId);
    while (atual && !visitados.has(atual.id)) {
      visitados.add(atual.id);
      if (String(atual.departamentoId) === form.departamentoId || isCeo(atual)) {
        elegiveis.push(atual);
      }
      atual = atual.gestorId ? mapa.get(atual.gestorId) : undefined;
    }
    if (ceo && !elegiveis.some((item) => item.id === ceo.id)) {
      elegiveis.push(ceo);
    }
    return elegiveis;
  }, [cargos, form.cargoId, form.departamentoId, funcionarios, mapa]);
  const secaoAtiva = secoesDisponiveis.includes(secao)
    ? secao
    : secoesDisponiveis[0];
  const exibindoDesligados = modoLista === 'desligados';
  const listaAtual = exibindoDesligados ? funcionariosDesligados : funcionarios;
  const desligadoSelecionado = funcionariosDesligados.find(
    (item) => item.id === desligadoSelecionadoId,
  ) ?? null;
  const temDetalhe = exibindoDesligados ? Boolean(desligadoSelecionado) : Boolean(selecionadoId);

  const departamentosVisiveis = useMemo(
    () => Array.from(new Set(
      listaAtual
        .map((item) => item.departamentoNome)
        .filter((nome): nome is string => Boolean(nome)),
    )).sort((a, b) => a.localeCompare(b, 'pt-BR')),
    [listaAtual],
  );
  const filtrados = useMemo(() => {
    const termo = pesquisa.trim().toLocaleLowerCase('pt-BR');
    return listaAtual
      .filter((item) => !departamento || item.departamentoNome === departamento)
      .filter((item) => {
        if (!termo) return true;
        return [
          item.nome,
          item.cargoNome,
          item.departamentoNome,
          item.email,
        ].some((valor) => valor?.toLocaleLowerCase('pt-BR').includes(termo));
      })
      .sort((a, b) => {
        if (exibindoDesligados) {
          const dataA = a.dataDesligamento ? new Date(a.dataDesligamento).getTime() : 0;
          const dataB = b.dataDesligamento ? new Date(b.dataDesligamento).getTime() : 0;
          return (dataB - dataA) || a.nome.localeCompare(b.nome, 'pt-BR');
        }
        const nivel = profundidadeHierarquia(a, mapa) - profundidadeHierarquia(b, mapa);
        return nivel || a.nome.localeCompare(b.nome, 'pt-BR');
      });
  }, [departamento, exibindoDesligados, listaAtual, mapa, pesquisa]);

  async function cadastrar() {
    const cpf = form.cpf.replace(/\D/g, '');
    if (!form.nome.trim()
        || cpf.length !== 11
        || !form.email.trim()
        || form.senha.length < 6
        || !form.perfil
        || !form.departamentoId
        || !form.cargoId
        || !form.gestorId) {
      setErro(
        'Todos os campos são obrigatórios. O CPF deve ter 11 dígitos e a senha ao menos 6 caracteres.',
      );
      return;
    }
    setSalvando(true);
    setErro(null);
    try {
      await onCadastrar({
        nome: form.nome.trim(),
        cpf,
        email: form.email.trim(),
        senha: form.senha,
        perfil: form.perfil,
        departamentoId: numeroOuNulo(form.departamentoId),
        cargoId: numeroOuNulo(form.cargoId),
        gestorId: numeroOuNulo(form.gestorId),
      });
      setForm(FORMULARIO_VAZIO);
      setCadastroAberto(false);
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível cadastrar o colaborador.');
    } finally {
      setSalvando(false);
    }
  }

  return (
    <View style={[styles.container, desktopWeb && temDetalhe && styles.containerWeb]}>
      <View style={[styles.section, desktopWeb && temDetalhe && styles.directoryWeb]}>
        <View style={styles.header}>
          <View style={styles.headerText}>
            <Text style={styles.title}>Colaboradores</Text>
            <Text style={styles.subtitle}>
              {podeCadastrar
                ? 'Estrutura, solicitações e pré-admissões'
                : 'Equipe sob sua liderança'}
            </Text>
          </View>
          {podeCadastrar ? (
            <Pressable style={styles.addButton} onPress={() => setCadastroAberto(true)}>
              <Text style={styles.addButtonText}>Novo colaborador</Text>
            </Pressable>
          ) : null}
        </View>

        {podeCadastrar ? (
          <View style={styles.modeTabs}>
            <Pressable
              style={[styles.modeTab, !exibindoDesligados && styles.modeTabActive]}
              onPress={() => {
                setModoLista('ativos');
                setDepartamento('');
                if (selecionadoId && !funcionarios.some((item) => item.id === selecionadoId) && funcionarios[0]) {
                  void onSelecionar(funcionarios[0].id);
                }
              }}
            >
              <Text style={[styles.modeTabText, !exibindoDesligados && styles.modeTabTextActive]}>
                Ativos
              </Text>
            </Pressable>
            <Pressable
              style={[styles.modeTab, exibindoDesligados && styles.modeTabActive]}
              onPress={() => {
                setModoLista('desligados');
                setDepartamento('');
                if (!desligadoSelecionadoId && funcionariosDesligados[0]) {
                  setDesligadoSelecionadoId(funcionariosDesligados[0].id);
                  void onSelecionar(funcionariosDesligados[0].id);
                }
              }}
            >
              <Text style={[styles.modeTabText, exibindoDesligados && styles.modeTabTextActive]}>
                Desligados
              </Text>
            </Pressable>
          </View>
        ) : null}

        <SearchInput
          value={pesquisa}
          onChangeText={setPesquisa}
          placeholder={desktopWeb
            ? 'Pesquisar por nome, cargo ou área'
            : 'Pesquisar por nome, cargo, departamento ou e-mail'}
        />

        <View style={styles.filters}>
          <Filtro
            label="Departamento"
            valor={departamento}
            opcoes={departamentosVisiveis}
            onChange={setDepartamento}
          />
        </View>

        <Text style={styles.resultCount}>
          {filtrados.length} {exibindoDesligados ? 'desligado(s)' : 'colaborador(es)'}
        </Text>
        <View style={styles.employeeList}>
          {filtrados.map((funcionario) => {
            const ativo = exibindoDesligados
              ? desligadoSelecionadoId === funcionario.id
              : selecionadoId === funcionario.id;
            return (
              <Pressable
                key={funcionario.id}
                style={[styles.employee, ativo && styles.employeeActive]}
                onPress={() => {
                  if (exibindoDesligados) {
                    setDesligadoSelecionadoId(funcionario.id);
                    void onSelecionar(funcionario.id);
                    return;
                  }
                  void onSelecionar(funcionario.id);
                }}
              >
                <Avatar nome={funcionario.nome} ativo={ativo} />
                <View style={styles.employeeText}>
                  <View style={styles.employeeHeaderLine}>
                    <Text style={[styles.employeeName, ativo && styles.employeeNameActive]} numberOfLines={2}>
                      {funcionario.nome}
                    </Text>
                    <Text style={[styles.employeeStatus, statusTone(funcionario.statusAdmissao)]}>
                      {rotuloStatus(funcionario.statusAdmissao)}
                    </Text>
                  </View>
                  <Text style={styles.employeeMeta}>
                    {funcionario.cargoNome ?? 'Cargo não informado'} · {funcionario.departamentoNome ?? 'Sem departamento'}
                  </Text>
                  <Text style={styles.employeeLeader}>
                    {exibindoDesligados
                      ? `Desligado em: ${formatarDataCurta(funcionario.dataDesligamento)}`
                      : `Responde a: ${funcionario.gestorNome ?? 'Ninguém'}`}
                  </Text>
                </View>
              </Pressable>
            );
          })}
          {!filtrados.length ? (
            <Text style={styles.empty}>
              {exibindoDesligados
                ? 'Nenhum colaborador desligado encontrado.'
                : 'Nenhum colaborador encontrado.'}
            </Text>
          ) : null}
        </View>
      </View>

      {exibindoDesligados && desligadoSelecionado ? (
        <View style={[styles.detailPane, desktopWeb && styles.detailPaneWeb]}>
          <DesligadoDetalhes funcionario={desligadoSelecionado} />
          <View style={styles.subtabs}>
            {SECOES.filter((item) => secoesDisponiveis.includes(item.id)).map((item) => (
              <Pressable
                key={item.id}
                style={[styles.subtab, secaoAtiva === item.id && styles.subtabActive]}
                onPress={() => onSecaoChange(item.id)}
              >
                <Text style={[styles.subtabText, secaoAtiva === item.id && styles.subtabTextActive]}>
                  {item.label}
                </Text>
              </Pressable>
            ))}
          </View>
          {secaoAtiva ? conteudo[secaoAtiva] : null}
        </View>
      ) : null}

      {!exibindoDesligados && selecionadoId ? (
        <View style={[styles.detailPane, desktopWeb && styles.detailPaneWeb]}>
          <View style={styles.subtabs}>
            {SECOES.filter((item) => secoesDisponiveis.includes(item.id)).map((item) => (
              <Pressable
                key={item.id}
                style={[styles.subtab, secaoAtiva === item.id && styles.subtabActive]}
                onPress={() => onSecaoChange(item.id)}
              >
                <Text style={[styles.subtabText, secaoAtiva === item.id && styles.subtabTextActive]}>
                  {item.label}
                </Text>
              </Pressable>
            ))}
          </View>
          {secaoAtiva ? conteudo[secaoAtiva] : null}
        </View>
      ) : null}

      <Modal
        visible={podeCadastrar && cadastroAberto}
        transparent
        animationType="fade"
        onRequestClose={() => setCadastroAberto(false)}
      >
        <View style={styles.overlay}>
          <View style={styles.modal}>
            <View style={styles.modalHeader}>
              <View style={styles.headerText}>
                <Text style={styles.modalTitle}>Novo colaborador</Text>
                <Text style={styles.subtitle}>Início do processo de pré-admissão</Text>
              </View>
              <Pressable
                accessibilityLabel="Fechar"
                style={styles.iconButton}
                onPress={() => setCadastroAberto(false)}
              >
                <X color="#64748B" size={19} strokeWidth={2.2} />
              </Pressable>
            </View>
            <ScrollView contentContainerStyle={styles.form}>
              {erro ? <Text style={styles.error}>{erro}</Text> : null}
              <Campo label="Nome completo *" value={form.nome}
                onChangeText={(nome) => setForm((atual) => ({ ...atual, nome }))} />
              <Campo label="CPF *" value={form.cpf} keyboardType="numeric"
                onChangeText={(cpf) => setForm((atual) => ({ ...atual, cpf }))} />
              <Campo label="E-mail profissional *" value={form.email}
                onChangeText={(email) => setForm((atual) => ({ ...atual, email }))} />
              <Campo label="Senha temporária *" value={form.senha} secureTextEntry
                onChangeText={(senha) => setForm((atual) => ({ ...atual, senha }))} />
              <SeletorCadastro
                label="Perfil *"
                valor={form.perfil}
                opcoes={[
                  ['FUNCIONARIO', 'Funcionário'],
                  ['GESTOR', 'Gestor'],
                ]}
                obrigatorio
                onChange={(perfil) => setForm((atual) => ({
                  ...atual,
                  perfil: perfil as Perfil,
                }))}
              />
              <SeletorCadastro
                label="Departamento *"
                valor={form.departamentoId}
                opcoes={departamentos.map((item) => [String(item.id), item.nome])}
                obrigatorio
                onChange={(departamentoId) => setForm((atual) => ({
                  ...atual,
                  departamentoId,
                  cargoId: '',
                  gestorId: '',
                }))}
              />
              {form.departamentoId ? (
                <SeletorCadastro
                  label="Cargo *"
                  valor={form.cargoId}
                  opcoes={cargosDisponiveis.map((item) => [String(item.id), item.nome])}
                  obrigatorio
                  onChange={(cargoId) => setForm((atual) => ({
                    ...atual,
                    cargoId,
                    gestorId: '',
                  }))}
                />
              ) : null}
              {form.departamentoId && form.cargoId ? (
                <>
                  <SeletorCadastro
                    label="Líder direto *"
                    valor={form.gestorId}
                    opcoes={lideresDisponiveis.map((item) => [
                      String(item.id),
                      `${item.nome} · ${item.cargoNome ?? 'Cargo não informado'}`,
                    ])}
                    obrigatorio
                    onChange={(gestorId) => setForm((atual) => ({ ...atual, gestorId }))}
                  />
                  {!lideresDisponiveis.length ? (
                    <Text style={styles.hint}>
                      Não há um superior elegível deste departamento para o cargo selecionado.
                    </Text>
                  ) : null}
                </>
              ) : null}
            </ScrollView>
            <View style={styles.actions}>
              <Pressable style={styles.cancelButton} onPress={() => setCadastroAberto(false)}>
                <Text style={styles.cancelText}>Cancelar</Text>
              </Pressable>
              <Pressable style={styles.saveButton} disabled={salvando} onPress={cadastrar}>
                <Text style={styles.saveText}>{salvando ? 'Cadastrando...' : 'Cadastrar'}</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

function DesligadoDetalhes({ funcionario }: { funcionario: FuncionarioResponse }) {
  return (
    <View style={styles.section}>
      <View style={styles.header}>
        <View style={styles.headerText}>
          <Text style={styles.title}>{funcionario.nome}</Text>
          <Text style={styles.subtitle}>Registro preservado em modo leitura</Text>
        </View>
        <Text style={[styles.employeeStatus, styles.employeeStatusDanger]}>
          {rotuloStatus(funcionario.statusAdmissao)}
        </Text>
      </View>

      <View style={styles.detailsGrid}>
        <InfoDesligado label="Data do desligamento" value={formatarDataCurta(funcionario.dataDesligamento)} />
        <InfoDesligado label="Motivo" value={funcionario.motivoDesligamento ?? 'Não informado'} destaque />
        <InfoDesligado label="Responsável" value={funcionario.desligadoPorNome ?? 'Não informado'} />
        <InfoDesligado label="E-mail" value={funcionario.email} />
        <InfoDesligado label="Cargo" value={funcionario.cargoNome ?? 'Não informado'} />
        <InfoDesligado label="Departamento" value={funcionario.departamentoNome ?? 'Não informado'} />
        <InfoDesligado label="Gestor anterior" value={funcionario.gestorNome ?? 'Não informado'} />
        <InfoDesligado label="Admissão" value={formatarDataCurta(funcionario.dataAdmissao)} />
      </View>
    </View>
  );
}

function InfoDesligado({
  label,
  value,
  destaque = false,
}: {
  label: string;
  value: string;
  destaque?: boolean;
}) {
  return (
    <View style={[styles.infoCard, destaque && styles.infoCardHighlight]}>
      <Text style={styles.infoLabel}>{label}</Text>
      <Text style={styles.infoValue}>{value}</Text>
    </View>
  );
}

function Filtro({
  label,
  valor,
  opcoes,
  onChange,
}: {
  label: string;
  valor: string;
  opcoes: string[];
  onChange: (valor: string) => void;
}) {
  return (
    <View style={styles.filter}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.chips}>
        <Pressable
          style={[styles.chip, !valor && styles.chipActive]}
          onPress={() => onChange('')}
        >
          <Text style={[styles.chipText, !valor && styles.chipTextActive]}>Todos</Text>
        </Pressable>
        {opcoes.map((opcao) => (
          <Pressable
            key={opcao}
            style={[styles.chip, valor === opcao && styles.chipActive]}
            onPress={() => onChange(opcao)}
          >
            <Text style={[styles.chipText, valor === opcao && styles.chipTextActive]}>
              {opcao}
            </Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

function Campo({
  label,
  value,
  onChangeText,
  keyboardType,
  secureTextEntry,
}: {
  label: string;
  value: string;
  onChangeText: (valor: string) => void;
  keyboardType?: 'default' | 'numeric';
  secureTextEntry?: boolean;
}) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        style={styles.input}
        value={value}
        onChangeText={onChangeText}
        keyboardType={keyboardType}
        secureTextEntry={secureTextEntry}
        autoCapitalize={label.includes('E-mail') ? 'none' : 'sentences'}
      />
    </View>
  );
}

function SeletorCadastro({
  label,
  valor,
  opcoes,
  onChange,
  obrigatorio = false,
}: {
  label: string;
  valor: string;
  opcoes: string[][];
  onChange: (valor: string) => void;
  obrigatorio?: boolean;
}) {
  const [aberto, setAberto] = useState(false);
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <Pressable style={styles.selector} onPress={() => setAberto(true)}>
        <Text style={[styles.selectorText, !valor && styles.placeholder]}>
          {opcoes.find(([id]) => id === valor)?.[1] ?? 'Selecionar'}
        </Text>
        <ChevronDown color="#64748B" size={18} strokeWidth={2.2} />
      </Pressable>
      <Modal visible={aberto} transparent animationType="fade" onRequestClose={() => setAberto(false)}>
        <View style={styles.overlay}>
          <View style={styles.optionModal}>
            <Text style={styles.modalTitle}>{label}</Text>
            <ScrollView>
              {!obrigatorio ? (
                <Pressable style={styles.option} onPress={() => {
                  onChange('');
                  setAberto(false);
                }}>
                  <Text style={styles.optionText}>Não informado</Text>
                </Pressable>
              ) : null}
              {opcoes.map(([id, texto]) => (
                <Pressable key={id} style={styles.option} onPress={() => {
                  onChange(id);
                  setAberto(false);
                }}>
                  <Text style={styles.optionText}>{texto}</Text>
                </Pressable>
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

function profundidadeHierarquia(
  funcionario: FuncionarioResponse,
  mapa: Map<number, FuncionarioResponse>,
): number {
  let nivel = 0;
  let atual = funcionario;
  const visitados = new Set<number>();
  while (atual.gestorId && mapa.has(atual.gestorId) && !visitados.has(atual.id)) {
    visitados.add(atual.id);
    atual = mapa.get(atual.gestorId)!;
    nivel += 1;
  }
  return nivel;
}

function numeroOuNulo(valor: string): number | null {
  return valor ? Number(valor) : null;
}

function formatarDataCurta(valor?: string | null): string {
  if (!valor) return 'Não informado';
  const data = new Date(valor);
  if (Number.isNaN(data.getTime())) return 'Não informado';
  return data.toLocaleDateString('pt-BR');
}

function isCeo(funcionario: FuncionarioResponse): boolean {
  return funcionario.cargoNome?.trim().toLocaleLowerCase('pt-BR') === 'ceo';
}

function rotuloStatus(status: FuncionarioResponse['statusAdmissao']): string {
  if (status === 'PRE_ADMISSAO') return 'Pré-admissão';
  if (status === 'AGUARDANDO_APROVACAO') return 'Aguardando RH';
  if (status === 'DESLIGADO') return 'Desligado';
  return 'Ativo';
}

function Avatar({ nome, ativo }: { nome: string; ativo: boolean }) {
  return (
    <View style={[styles.avatar, ativo && styles.avatarActive]}>
      <Text style={[styles.avatarText, ativo && styles.avatarTextActive]}>{iniciais(nome)}</Text>
    </View>
  );
}

function statusTone(status: FuncionarioResponse['statusAdmissao']) {
  if (status === 'AGUARDANDO_APROVACAO') return styles.employeeStatusWarning;
  if (status === 'PRE_ADMISSAO') return styles.employeeStatusInfo;
  if (status === 'DESLIGADO') return styles.employeeStatusDanger;
  return styles.employeeStatusOk;
}

function iniciais(nome: string): string {
  return nome
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((parte) => parte.charAt(0).toUpperCase())
    .join('');
}

const styles = StyleSheet.create({
  container: { gap: 16 },
  containerWeb: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 20,
  },
  directoryWeb: {
    width: 390,
    flexShrink: 0,
  },
  detailPane: { gap: 16 },
  detailPaneWeb: {
    flex: 1,
    minWidth: 0,
  },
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
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  headerText: { flex: 1, gap: 2 },
  title: { color: '#0F172A', fontSize: responsiveFontSize(18), fontWeight: '900' },
  subtitle: { color: '#64748B', fontSize: responsiveFontSize(13) },
  addButton: {
    backgroundColor: '#2563EB',
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  addButtonText: { color: '#FFF', fontSize: responsiveFontSize(12), fontWeight: '800' },
  modeTabs: {
    flexDirection: 'row',
    backgroundColor: '#F1F5F9',
    borderRadius: 18,
    padding: 5,
    gap: 6,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  modeTab: {
    flex: 1,
    borderRadius: 13,
    paddingVertical: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modeTabActive: {
    backgroundColor: '#FFFFFF',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 1,
  },
  modeTabText: { color: '#64748B', fontSize: responsiveFontSize(12), fontWeight: '800' },
  modeTabTextActive: { color: '#2563EB', fontWeight: '900' },
  filters: { gap: 10 },
  filter: { gap: 6 },
  label: { color: '#334155', fontSize: responsiveFontSize(13), fontWeight: '800' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 999,
    paddingHorizontal: 11,
    paddingVertical: 8,
    backgroundColor: '#FFF',
  },
  chipActive: { backgroundColor: '#2563EB', borderColor: '#2563EB' },
  chipText: { color: '#475569', fontSize: responsiveFontSize(12), fontWeight: '800' },
  chipTextActive: { color: '#FFF' },
  resultCount: { color: '#64748B', fontSize: responsiveFontSize(12), fontWeight: '800' },
  employeeList: { gap: 10 },
  empty: {
    color: '#64748B',
    backgroundColor: '#F8FAFC',
    borderRadius: 16,
    padding: 14,
    fontSize: responsiveFontSize(12),
    fontWeight: '700',
    textAlign: 'center',
  },
  employee: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 16,
    padding: 13,
    backgroundColor: '#FFFFFF',
  },
  employeeActive: { borderColor: '#2563EB', backgroundColor: '#EFF6FF' },
  avatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#EFF6FF',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    marginTop: 2,
  },
  avatarActive: {
    backgroundColor: '#2563EB',
    borderColor: '#2563EB',
  },
  avatarText: { color: '#2563EB', fontSize: responsiveFontSize(13), fontWeight: '900' },
  avatarTextActive: { color: '#FFFFFF' },
  employeeText: { flex: 1, gap: 4, minWidth: 0 },
  employeeHeaderLine: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
  },
  employeeName: { color: '#0F172A', flex: 1, fontSize: responsiveFontSize(14), fontWeight: '900', lineHeight: responsiveLineHeight(19) },
  employeeNameActive: { color: '#047857' },
  employeeMeta: { color: '#475569', fontSize: responsiveFontSize(12), lineHeight: responsiveLineHeight(17) },
  employeeLeader: { color: '#64748B', fontSize: responsiveFontSize(11), lineHeight: responsiveLineHeight(16) },
  employeeStatus: {
    minWidth: 74,
    flexShrink: 0,
    overflow: 'hidden',
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 6,
    textAlign: 'center',
    fontSize: responsiveFontSize(10),
    fontWeight: '900',
  },
  employeeStatusOk: { color: '#047857', backgroundColor: '#ECFDF5' },
  employeeStatusWarning: { color: '#B45309', backgroundColor: '#FEF3C7' },
  employeeStatusInfo: { color: '#1D4ED8', backgroundColor: '#EFF6FF' },
  employeeStatusDanger: { color: '#BE123C', backgroundColor: '#FFF1F2' },
  detailsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  infoCard: {
    flexGrow: 1,
    flexBasis: 220,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#F8FAFC',
    borderRadius: 18,
    padding: 14,
    gap: 5,
  },
  infoCardHighlight: {
    flexBasis: '100%',
    borderColor: '#FECACA',
    backgroundColor: '#FFF1F2',
  },
  infoLabel: { color: '#64748B', fontSize: responsiveFontSize(11), fontWeight: '800' },
  infoValue: { color: '#0F172A', fontSize: responsiveFontSize(14), fontWeight: '800', lineHeight: responsiveLineHeight(20) },
  subtabs: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    backgroundColor: '#F1F5F9',
    borderRadius: 18,
    padding: 6,
    gap: 6,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  subtab: { borderRadius: 12, paddingHorizontal: 14, paddingVertical: 10 },
  subtabActive: { backgroundColor: '#FFF' },
  subtabText: { color: '#64748B', fontSize: responsiveFontSize(12), fontWeight: '800' },
  subtabTextActive: { color: '#2563EB', fontWeight: '900' },
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(15,23,42,0.58)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  modal: {
    width: '100%',
    maxWidth: 620,
    maxHeight: '90%',
    borderRadius: 24,
    backgroundColor: '#FFF',
    padding: 16,
    gap: 14,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
  },
  modalTitle: { color: '#0F172A', fontSize: responsiveFontSize(18), fontWeight: '900' },
  iconButton: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F1F5F9',
  },
  form: { gap: 11 },
  field: { gap: 6 },
  input: {
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: '#0F172A',
    fontSize: responsiveFontSize(14),
  },
  selector: {
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 11,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  selectorText: { flex: 1, color: '#0F172A', fontSize: responsiveFontSize(13) },
  placeholder: { color: '#94A3B8' },
  error: { color: '#BE123C', backgroundColor: '#FFF1F2', borderRadius: 16, padding: 10 },
  hint: { color: '#B45309', backgroundColor: '#FFFBEB', borderRadius: 16, padding: 10, fontSize: responsiveFontSize(12) },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8 },
  cancelButton: {
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 16,
    paddingHorizontal: 15,
    paddingVertical: 10,
  },
  cancelText: { color: '#334155', fontSize: responsiveFontSize(12), fontWeight: '800' },
  saveButton: {
    backgroundColor: '#2563EB',
    borderRadius: 16,
    paddingHorizontal: 15,
    paddingVertical: 10,
  },
  saveText: { color: '#FFF', fontSize: responsiveFontSize(12), fontWeight: '800' },
  optionModal: {
    width: '100%',
    maxWidth: 480,
    maxHeight: '75%',
    borderRadius: 12,
    backgroundColor: '#FFF',
    padding: 16,
    gap: 10,
  },
  option: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#E2E8F0',
    padding: 12,
  },
  optionText: { color: '#334155', fontSize: responsiveFontSize(13), fontWeight: '700' },
});
