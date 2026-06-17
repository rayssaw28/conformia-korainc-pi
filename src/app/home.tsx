import {
  isDesktopWeb,
  isWideWeb,
  responsiveFontSize,
  responsiveLineHeight,
} from '@/constants/responsive';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  ActivityIndicator,
  Linking,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import { isAxiosError } from 'axios';
import { router } from 'expo-router';
import * as SecureStore from 'expo-secure-store';
import {
  ArrowLeft,
  Clock3,
  FileText,
  Gift,
  Home,
  Network,
  Settings,
  UserRound,
  UsersRound,
} from 'lucide-react-native';

import { api } from '@/api/client';
import { getTrocaSenhaObrigatoria, limparTrocaSenhaObrigatoria, logout } from '@/api/auth';
import {
  ApiError,
  AtestadoResponse,
  AvaliacaoResponse,
  BeneficioAdminResponse,
  BeneficioLoteRequest,
  BeneficioRequest,
  BeneficioResponse,
  CargoResponse,
  ConsentimentoResponse,
  DadosBancariosResponse,
  DemonstrativoHoleriteResponse,
  DepartamentoResponse,
  DocumentoResponse,
  EspelhoPontoResponse,
  FuncionarioFeedbackResumo,
  FuncionarioResponse,
  FormacaoAcademicaResponse,
  HistoricoAlteracaoFuncionarioResponse,
  HoleriteResponse,
  NotificacaoFuncionarioResponse,
  OrganogramaNode,
  Perfil,
  RequisitoDocumentoResponse,
  StatusAdmissao,
  TermoLgpdResponse,
} from '@/api/types';
import { PessoalSection } from '@/components/PessoalSection';
import {
  DadosBancariosSection,
  FormacaoAcademicaSection,
} from '@/components/PessoalComplementarSections';
import { OrganogramaSection } from '@/components/OrganogramaSection';
import { DocumentosSection } from '@/components/DocumentosSection';
import { AtestadosSection } from '@/components/AtestadosSection';
import { AvaliacoesInicioSection } from '@/components/AvaliacoesInicioSection';
import { AdminBeneficiosSection } from '@/components/AdminBeneficiosSection';
import { AdministracaoSection } from '@/components/AdministracaoSection';
import { GestaoColaboradorActions } from '@/components/GestaoColaboradorActions';
import { HoleritesSection } from '@/components/HoleritesSection';
import { AdminDocumentosSection } from '@/components/AdminDocumentosSection';
import { AdminJornadaSection } from '@/components/AdminJornadaSection';
import { HistoricoGestorSection } from '@/components/HistoricoGestorSection';
import {
  ColaboradoresSection,
  NovoColaborador,
  SecaoColaborador,
} from '@/components/ColaboradoresSection';

type Aba = 'inicio' | 'pessoal' | 'arquivos' | 'rh' | 'jornada' | 'colaboradores' | 'administracao' | 'org';
type IconeMenu = 'inicio' | 'pessoal' | 'arquivos' | 'rh' | 'jornada' | 'colaboradores' | 'administracao' | 'org';

type SolicitacaoRh = {
  id: string;
  funcionarioId: number;
  funcionarioNome: string;
  titulo: string;
  descricao: string;
  criadoEm: string;
  secao: SecaoColaborador;
};

type NotificacaoMural = {
  id: string;
  titulo: string;
  descricao: string;
  criadoEm: string;
  aba: Aba;
  funcionarioId?: number;
  secaoColaborador?: SecaoColaborador;
};

const NOTIFICACOES_LIDAS_KEY = 'conformia_notificacoes_lidas';
const AVALIACOES_VISUALIZADAS_KEY = 'conformia_avaliacoes_visualizadas';
const SISTEMA_PONTO_URL = 'https://example.com/integracao-ponto';

const tabs: { id: Aba; label: string; icon: IconeMenu }[] = [
  { id: 'inicio', label: 'Início', icon: 'inicio' },
  { id: 'pessoal', label: 'Meus Dados', icon: 'pessoal' },
  { id: 'arquivos', label: 'Documentos', icon: 'arquivos' },
  { id: 'rh', label: 'Benefícios e Salário', icon: 'rh' },
  { id: 'jornada', label: 'Jornada', icon: 'jornada' },
  { id: 'colaboradores', label: 'Colaboradores', icon: 'colaboradores' },
  { id: 'administracao', label: 'Administração', icon: 'administracao' },
  { id: 'org', label: 'Organograma', icon: 'org' },
];

const labelsPerfil: Record<Perfil, string> = {
  ADMIN: 'RH',
  GESTOR: 'Gestor',
  FUNCIONARIO: 'Funcionário',
};

const labelsAdmissao: Record<StatusAdmissao, string> = {
  PRE_ADMISSAO: 'Pré-admissão',
  AGUARDANDO_APROVACAO: 'Aguardando aprovação',
  ATIVO: 'Ativo',
  DESLIGADO: 'Desligado',
};

export default function HomeScreen() {
  const { width } = useWindowDimensions();
  const desktopWeb = isDesktopWeb(width);
  const wideWeb = isWideWeb(width);
  const webContentWidth = Math.min(width - 64, 1360);
  const webModuleColumns = wideWeb ? 5 : 4;
  const webModuleWidth = desktopWeb
    ? Math.min(240, Math.floor((webContentWidth - (webModuleColumns - 1) * 14) / webModuleColumns))
    : undefined;
  const [aba, setAba] = useState<Aba>('inicio');
  const [me, setMe] = useState<FuncionarioResponse | null>(null);
  const [funcionarios, setFuncionarios] = useState<FuncionarioResponse[]>([]);
  const [funcionariosDesligados, setFuncionariosDesligados] = useState<FuncionarioResponse[]>([]);
  const [organograma, setOrganograma] = useState<OrganogramaNode[]>([]);
  const [departamentos, setDepartamentos] = useState<DepartamentoResponse[]>([]);
  const [cargos, setCargos] = useState<CargoResponse[]>([]);
  const [requisitosDocumentos, setRequisitosDocumentos] = useState<RequisitoDocumentoResponse[]>([]);
  const [solicitacoesRh, setSolicitacoesRh] = useState<SolicitacaoRh[]>([]);
  const [funcionarioSelecionadoId, setFuncionarioSelecionadoId] = useState<number | null>(null);
  const [secaoColaborador, setSecaoColaborador] = useState<SecaoColaborador>('dados');

  const [documentos, setDocumentos] = useState<DocumentoResponse[]>([]);
  const [demonstrativosHolerite, setDemonstrativosHolerite] = useState<DemonstrativoHoleriteResponse[]>([]);
  const [demonstrativosGerais, setDemonstrativosGerais] = useState<DemonstrativoHoleriteResponse[]>([]);
  const [atestados, setAtestados] = useState<AtestadoResponse[]>([]);
  const [beneficios, setBeneficios] = useState<BeneficioResponse[]>([]);
  const [beneficiosAdministrativos, setBeneficiosAdministrativos] = useState<BeneficioAdminResponse[]>([]);
  const [ponto, setPonto] = useState<EspelhoPontoResponse[]>([]);
  const [atestadosAdministrativos, setAtestadosAdministrativos] = useState<AtestadoResponse[]>([]);
  const [pontoAdministrativo, setPontoAdministrativo] = useState<EspelhoPontoResponse[]>([]);
  const [dadosBancariosAlvo, setDadosBancariosAlvo] = useState<DadosBancariosResponse | null>(null);
  const [formacoesAlvo, setFormacoesAlvo] = useState<FormacaoAcademicaResponse[]>([]);
  const [avaliacoesInicio, setAvaliacoesInicio] = useState<AvaliacaoResponse[]>([]);
  const [avaliacoesAlvo, setAvaliacoesAlvo] = useState<AvaliacaoResponse[]>([]);
  const [diretorioFeedback, setDiretorioFeedback] = useState<FuncionarioFeedbackResumo[]>([]);
  const [consentimentos, setConsentimentos] = useState<ConsentimentoResponse[]>([]);
  const [consentimentosAlvo, setConsentimentosAlvo] = useState<ConsentimentoResponse[]>([]);
  const [termoLgpd, setTermoLgpd] = useState<TermoLgpdResponse | null>(null);
  const [historicoAlteracoes, setHistoricoAlteracoes] = useState<HistoricoAlteracaoFuncionarioResponse[]>([]);
  const [muralDocumentos, setMuralDocumentos] = useState<DocumentoResponse[]>([]);
  const [muralHolerites, setMuralHolerites] = useState<HoleriteResponse[]>([]);
  const [muralBeneficios, setMuralBeneficios] = useState<BeneficioResponse[]>([]);
  const [notificacoesSistema, setNotificacoesSistema] = useState<NotificacaoFuncionarioResponse[]>([]);
  const [notificacoesLidas, setNotificacoesLidas] = useState<string[]>([]);
  const [avaliacoesVisualizadas, setAvaliacoesVisualizadas] = useState<number[]>([]);

  const [carregando, setCarregando] = useState(true);
  const [atualizando, setAtualizando] = useState(false);
  const [trocaSenhaObrigatoria, setTrocaSenhaObrigatoria] = useState(false);
  const [mensagem, setMensagem] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const funcionarioSelecionadoIdRef = useRef<number | null>(null);

  const isAdmin = me?.perfil === 'ADMIN';
  const isGestor = me?.perfil === 'GESTOR';
  const alvoId = funcionarioSelecionadoId ?? me?.id ?? null;
  const funcionariosConsulta = useMemo(() => {
    const mapa = new Map<number, FuncionarioResponse>();
    [...funcionarios, ...funcionariosDesligados].forEach((funcionario) => {
      mapa.set(funcionario.id, funcionario);
    });
    return Array.from(mapa.values());
  }, [funcionarios, funcionariosDesligados]);
  const alvo = useMemo(
    () => funcionariosConsulta.find((f) => f.id === alvoId) ?? me,
    [alvoId, funcionariosConsulta, me],
  );
  const colaboradorAlvo = useMemo(
    () => funcionariosConsulta.find((funcionario) => funcionario.id === alvoId)
      ?? (isAdmin ? me : null),
    [alvoId, funcionariosConsulta, isAdmin, me],
  );
  const colaboradorAlvoDesligado = colaboradorAlvo?.statusAdmissao === 'DESLIGADO';

  const carregarDadosAlvo = useCallback(
    async (id: number, meuId: number, perfil: Perfil) => {
      const proprio = id === meuId;
      const admin = perfil === 'ADMIN';
      const prefixo = proprio && !admin
        ? '/api/funcionarios/me'
        : `/api/funcionarios/${id}`;
      const gestorConsultandoEquipe = perfil === 'GESTOR' && !proprio;
      const [
        docs,
        hols,
        demonstrativos,
        ates,
        bens,
        pts,
        historico,
        dadosBancarios,
        formacoes,
        consentimentosDoAlvo,
        avaliacoesDoAlvo,
      ] = await Promise.all([
        gestorConsultandoEquipe
          ? Promise.resolve([])
          : buscarLista<DocumentoResponse>(`${prefixo}/documentos`),
        gestorConsultandoEquipe
          ? Promise.resolve([])
          : buscarLista<HoleriteResponse>(`${prefixo}/holerites`),
        gestorConsultandoEquipe
          ? buscarLista<DemonstrativoHoleriteResponse>(`${prefixo}/holerites/demonstrativos`)
          : buscarLista<DemonstrativoHoleriteResponse>(`${prefixo}/holerites/demonstrativos`),
        buscarLista<AtestadoResponse>(`${prefixo}/atestados`),
        gestorConsultandoEquipe
          ? Promise.resolve([])
          : buscarLista<BeneficioResponse>(`${prefixo}/beneficios`),
        buscarLista<EspelhoPontoResponse>(`${prefixo}/espelho-ponto`),
        admin
          ? buscarLista<HistoricoAlteracaoFuncionarioResponse>(`/api/funcionarios/${id}/historico`)
          : Promise.resolve([]),
        admin || proprio
          ? buscarObjetoOpcional<DadosBancariosResponse>(
          proprio
            ? '/api/funcionarios/me/dados-bancarios'
            : `/api/funcionarios/${id}/dados-bancarios`,
          )
          : Promise.resolve(null),
        buscarLista<FormacaoAcademicaResponse>(
          proprio
            ? '/api/funcionarios/me/formacoes'
            : `/api/funcionarios/${id}/formacoes`,
        ),
        admin || perfil === 'GESTOR'
          ? buscarLista<ConsentimentoResponse>(`${prefixo}/consentimento`)
          : Promise.resolve([]),
        perfil === 'GESTOR'
          ? buscarLista<AvaliacaoResponse>(`${prefixo}/avaliacoes`)
          : Promise.resolve([]),
      ]);

      setDocumentos(docs);
      setDemonstrativosHolerite(demonstrativos);
      setAtestados(ates);
      setBeneficios(bens);
      setPonto(pts);
      setHistoricoAlteracoes(historico);
      setDadosBancariosAlvo(dadosBancarios);
      setFormacoesAlvo(formacoes);
      setConsentimentosAlvo(consentimentosDoAlvo);
      setAvaliacoesAlvo(avaliacoesDoAlvo);

      if (id === meuId) {
        setMuralDocumentos(docs);
        setMuralHolerites(hols);
        setMuralBeneficios(bens);
      }
    },
    [],
  );

  const carregar = useCallback(async () => {
    setErro(null);
    setMensagem(null);
    setCarregando(true);
    try {
      const { data: meusDados } = await api.get<FuncionarioResponse>('/api/funcionarios/me');
      setMe(meusDados);
      setTrocaSenhaObrigatoria(await getTrocaSenhaObrigatoria());

      const [
        lista,
        desligados,
        fila,
        arvore,
        docsMural,
        holsMural,
        demonstrativosMural,
        bensMural,
        notificacoesDoSistema,
        meusConsentimentos,
        termoAtual,
        lidas,
        avsInicio,
        visualizadas,
        departamentosAtivos,
        cargosAtivos,
        diretorioFeedbackAtivo,
        beneficiosAdmin,
        requisitosAtivos,
        atestadosPendentes,
        saldosPonto,
      ] = await Promise.all([
        buscarLista<FuncionarioResponse>('/api/funcionarios'),
        meusDados.perfil === 'ADMIN'
          ? buscarLista<FuncionarioResponse>('/api/funcionarios/desligados')
          : Promise.resolve([]),
        meusDados.perfil === 'ADMIN'
          ? buscarLista<FuncionarioResponse>('/api/funcionarios/pendentes')
          : Promise.resolve([]),
        buscarLista<OrganogramaNode>('/api/organograma'),
        meusDados.perfil === 'ADMIN'
          ? Promise.resolve([])
          : buscarLista<DocumentoResponse>('/api/funcionarios/me/documentos'),
        meusDados.perfil === 'ADMIN'
          ? buscarLista<HoleriteResponse>('/api/holerites')
          : buscarLista<HoleriteResponse>('/api/funcionarios/me/holerites'),
        meusDados.perfil === 'FUNCIONARIO'
          ? buscarLista<DemonstrativoHoleriteResponse>('/api/funcionarios/me/holerites/demonstrativos')
          : buscarLista<DemonstrativoHoleriteResponse>('/api/holerites/demonstrativos'),
        meusDados.perfil === 'ADMIN'
          ? Promise.resolve([])
          : buscarLista<BeneficioResponse>('/api/funcionarios/me/beneficios'),
        meusDados.perfil === 'ADMIN'
          ? Promise.resolve([])
          : buscarLista<NotificacaoFuncionarioResponse>('/api/funcionarios/me/notificacoes'),
        meusDados.perfil === 'ADMIN'
          ? Promise.resolve([])
          : buscarLista<ConsentimentoResponse>('/api/funcionarios/me/consentimento'),
        buscarObjeto<TermoLgpdResponse>('/api/termos/lgpd/atual'),
        carregarNotificacoesLidas(meusDados.id),
        meusDados.perfil === 'ADMIN'
          ? Promise.resolve([])
          : buscarLista<AvaliacaoResponse>('/api/funcionarios/me/avaliacoes'),
        carregarAvaliacoesVisualizadas(meusDados.id),
        buscarLista<DepartamentoResponse>('/api/departamentos'),
        buscarLista<CargoResponse>('/api/cargos'),
        meusDados.perfil === 'ADMIN'
          ? Promise.resolve([])
          : buscarLista<FuncionarioFeedbackResumo>('/api/funcionarios/diretorio-feedback'),
        meusDados.perfil === 'ADMIN'
          ? buscarLista<BeneficioAdminResponse>('/api/beneficios')
          : Promise.resolve([]),
        buscarLista<RequisitoDocumentoResponse>('/api/requisitos-documentos'),
        meusDados.perfil === 'ADMIN'
          ? buscarLista<AtestadoResponse>('/api/atestados/pendentes')
          : Promise.resolve([]),
        meusDados.perfil === 'ADMIN'
          ? buscarLista<EspelhoPontoResponse>('/api/espelho-ponto/saldos')
          : Promise.resolve([]),
      ]);

      setFuncionarios(lista.length ? lista : [meusDados]);
      setFuncionariosDesligados(desligados);
      setOrganograma(arvore);
      setDepartamentos(departamentosAtivos.filter((item) => item.ativo));
      setCargos(cargosAtivos.filter((item) => item.ativo));
      setRequisitosDocumentos(requisitosAtivos);
      setDiretorioFeedback(diretorioFeedbackAtivo);
      setBeneficiosAdministrativos(beneficiosAdmin);
      setMuralDocumentos(docsMural);
      setMuralHolerites(holsMural);
      setDemonstrativosGerais(demonstrativosMural);
      setDemonstrativosHolerite(demonstrativosMural);
      setMuralBeneficios(bensMural);
      setNotificacoesSistema(notificacoesDoSistema);
      setConsentimentos(meusConsentimentos);
      setTermoLgpd(termoAtual);
      setNotificacoesLidas(lidas);
      setAvaliacoesInicio(avsInicio);
      setAvaliacoesVisualizadas(visualizadas);
      if (meusDados.perfil === 'ADMIN') {
        setAtestadosAdministrativos(atestadosPendentes);
        setPontoAdministrativo(saldosPonto);
      }
      setSolicitacoesRh(
        meusDados.perfil === 'ADMIN'
          ? await carregarSolicitacoesRh(lista, fila, meusDados.id)
          : [],
      );

      const idInicial = funcionarioSelecionadoIdRef.current
        ?? (meusDados.perfil === 'ADMIN' ? lista[0]?.id : meusDados.id)
        ?? meusDados.id;
      funcionarioSelecionadoIdRef.current = idInicial;
      setFuncionarioSelecionadoId(idInicial);
      await carregarDadosAlvo(idInicial, meusDados.id, meusDados.perfil);
    } catch (e) {
      setErro(mensagemErro(e, 'Não foi possível carregar os dados da API.'));
    } finally {
      setCarregando(false);
    }
  }, [carregarDadosAlvo]);

  useEffect(() => {
    carregar();
  }, [carregar]);

  async function trocarAlvo(id: number) {
    if (!me) {
      return;
    }
    funcionarioSelecionadoIdRef.current = id;
    setFuncionarioSelecionadoId(id);
    setAtualizando(true);
    setMensagem(null);
    setErro(null);
    try {
      await carregarDadosAlvo(id, me.id, me.perfil);
    } catch (e) {
      setErro(mensagemErro(e, 'Não foi possível trocar o colaborador.'));
    } finally {
      setAtualizando(false);
    }
  }

  async function abrirAba(id: Aba) {
    if (id === 'colaboradores' && isGestor) {
      const selecionadoEstaNaEquipe = funcionarios.some(
        (funcionario) => funcionario.id === funcionarioSelecionadoId,
      );
      if (!selecionadoEstaNaEquipe) {
        const primeiro = funcionarios[0];
        if (primeiro && me) {
          await trocarAlvo(primeiro.id);
        }
      }
      setSecaoColaborador('dados');
      setAba(id);
      return;
    }
    if (!isAdmin && id !== 'colaboradores' && me && alvoId !== me.id) {
      await trocarAlvo(me.id);
    }
    setAba(id);
  }

  async function dadosPessoaisAtualizados(data: FuncionarioResponse) {
    setMe(data);
    setMensagem('Dados pessoais atualizados.');
    setFuncionarios((atuais) => atuais.map((item) => (item.id === data.id ? data : item)));
    const arvore = await buscarLista<OrganogramaNode>('/api/organograma');
    setOrganograma(arvore);
  }

  async function submeterAdmissao() {
    setAtualizando(true);
    setMensagem(null);
    try {
      const { data } = await api.post<FuncionarioResponse>('/api/funcionarios/me/submeter');
      setMe(data);
      setMensagem('Pré-admissão enviada para avaliação do RH.');
      await carregar();
    } catch (e) {
      setErro(mensagemErro(e, 'Não foi possível submeter a pré-admissão.'));
    } finally {
      setAtualizando(false);
    }
  }

  async function registrarConsentimento() {
    setAtualizando(true);
    setMensagem(null);
    try {
      await api.post('/api/funcionarios/me/consentimento');
      const atualizados = await buscarLista<ConsentimentoResponse>(
        '/api/funcionarios/me/consentimento',
      );
      setConsentimentos(atualizados);
      setMensagem('Termo LGPD assinado.');
    } catch (e) {
      setErro(mensagemErro(e, 'Não foi possível assinar o termo LGPD.'));
    } finally {
      setAtualizando(false);
    }
  }

  async function abrirTermosLgpd() {
    if (!termoLgpd) {
      return;
    }
    try {
      await Linking.openURL(termoLgpd.url);
    } catch {
      setErro('Não foi possível abrir o link dos termos LGPD.');
    }
  }

  async function abrirSistemaPonto() {
    try {
      await Linking.openURL(SISTEMA_PONTO_URL);
    } catch {
      setErro('Não foi possível abrir o sistema externo de ponto.');
    }
  }

  async function aprovarAdmissao(id: number) {
    await executarAcao(`/api/funcionarios/${id}/aprovar`, 'Admissão aprovada.');
  }

  async function reprovarAdmissao(id: number, motivo: string) {
    setAtualizando(true);
    setMensagem(null);
    try {
      await api.post(`/api/funcionarios/${id}/reprovar`, {
        motivo,
      });
      setMensagem('Admissão reprovada para revisão.');
      await carregar();
    } catch (e) {
      setErro(mensagemErro(e, 'Não foi possível reprovar a admissão.'));
    } finally {
      setAtualizando(false);
    }
  }

  async function aprovarDocumento(id: number) {
    await executarAcao(`/api/documentos/${id}/aprovar`, 'Documento aprovado.');
  }

  async function reprovarDocumento(id: number, motivo: string) {
    await executarAcao(`/api/documentos/${id}/reprovar`, 'Documento reprovado.', { motivo });
  }

  async function aprovarAtestado(id: number) {
    await executarAcao(`/api/atestados/${id}/aprovar`, 'Atestado aprovado.');
  }

  async function reprovarAtestado(id: number, motivo: string) {
    await executarAcao(`/api/atestados/${id}/reprovar`, 'Atestado reprovado.', { motivo });
  }

  async function removerDocumento(id: number) {
    await executarExclusao(`/api/documentos/${id}`, 'Documento removido.');
  }

  async function removerAtestado(id: number) {
    await executarExclusao(`/api/atestados/${id}`, 'Atestado removido.');
  }

  async function executarAcao(url: string, sucesso: string, body?: object) {
    setAtualizando(true);
    setMensagem(null);
    try {
      await api.post(url, body);
      setMensagem(sucesso);
      await carregar();
    } catch (e) {
      setErro(mensagemErro(e, 'Não foi possível concluir a ação.'));
    } finally {
      setAtualizando(false);
    }
  }

  async function executarExclusao(url: string, sucesso: string) {
    setAtualizando(true);
    setErro(null);
    try {
      await api.delete(url);
      setMensagem(sucesso);
      await carregar();
    } catch (e) {
      setErro(mensagemErro(e, 'Não foi possível concluir a ação.'));
    } finally {
      setAtualizando(false);
    }
  }

  async function atualizarCadastrosAdministrativos() {
    const [departamentosAtualizados, cargosAtualizados, termoAtual, requisitosAtualizados] = await Promise.all([
      buscarLista<DepartamentoResponse>('/api/departamentos'),
      buscarLista<CargoResponse>('/api/cargos'),
      buscarObjeto<TermoLgpdResponse>('/api/termos/lgpd/atual'),
      buscarLista<RequisitoDocumentoResponse>('/api/requisitos-documentos'),
    ]);
    setDepartamentos(departamentosAtualizados.filter((item) => item.ativo));
    setCargos(cargosAtualizados.filter((item) => item.ativo));
    setTermoLgpd(termoAtual);
    setRequisitosDocumentos(requisitosAtualizados);
  }

  async function atualizarDadosProfissionais(
    id: number,
    request: { perfil: Perfil; departamentoId: number | null; cargoId: number | null; gestorId: number | null },
  ) {
    await api.put(`/api/funcionarios/${id}/profissional`, request);
    await carregar();
    await trocarAlvo(id);
    setMensagem('Informações profissionais atualizadas.');
  }

  async function desligarColaborador(id: number, motivo: string) {
    await api.post(`/api/funcionarios/${id}/desligar`, { motivo });
    setFuncionarioSelecionadoId(null);
    await carregar();
    setMensagem('Colaborador desligado.');
  }

  async function redefinirSenha(id: number, novaSenha: string) {
    await api.put(`/api/funcionarios/${id}/senha`, { novaSenha });
    setMensagem('Senha redefinida.');
  }

  async function sair() {
    await logout();
    router.replace('/');
  }

  async function senhaTemporariaAlterada(texto: string) {
    await limparTrocaSenhaObrigatoria();
    setTrocaSenhaObrigatoria(false);
    setMensagem(texto);
  }

  async function abrirNotificacao(notificacao: NotificacaoMural) {
    if (!me) {
      return;
    }

    const lidas = Array.from(new Set([...notificacoesLidas, notificacao.id]));
    setNotificacoesLidas(lidas);
    await salvarNotificacoesLidas(me.id, lidas);

    if (notificacao.funcionarioId) {
      await trocarAlvo(notificacao.funcionarioId);
      setSecaoColaborador(notificacao.secaoColaborador ?? 'dados');
    } else if (alvoId !== me.id) {
      await trocarAlvo(me.id);
    }
    setAba(notificacao.aba);
  }

  async function cadastrarColaborador(dados: NovoColaborador) {
    try {
      const { data } = await api.post<FuncionarioResponse>('/api/funcionarios', dados);
      await carregar();
      await trocarAlvo(data.id);
      setSecaoColaborador('dados');
      setMensagem('Colaborador cadastrado. A pré-admissão já pode ser iniciada.');
    } catch (e) {
      throw new Error(mensagemErro(e, 'Não foi possível cadastrar o colaborador.'));
    }
  }

  async function visualizarAvaliacao(id: number) {
    if (!me || avaliacoesVisualizadas.includes(id)) {
      return;
    }
    const visualizadas = [...avaliacoesVisualizadas, id];
    setAvaliacoesVisualizadas(visualizadas);
    await salvarAvaliacoesVisualizadas(me.id, visualizadas);
  }

  async function atualizarGestaoBeneficios() {
    const atualizados = await buscarLista<BeneficioAdminResponse>('/api/beneficios');
    setBeneficiosAdministrativos(atualizados);
    if (me && alvoId) {
      await carregarDadosAlvo(alvoId, me.id, me.perfil);
    }
  }

  async function cadastrarBeneficioEmLote(request: BeneficioLoteRequest) {
    try {
      await api.post('/api/beneficios/lote', request);
      await atualizarGestaoBeneficios();
      setMensagem(`Benefício adicionado para ${request.funcionarioIds.length} colaborador(es).`);
    } catch (e) {
      throw new Error(mensagemErro(e, 'Não foi possível adicionar o benefício.'));
    }
  }

  async function editarBeneficios(ids: number[], request: BeneficioRequest) {
    try {
      await Promise.all(ids.map((id) => api.put(`/api/beneficios/${id}`, request)));
      await atualizarGestaoBeneficios();
      setMensagem('Benefício atualizado.');
    } catch (e) {
      throw new Error(mensagemErro(e, 'Não foi possível atualizar o benefício.'));
    }
  }

  async function removerBeneficios(ids: number[]) {
    try {
      await Promise.all(ids.map((id) => api.delete(`/api/beneficios/${id}`)));
      await atualizarGestaoBeneficios();
      setMensagem('Benefício removido.');
    } catch (e) {
      setErro(mensagemErro(e, 'Não foi possível remover o benefício.'));
      throw e;
    }
  }

  if (carregando && !me) {
    return (
      <View style={styles.centro}>
        <ActivityIndicator size="large" color="#2563EB" />
        <Text style={styles.centroTexto}>Carregando Conformia</Text>
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView
        contentContainerStyle={[styles.container, desktopWeb && styles.containerWeb]}
        refreshControl={<RefreshControl refreshing={carregando} onRefresh={carregar} />}
      >
        <View style={[styles.topo, desktopWeb && styles.topoWeb]}>
          <View style={styles.identidade}>
            <View style={styles.avatar}>
              <Text style={styles.avatarTexto}>{nomeBoasVindas(me).charAt(0).toUpperCase()}</Text>
            </View>
            <View style={styles.topoTexto}>
              <Text style={styles.marca}>CONFORMIA</Text>
              <Text style={styles.boasVindas}>Olá, {nomeBoasVindas(me)}</Text>
              <Text style={styles.boasVindasSubtitulo}>
                {me ? labelsPerfil[me.perfil] : 'Usuário'} · Seu ambiente de trabalho
              </Text>
            </View>
          </View>
          <View style={styles.topoDireita}>
            <Pressable style={styles.sair} onPress={sair}>
              <Text style={styles.sairTexto}>Sair</Text>
            </Pressable>
          </View>
        </View>

        <View style={styles.statusBar}>
          <Pill label={me ? labelsPerfil[me.perfil] : 'Perfil'} tone="teal" />
          {!isAdmin ? (
            <Pill label={me ? labelsAdmissao[me.statusAdmissao] : 'Status'} tone="amber" />
          ) : null}
        </View>

        {erro ? <Banner tone="erro" texto={erro} onClose={() => setErro(null)} /> : null}
        {mensagem ? <Banner tone="sucesso" texto={mensagem} onClose={() => setMensagem(null)} /> : null}
        {atualizando ? <Text style={styles.atualizando}>Sincronizando...</Text> : null}

        {aba === 'inicio' ? (
          <>
            <View style={styles.navegacaoCabecalho}>
              <Text style={styles.navegacaoKicker}>SEU ESPAÇO</Text>
            </View>

            <Mural
              documentos={muralDocumentos}
              holerites={muralHolerites}
              beneficios={muralBeneficios}
              notificacoesSistema={notificacoesSistema}
              consentimentos={consentimentos}
              termoLgpd={termoLgpd}
              notificacoesLidas={notificacoesLidas}
              solicitacoesRh={solicitacoesRh}
              onAbrirNotificacao={abrirNotificacao}
              isAdmin={isAdmin}
            />

            <View style={styles.navegacaoCabecalho}>
              <Text style={styles.navegacaoTitulo}>O que você precisa hoje?</Text>
            </View>

            <View style={[styles.tabs, desktopWeb && styles.tabsWeb]}>
              {tabs
                .filter((tab) => tab.id !== 'inicio')
                .filter((tab) => tab.id !== 'colaboradores' || isAdmin || isGestor)
                .filter((tab) => tab.id !== 'administracao' || isAdmin)
                .filter((tab) => tab.id !== 'pessoal' || !isAdmin)
                .map((tab) => (
                <Pressable
                  key={tab.id}
                  accessibilityLabel={tab.label}
                  style={[
                    styles.tab,
                    desktopWeb && styles.tabWeb,
                    webModuleWidth ? { width: webModuleWidth } : null,
                  ]}
                  onPress={() => abrirAba(tab.id)}
                >
                  <MenuIcon tipo={tab.icon} ativo={false} desktop={desktopWeb} />
                  <Text style={[styles.tabTexto, desktopWeb && styles.tabTextoWeb]} numberOfLines={2}>
                    {tab.label}
                  </Text>
                </Pressable>
              ))}
            </View>

            {me?.statusAdmissao === 'PRE_ADMISSAO' ? (
              <View style={styles.preAdmissaoCard}>
                <Text style={styles.preAdmissaoTexto}>
                  Para submeter a pré-admissão, os dados bancários e todos os documentos obrigatórios
                  também precisam estar preenchidos e enviados. A aprovação dos documentos será feita pelo RH.
                </Text>
                <Pressable
                  style={({ pressed }) => [styles.preAdmissaoBotao, pressed && styles.pressed]}
                  onPress={submeterAdmissao}
                  disabled={atualizando}
                  accessibilityRole="button"
                  accessibilityLabel="Submeter pré-admissão"
                >
                  <Text style={styles.preAdmissaoBotaoTexto}>
                    {atualizando ? 'Enviando...' : 'Submeter pré-admissão'}
                  </Text>
                </Pressable>
              </View>
            ) : null}

            <Inicio
              me={me}
              consentimentos={consentimentos}
              termoLgpd={termoLgpd}
              avaliacoes={avaliacoesInicio}
              avaliacoesVisualizadas={avaliacoesVisualizadas}
              diretorioFeedback={diretorioFeedback}
              onVisualizarAvaliacao={visualizarAvaliacao}
              onAbrirTermos={abrirTermosLgpd}
              onAssinarTermo={registrarConsentimento}
              isAdmin={isAdmin}
              onSenhaAlterada={setMensagem}
            />
          </>
        ) : null}

        {aba !== 'inicio' ? (
          <View style={[styles.moduloCabecalho, desktopWeb && styles.moduloCabecalhoWeb]}>
            <Pressable
              style={({ pressed }) => [styles.voltar, pressed && styles.pressed]}
              onPress={() => abrirAba('inicio')}
              accessibilityRole="button"
              accessibilityLabel="Voltar ao painel inicial"
            >
              <ArrowLeft color="#1D4ED8" size={22} strokeWidth={2.4} />
            </Pressable>
            <View style={styles.moduloTituloBloco}>
              <Text style={styles.moduloKicker}>MÓDULO</Text>
              <Text style={styles.moduloTitulo}>
                {tabs.find((tab) => tab.id === aba)?.label ?? 'Painel'}
              </Text>
            </View>
          </View>
        ) : null}

        {aba === 'pessoal' ? (
          <View style={styles.stack}>
            {me ? (
              <PessoalSection
                me={me}
                onAtualizado={dadosPessoaisAtualizados}
              />
            ) : null}
            <DadosBancariosSection />
            <FormacaoAcademicaSection />
          </View>
        ) : null}

        {aba === 'arquivos' ? (
          <View style={styles.stack}>
            {isAdmin ? (
              <AdminDocumentosSection
                requisitos={requisitosDocumentos}
                onAtualizar={atualizarCadastrosAdministrativos}
              />
            ) : (
            <DocumentosSection
              funcionarioId={alvoId}
              meuId={me?.id ?? null}
              documentos={documentos}
              requisitos={requisitosDocumentos}
              podeEditar={Boolean(me && alvoId && (alvoId === me.id || isAdmin))}
              isAdmin={isAdmin}
              onAtualizar={async () => {
                if (me && alvoId) {
                  await carregarDadosAlvo(alvoId, me.id, me.perfil);
                }
              }}
              onAprovar={aprovarDocumento}
              onReprovar={reprovarDocumento}
              onRemover={removerDocumento}
            />
            )}
          </View>
        ) : null}

        {aba === 'rh' ? (
          <View style={styles.stack}>
            {isAdmin ? (
              <AdminBeneficiosSection
                funcionarios={funcionarios}
                beneficios={beneficiosAdministrativos}
                onCadastrar={cadastrarBeneficioEmLote}
                onEditar={editarBeneficios}
                onRemover={removerBeneficios}
              />
            ) : null}
            {!isAdmin ? <Section title="Benefícios" subtitle={alvo?.nome ?? 'Funcionário'}>
              <ListaBeneficios beneficios={beneficios} />
            </Section> : null}
            <HoleritesSection
              demonstrativos={isAdmin || isGestor ? demonstrativosGerais : demonstrativosHolerite}
              funcionarios={funcionarios}
              funcionarioId={alvoId}
              isAdmin={isAdmin}
              modoGeral={isAdmin || isGestor}
              onAtualizar={isAdmin ? carregar : async () => {
                if (me && alvoId) await carregarDadosAlvo(alvoId, me.id, me.perfil);
              }}
            />
          </View>
        ) : null}

        {aba === 'jornada' ? (
          <View style={styles.stack}>
            {isAdmin ? (
              <AdminJornadaSection
                atestados={atestadosAdministrativos}
                pontos={pontoAdministrativo}
                onAtualizar={carregar}
                onAprovar={aprovarAtestado}
                onReprovar={reprovarAtestado}
                onRemover={removerAtestado}
                onAbrirPonto={abrirSistemaPonto}
              />
            ) : (
            <AtestadosSection
              atestados={atestados}
              podeEnviar={alvoId === me?.id}
              isAdmin={isAdmin}
              onAtualizar={async () => {
                if (me && alvoId) {
                  await carregarDadosAlvo(alvoId, me.id, me.perfil);
                }
              }}
              onAprovar={aprovarAtestado}
              onReprovar={reprovarAtestado}
              onRemover={removerAtestado}
            />
            )}
            {!isAdmin ? <Section title="Ponto" subtitle="Saldo mensal consolidado">
              <ListaPonto ponto={ponto} />
              <Pressable
                style={({ pressed }) => [styles.termoLink, pressed && styles.pressed]}
                onPress={abrirSistemaPonto}
              >
                <Text style={styles.termoLinkTexto}>Ver mais informações</Text>
              </Pressable>
            </Section> : null}
          </View>
        ) : null}

        {aba === 'colaboradores' && (isAdmin || isGestor) ? (
          <ColaboradoresSection
            funcionarios={funcionarios}
            funcionariosDesligados={funcionariosDesligados}
            departamentos={departamentos}
            cargos={cargos}
            selecionadoId={colaboradorAlvo?.id ?? null}
            secao={secaoColaborador}
            onSelecionar={trocarAlvo}
            onSecaoChange={setSecaoColaborador}
            onCadastrar={cadastrarColaborador}
            podeCadastrar={isAdmin}
            secoesDisponiveis={isAdmin
              ? ['dados', 'documentos', 'beneficios', 'jornada']
              : ['dados', 'avaliacoes', 'jornada']}
            conteudo={{
              dados: (
                <View style={styles.stack}>
                  {isAdmin && colaboradorAlvo && !colaboradorAlvoDesligado ? (
                    <GestaoColaboradorActions
                      funcionario={colaboradorAlvo}
                      funcionarios={funcionarios}
                      departamentos={departamentos}
                      cargos={cargos}
                      consentimentos={consentimentosAlvo}
                      onAprovar={aprovarAdmissao}
                      onReprovar={reprovarAdmissao}
                      onAtualizarProfissional={atualizarDadosProfissionais}
                      onDesligar={desligarColaborador}
                      onRedefinirSenha={redefinirSenha}
                    />
                  ) : null}
                  <DadosColaborador
                    funcionario={colaboradorAlvo}
                    dadosBancarios={dadosBancariosAlvo}
                    formacoes={formacoesAlvo}
                    historico={historicoAlteracoes}
                    mostrarDadosBancarios={isAdmin}
                    mostrarHistorico={isAdmin}
                    podeGerenciarAdmissao={false}
                    onAprovar={aprovarAdmissao}
                    onReprovar={(id) => reprovarAdmissao(id, 'Revisar cadastro.')}
                  />
                </View>
              ),
              documentos: (
                <DocumentosSection
                  funcionarioId={alvoId}
                  meuId={me?.id ?? null}
                  documentos={documentos}
                  requisitos={requisitosDocumentos}
                  podeEditar={isAdmin && !colaboradorAlvoDesligado}
                  isAdmin
                  onAtualizar={async () => {
                    if (me && alvoId) {
                      await carregarDadosAlvo(alvoId, me.id, me.perfil);
                    }
                  }}
                  onAprovar={aprovarDocumento}
                  onReprovar={reprovarDocumento}
                  onRemover={removerDocumento}
                />
              ),
              beneficios: (
                <View style={styles.stack}>
                  <Section title="Benefícios" subtitle={alvo?.nome ?? 'Funcionário'}>
                    <ListaBeneficios beneficios={beneficios} />
                  </Section>
                  <HoleritesSection
                    demonstrativos={demonstrativosHolerite}
                    funcionarios={funcionariosConsulta}
                    funcionarioId={alvoId}
                    isAdmin={isAdmin}
                    modoGeral={false}
                    onAtualizar={async () => {
                      if (me && alvoId) {
                        await carregarDadosAlvo(alvoId, me.id, me.perfil);
                      }
                    }}
                  />
                </View>
              ),
              avaliacoes: (
                <HistoricoGestorSection
                  avaliacoes={avaliacoesAlvo}
                  consentimentos={consentimentosAlvo}
                />
              ),
              jornada: (
                <View style={styles.stack}>
                  <AtestadosSection
                    atestados={atestados}
                    podeEnviar={false}
                    isAdmin={isAdmin}
                    onAtualizar={async () => {
                      if (me && alvoId) {
                        await carregarDadosAlvo(alvoId, me.id, me.perfil);
                      }
                    }}
                    onAprovar={aprovarAtestado}
                    onReprovar={reprovarAtestado}
                    onRemover={removerAtestado}
                  />
                  <Section title="Ponto" subtitle="Saldo mensal consolidado">
                    <ListaPonto ponto={ponto} />
                    <Pressable
                      style={({ pressed }) => [styles.termoLink, pressed && styles.pressed]}
                      onPress={abrirSistemaPonto}
                    >
                      <Text style={styles.termoLinkTexto}>Ver mais informações</Text>
                    </Pressable>
                  </Section>
                </View>
              ),
            }}
          />
        ) : null}

        {aba === 'administracao' && isAdmin ? (
          <AdministracaoSection
            cargos={cargos}
            departamentos={departamentos}
            funcionarios={funcionarios}
            termo={termoLgpd}
            onAtualizar={atualizarCadastrosAdministrativos}
          />
        ) : null}

        {aba === 'org' ? (
          <View style={styles.stack}>
            <OrganogramaSection organograma={organograma} />
          </View>
        ) : null}
      </ScrollView>

      <TrocaSenhaObrigatoriaModal
        visible={trocaSenhaObrigatoria}
        onConcluida={senhaTemporariaAlterada}
        onSair={sair}
      />
    </SafeAreaView>
  );
}

async function buscarLista<T>(url: string): Promise<T[]> {
  const { data } = await api.get<T[]>(url);
  if (!Array.isArray(data)) {
    throw new Error(`A API retornou um formato inválido para ${url}.`);
  }
  return data;
}

async function buscarObjeto<T>(url: string): Promise<T> {
  const { data } = await api.get<T>(url);
  return data;
}

async function buscarObjetoOpcional<T>(url: string): Promise<T | null> {
  try {
    return await buscarObjeto<T>(url);
  } catch (e) {
    if (isAxiosError(e) && e.response?.status === 404) {
      return null;
    }
    throw e;
  }
}

function mensagemErro(e: unknown, fallback: string): string {
  if (isAxiosError(e)) {
    const data = e.response?.data as ApiError | undefined;
    const campos = data?.fields?.map((item) => item.message).filter(Boolean).join(' ');
    if (campos) return campos;
    if (data?.message && data.message !== 'Bad Request') return data.message;
    if (!e.response) {
      return 'Não foi possível conectar à API. Verifique se o backend está em execução.';
    }
    if (e.response.status === 401) {
      return 'Sua sessão expirou. Entre novamente para continuar.';
    }
    if (e.response.status === 403) {
      return 'Seu perfil não possui permissão para acessar estes dados.';
    }
    if (e.response.status >= 500) {
      return `A API apresentou uma falha interna (${e.response.status}). Tente novamente.`;
    }
    return `${fallback} Código HTTP ${e.response.status}.`;
  }
  return e instanceof Error ? e.message : fallback;
}

function primeiroNome(nome?: string | null): string {
  return nome?.trim().split(' ')[0] || 'bem-vindo';
}

function nomeBoasVindas(funcionario?: FuncionarioResponse | null): string {
  if (!funcionario) return 'Usuário';
  const nome = primeiroNome(funcionario.nome);
  if (nome !== 'bem-vindo') return nome;
  if (funcionario.perfil === 'ADMIN') return 'Admin';
  if (funcionario.perfil === 'GESTOR') return 'Gestor';
  return 'Colaborador';
}

function formatarData(valor?: string | null): string {
  if (!valor) {
    return '-';
  }
  if (/^\d{4}-\d{2}-\d{2}$/.test(valor)) {
    const [ano, mes, dia] = valor.split('-');
    return `${dia}/${mes}/${ano}`;
  }
  const data = new Date(valor);
  if (Number.isNaN(data.getTime())) {
    return valor;
  }
  return data.toLocaleDateString('pt-BR');
}

function formatarDinheiro(valor: number): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(Number(valor || 0));
}

function montarNotificacoes(
  documentos: DocumentoResponse[],
  holerites: HoleriteResponse[],
  beneficios: BeneficioResponse[],
  notificacoesSistema: NotificacaoFuncionarioResponse[],
  consentimentos: ConsentimentoResponse[],
  termoLgpd: TermoLgpdResponse | null,
  solicitacoesRh: SolicitacaoRh[],
): NotificacaoMural[] {
  const assinaturaAtual = obterAssinaturaAtual(consentimentos, termoLgpd);
  const notificacoes: NotificacaoMural[] = [
    ...(termoLgpd && !assinaturaAtual
      ? [{
          id: `lgpd-${termoLgpd.versao}-${termoLgpd.url}`,
          titulo: 'Termo LGPD atualizado',
          descricao: 'Leia e assine a nova versão dos termos.',
          criadoEm: termoLgpd.atualizadoEm,
          aba: 'inicio' as const,
        }]
      : []),
    ...documentos
      .filter((documento) => documento.status === 'PENDENTE')
      .map((documento) => ({
        id: `documento-${documento.id}`,
        titulo: 'Documento pendente',
        descricao: `${documento.tipo.replace(/_/g, ' ')} aguarda análise.`,
        criadoEm: documento.criadoEm,
        aba: 'arquivos' as const,
      })),
    ...holerites.map((holerite) => ({
      id: `holerite-${holerite.id}`,
      titulo: 'Novo holerite disponível',
      descricao: `Competência ${String(holerite.mes).padStart(2, '0')}/${holerite.ano}.`,
      criadoEm: holerite.criadoEm,
      aba: 'rh' as const,
    })),
    ...beneficios.map((beneficio) => ({
      id: `beneficio-${beneficio.id}`,
      titulo: 'Novo benefício',
      descricao: beneficio.tipo.replace(/_/g, ' '),
      criadoEm: beneficio.criadoEm,
      aba: 'rh' as const,
    })),
    ...notificacoesSistema.map((notificacao) => ({
      id: `sistema-${notificacao.id}`,
      titulo: notificacao.titulo,
      descricao: notificacao.descricao,
      criadoEm: notificacao.criadoEm,
      aba: normalizarAbaNotificacao(notificacao.aba),
    })),
    ...solicitacoesRh.map((solicitacao) => ({
      id: solicitacao.id,
      titulo: solicitacao.titulo,
      descricao: `${solicitacao.funcionarioNome}: ${solicitacao.descricao}`,
      criadoEm: solicitacao.criadoEm,
      aba: 'colaboradores' as const,
      funcionarioId: solicitacao.funcionarioId,
      secaoColaborador: solicitacao.secao,
    })),
  ];

  return notificacoes.sort(
    (a, b) => new Date(b.criadoEm).getTime() - new Date(a.criadoEm).getTime(),
  );
}

function normalizarAbaNotificacao(aba: string): Aba {
  return tabs.some((tab) => tab.id === aba) ? (aba as Aba) : 'inicio';
}

async function carregarSolicitacoesRh(
  funcionarios: FuncionarioResponse[],
  pendentes: FuncionarioResponse[],
  meuId: number,
): Promise<SolicitacaoRh[]> {
  const colaboradores = funcionarios.filter((funcionario) => funcionario.id !== meuId);
  const resultados = await Promise.all(
    colaboradores.map(async (funcionario) => {
      const [documentos, atestados] = await Promise.all([
        buscarLista<DocumentoResponse>(`/api/funcionarios/${funcionario.id}/documentos`),
        buscarLista<AtestadoResponse>(`/api/funcionarios/${funcionario.id}/atestados`),
      ]);
      return [
        ...documentos
          .filter((documento) => documento.status === 'PENDENTE')
          .map((documento): SolicitacaoRh => ({
            id: `rh-documento-${documento.id}`,
            funcionarioId: funcionario.id,
            funcionarioNome: funcionario.nome,
            titulo: 'Novo documento para análise',
            descricao: documento.tipo.replace(/_/g, ' '),
            criadoEm: documento.criadoEm,
            secao: 'documentos',
          })),
        ...atestados
          .filter((atestado) => atestado.status === 'PENDENTE')
          .map((atestado): SolicitacaoRh => ({
            id: `rh-atestado-${atestado.id}`,
            funcionarioId: funcionario.id,
            funcionarioNome: funcionario.nome,
            titulo: 'Novo atestado para análise',
            descricao: `${formatarData(atestado.dataInicio)} até ${formatarData(atestado.dataFim)}`,
            criadoEm: atestado.criadoEm,
            secao: 'jornada',
          })),
      ];
    }),
  );

  const admissoes = pendentes.map((funcionario): SolicitacaoRh => ({
    id: `rh-admissao-${funcionario.id}-${funcionario.atualizadoEm}`,
    funcionarioId: funcionario.id,
    funcionarioNome: funcionario.nome,
    titulo: 'Pré-admissão aguardando análise',
    descricao: 'Cadastro finalizado pelo colaborador.',
    criadoEm: funcionario.atualizadoEm,
    secao: 'dados',
  }));

  return [...resultados.flat(), ...admissoes].sort(
    (a, b) => new Date(b.criadoEm).getTime() - new Date(a.criadoEm).getTime(),
  );
}

async function carregarNotificacoesLidas(funcionarioId: number): Promise<string[]> {
  const chave = `${NOTIFICACOES_LIDAS_KEY}_${funcionarioId}`;
  const valor =
    Platform.OS === 'web'
      ? window.localStorage.getItem(chave)
      : await SecureStore.getItemAsync(chave);

  if (!valor) {
    return [];
  }

  try {
    const itens = JSON.parse(valor);
    return Array.isArray(itens) ? itens.filter((item) => typeof item === 'string') : [];
  } catch {
    return [];
  }
}

async function salvarNotificacoesLidas(funcionarioId: number, ids: string[]): Promise<void> {
  const chave = `${NOTIFICACOES_LIDAS_KEY}_${funcionarioId}`;
  const valor = JSON.stringify(ids);

  if (Platform.OS === 'web') {
    window.localStorage.setItem(chave, valor);
    return;
  }

  await SecureStore.setItemAsync(chave, valor);
}

async function carregarAvaliacoesVisualizadas(funcionarioId: number): Promise<number[]> {
  const chave = `${AVALIACOES_VISUALIZADAS_KEY}_${funcionarioId}`;
  const valor =
    Platform.OS === 'web'
      ? window.localStorage.getItem(chave)
      : await SecureStore.getItemAsync(chave);

  if (!valor) {
    return [];
  }

  try {
    const itens = JSON.parse(valor);
    return Array.isArray(itens)
      ? itens.filter((item) => typeof item === 'number')
      : [];
  } catch {
    return [];
  }
}

async function salvarAvaliacoesVisualizadas(
  funcionarioId: number,
  ids: number[],
): Promise<void> {
  const chave = `${AVALIACOES_VISUALIZADAS_KEY}_${funcionarioId}`;
  const valor = JSON.stringify(ids);

  if (Platform.OS === 'web') {
    window.localStorage.setItem(chave, valor);
    return;
  }

  await SecureStore.setItemAsync(chave, valor);
}

function Mural({
  documentos,
  holerites,
  beneficios,
  notificacoesSistema,
  consentimentos,
  termoLgpd,
  notificacoesLidas,
  solicitacoesRh,
  onAbrirNotificacao,
  isAdmin,
}: {
  documentos: DocumentoResponse[];
  holerites: HoleriteResponse[];
  beneficios: BeneficioResponse[];
  notificacoesSistema: NotificacaoFuncionarioResponse[];
  consentimentos: ConsentimentoResponse[];
  termoLgpd: TermoLgpdResponse | null;
  notificacoesLidas: string[];
  solicitacoesRh: SolicitacaoRh[];
  onAbrirNotificacao: (notificacao: NotificacaoMural) => void;
  isAdmin: boolean;
}) {
  const notificacoes = (isAdmin
    ? montarNotificacoes([], [], [], [], [], null, solicitacoesRh)
    : montarNotificacoes(
    documentos,
    holerites,
    beneficios,
    notificacoesSistema,
    consentimentos,
    termoLgpd,
    solicitacoesRh,
  )).filter((notificacao) => !notificacoesLidas.includes(notificacao.id));

  return (
    <Section title="Mural" subtitle="Notificações e novidades">
      {notificacoes.length ? (
        <View style={styles.stackInterno}>
          {notificacoes.map((notificacao) => (
            <Pressable
              key={notificacao.id}
              style={({ pressed }) => [
                styles.notificacao,
                pressed && styles.pressed,
              ]}
              onPress={() => onAbrirNotificacao(notificacao)}
            >
              <View style={styles.notificacaoConteudo}>
                <Text style={styles.notificacaoTitulo}>{notificacao.titulo}</Text>
                <Text style={styles.notificacaoDescricao}>{notificacao.descricao}</Text>
                <Text style={styles.notificacaoData}>{formatarData(notificacao.criadoEm)}</Text>
              </View>
              <Text style={styles.notificacaoAcao}>Ver</Text>
            </Pressable>
          ))}
        </View>
      ) : (
        <Empty text="Você não possui novas notificações." />
      )}
    </Section>
  );
}

function Inicio({
  me,
  consentimentos,
  termoLgpd,
  avaliacoes,
  avaliacoesVisualizadas,
  diretorioFeedback,
  onVisualizarAvaliacao,
  onAbrirTermos,
  onAssinarTermo,
  isAdmin,
  onSenhaAlterada,
}: {
  me: FuncionarioResponse | null;
  consentimentos: ConsentimentoResponse[];
  termoLgpd: TermoLgpdResponse | null;
  avaliacoes: AvaliacaoResponse[];
  avaliacoesVisualizadas: number[];
  diretorioFeedback: FuncionarioFeedbackResumo[];
  onVisualizarAvaliacao: (id: number) => void;
  onAbrirTermos: () => void;
  onAssinarTermo: () => void;
  isAdmin: boolean;
  onSenhaAlterada: (texto: string) => void;
}) {
  return (
    <View style={styles.stack}>
      {!isAdmin ? <AvaliacoesInicioSection
        avaliacoes={avaliacoes}
        visualizadas={avaliacoesVisualizadas}
        onVisualizar={onVisualizarAvaliacao}
        funcionarios={diretorioFeedback}
        meuId={me?.id ?? null}
      /> : null}

      {!isAdmin ? <Section title="Informações profissionais" subtitle="Seus dados essenciais">
        <InfoLine label="Cargo" value={me?.cargoNome ?? 'Não informado'} />
        <InfoLine label="Departamento" value={me?.departamentoNome ?? 'Não informado'} />
        <InfoLine
          label="Admissão"
          value={me?.dataAdmissao ? formatarData(me.dataAdmissao) : 'Não informado'}
        />
        <InfoLine label="Líder direto" value={me?.gestorNome ?? 'Não informado'} />
        <InfoLine label="E-mail profissional" value={me?.email ?? '-'} />
        <InfoLine
          label="Data de nascimento"
          value={me?.dataNascimento ? formatarData(me.dataNascimento) : 'Não informado'}
        />
      </Section> : null}
      {!isAdmin ? <LgpdSection
        consentimentos={consentimentos}
        termo={termoLgpd}
        onAbrirTermos={onAbrirTermos}
        onAssinar={onAssinarTermo}
      /> : null}
      <SenhaSection onSucesso={onSenhaAlterada} />
    </View>
  );
}

function Section({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children: ReactNode;
}) {
  return (
    <View style={styles.section}>
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>{title}</Text>
        {subtitle ? <Text style={styles.sectionSubtitle}>{subtitle}</Text> : null}
      </View>
      {children}
    </View>
  );
}

function InfoLine({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.infoLine}>
      <Text style={styles.infoLabel}>{label}</Text>
      <Text style={styles.infoValue}>{value}</Text>
    </View>
  );
}

function DadosColaborador({
  funcionario,
  dadosBancarios,
  formacoes,
  historico,
  mostrarDadosBancarios,
  mostrarHistorico,
  podeGerenciarAdmissao,
  onAprovar,
  onReprovar,
}: {
  funcionario: FuncionarioResponse | null;
  dadosBancarios: DadosBancariosResponse | null;
  formacoes: FormacaoAcademicaResponse[];
  historico: HistoricoAlteracaoFuncionarioResponse[];
  mostrarDadosBancarios: boolean;
  mostrarHistorico: boolean;
  podeGerenciarAdmissao: boolean;
  onAprovar: (id: number) => void;
  onReprovar: (id: number) => void;
}) {
  if (!funcionario) {
    return <Section title="Dados" subtitle="Colaborador selecionado"><Empty text="Selecione um colaborador." /></Section>;
  }

  return (
    <View style={styles.stack}>
      <Section title="Informações profissionais" subtitle="Vínculo e estrutura organizacional">
        <InfoLine label="E-mail profissional" value={funcionario.email} />
        <InfoLine label="Perfil" value={labelsPerfil[funcionario.perfil]} />
        <InfoLine label="Situação" value={labelsAdmissao[funcionario.statusAdmissao]} />
        <InfoLine label="Cargo" value={funcionario.cargoNome ?? 'Não informado'} />
        <InfoLine label="Departamento" value={funcionario.departamentoNome ?? 'Não informado'} />
        <InfoLine label="Líder direto" value={funcionario.gestorNome ?? 'Não informado'} />
        <InfoLine
          label="Admissão"
          value={funcionario.dataAdmissao ? formatarData(funcionario.dataAdmissao) : 'Não informado'}
        />
        {podeGerenciarAdmissao && funcionario.statusAdmissao === 'AGUARDANDO_APROVACAO' ? (
          <View style={styles.botoesLinha}>
            <ActionButton label="Aprovar admissão" onPress={() => onAprovar(funcionario.id)} tone="primary" />
            <ActionButton label="Solicitar revisão" onPress={() => onReprovar(funcionario.id)} tone="danger" />
          </View>
        ) : null}
      </Section>

      <Section title="Dados pessoais" subtitle="Cadastro pessoal completo">
        <InfoLine label="Nome completo" value={funcionario.nome} />
        <InfoLine label="CPF" value={formatarCpf(funcionario.cpf)} />
        <InfoLine label="Telefone" value={funcionario.telefone ?? 'Não informado'} />
        <InfoLine
          label="Nacionalidade(s)"
          value={funcionario.nacionalidades.length
            ? funcionario.nacionalidades.join(', ')
            : 'Não informado'}
        />
        <InfoLine label="UF natal" value={funcionario.ufNatal ?? 'Não informado'} />
        <InfoLine label="Cidade natal" value={funcionario.cidadeNatal ?? 'Não informado'} />
        <InfoLine label="Gênero" value={rotuloGenero(funcionario.genero)} />
        <InfoLine label="Nome social" value={funcionario.nomeSocial ?? 'Não informado'} />
        <InfoLine label="Estado civil" value={rotuloEstadoCivil(funcionario.estadoCivil)} />
        <InfoLine
          label="Data de nascimento"
          value={funcionario.dataNascimento ? formatarData(funcionario.dataNascimento) : 'Não informado'}
        />
      </Section>

      {mostrarDadosBancarios ? (
        <Section title="Dados bancários" subtitle="Conta cadastrada para recebimentos">
          <InfoLine label="Banco" value={dadosBancarios?.banco ?? 'Não informado'} />
          <InfoLine
            label="Tipo de conta"
            value={rotuloTipoConta(dadosBancarios?.tipoConta ?? null)}
          />
          <InfoLine label="Agência" value={dadosBancarios?.agencia ?? 'Não informado'} />
          <InfoLine label="Conta" value={dadosBancarios?.conta ?? 'Não informado'} />
          <InfoLine label="Chave Pix" value={dadosBancarios?.chavePix ?? 'Não informado'} />
        </Section>
      ) : null}

      <Section title="Formação acadêmica" subtitle="Escolaridade e cursos informados">
        {formacoes.length ? (
          <View style={styles.stackInterno}>
            {formacoes.map((formacao) => (
              <ListItem
                key={formacao.id}
                title={formacao.curso}
                subtitle={`${formacao.instituicaoEnsino} · ${formacao.anoConclusao}`}
                right={<Text style={styles.formacaoNivel}>
                  {rotuloEscolaridade(formacao.escolaridade)}
                </Text>}
              />
            ))}
          </View>
        ) : (
          <Empty text="Nenhuma formação acadêmica cadastrada." />
        )}
      </Section>
      {mostrarHistorico ? (
        <Section title="Histórico de modificações" subtitle="Alterações registradas pelo RH">
          <ListaHistoricoAlteracoes historico={historico} />
        </Section>
      ) : null}
    </View>
  );
}

function formatarCpf(valor: string): string {
  return valor.replace(
    /^(\d{3})(\d{3})(\d{3})(\d{2})$/,
    '$1.$2.$3-$4',
  );
}

function SenhaSection({ onSucesso }: { onSucesso: (texto: string) => void }) {
  const [aberto, setAberto] = useState(false);
  const [atual, setAtual] = useState('');
  const [nova, setNova] = useState('');
  const [erroSenha, setErroSenha] = useState<string | null>(null);

  async function alterar() {
    if (!atual || nova.length < 6) {
      setErroSenha('Informe a senha atual e uma nova senha de pelo menos 6 caracteres.');
      return;
    }
    try {
      await api.put('/api/funcionarios/me/senha', { senhaAtual: atual, novaSenha: nova });
      setAberto(false);
      setAtual('');
      setNova('');
      setErroSenha(null);
      onSucesso('Senha alterada.');
    } catch (e) {
      setErroSenha(mensagemErro(e, 'Não foi possível alterar a senha.'));
    }
  }

  return (
      <Section title="Segurança" subtitle="Senha de acesso ao portal">
      <ActionButton label="Alterar minha senha" onPress={() => setAberto(true)} tone="primary" />
      <Modal visible={aberto} transparent animationType="fade" onRequestClose={() => setAberto(false)}>
        <View style={senhaStyles.overlay}>
          <View style={senhaStyles.modal}>
            <Text style={senhaStyles.title}>Alterar senha</Text>
            {erroSenha ? <Text style={senhaStyles.error}>{erroSenha}</Text> : null}
            <TextInput style={senhaStyles.input} value={atual} onChangeText={setAtual}
              secureTextEntry placeholder="Senha atual" />
            <TextInput style={senhaStyles.input} value={nova} onChangeText={setNova}
              secureTextEntry placeholder="Nova senha" />
            <View style={senhaStyles.actions}>
              <ActionButton label="Cancelar" onPress={() => setAberto(false)} tone="ghost" />
              <ActionButton label="Alterar" onPress={alterar} tone="primary" />
            </View>
          </View>
        </View>
      </Modal>
    </Section>
  );
}

function TrocaSenhaObrigatoriaModal({
  visible,
  onConcluida,
  onSair,
}: {
  visible: boolean;
  onConcluida: (texto: string) => void;
  onSair: () => void;
}) {
  const [nova, setNova] = useState('');
  const [confirmacao, setConfirmacao] = useState('');
  const [salvando, setSalvando] = useState(false);
  const [erroSenha, setErroSenha] = useState<string | null>(null);

  async function salvar() {
    if (nova.length < 6) {
      setErroSenha('A nova senha deve ter pelo menos 6 caracteres.');
      return;
    }
    if (nova !== confirmacao) {
      setErroSenha('As senhas informadas não conferem.');
      return;
    }

    setSalvando(true);
    setErroSenha(null);
    try {
      await api.put('/api/funcionarios/me/senha-temporaria', { novaSenha: nova });
      setNova('');
      setConfirmacao('');
      onConcluida('Senha atualizada. Use sua nova senha nos próximos acessos.');
    } catch (e) {
      setErroSenha(mensagemErro(e, 'Não foi possível atualizar a senha.'));
    } finally {
      setSalvando(false);
    }
  }

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={() => null}>
      <View style={senhaStyles.overlay}>
        <View style={senhaStyles.modal}>
          <Text style={senhaStyles.kicker}>PRIMEIRO ACESSO</Text>
          <Text style={senhaStyles.title}>Crie uma nova senha</Text>
          <Text style={senhaStyles.description}>
            Sua conta foi criada com uma senha temporária. Para continuar usando a plataforma,
            defina uma senha própria e segura.
          </Text>
          {erroSenha ? <Text style={senhaStyles.error}>{erroSenha}</Text> : null}
          <TextInput
            style={senhaStyles.input}
            value={nova}
            onChangeText={setNova}
            secureTextEntry
            placeholder="Nova senha"
            placeholderTextColor="#94A3B8"
          />
          <TextInput
            style={senhaStyles.input}
            value={confirmacao}
            onChangeText={setConfirmacao}
            secureTextEntry
            placeholder="Confirmar nova senha"
            placeholderTextColor="#94A3B8"
            onSubmitEditing={salvar}
          />
          <View style={senhaStyles.actions}>
            <ActionButton label="Sair" onPress={onSair} tone="ghost" />
            <ActionButton
              label={salvando ? 'Salvando...' : 'Salvar senha'}
              onPress={salvar}
              tone="primary"
            />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const senhaStyles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(15,23,42,0.58)', alignItems: 'center', justifyContent: 'center', padding: 20 },
  modal: { width: '100%', maxWidth: 480, backgroundColor: '#FFF', borderRadius: 24, padding: 20, gap: 12 },
  kicker: { color: '#2563EB', fontSize: responsiveFontSize(11), fontWeight: '900', letterSpacing: 1.2 },
  title: { color: '#0F172A', fontSize: responsiveFontSize(18), fontWeight: '900' },
  description: { color: '#64748B', fontSize: responsiveFontSize(13), lineHeight: responsiveLineHeight(19) },
  input: { borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 16, padding: 11, color: '#0F172A', fontSize: responsiveFontSize(14) },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8 },
  error: { color: '#BE123C', backgroundColor: '#FFF1F2', borderRadius: 16, padding: 10, fontSize: responsiveFontSize(12) },
});

function rotuloGenero(valor: FuncionarioResponse['genero']): string {
  if (valor === 'HOMEM') return 'Homem';
  if (valor === 'MULHER') return 'Mulher';
  if (valor === 'OUTRO') return 'Outro';
  return 'Não informado';
}

function rotuloEstadoCivil(valor: FuncionarioResponse['estadoCivil']): string {
  const rotulos = {
    SOLTEIRO: 'Solteiro(a)',
    CASADO: 'Casado(a)',
    UNIAO_ESTAVEL: 'União estável',
    SEPARADO: 'Separado(a)',
    DIVORCIADO: 'Divorciado(a)',
    VIUVO: 'Viúvo(a)',
  };
  return valor ? rotulos[valor] : 'Não informado';
}

function rotuloTipoConta(valor: DadosBancariosResponse['tipoConta']): string {
  const rotulos = {
    CORRENTE: 'Conta corrente',
    POUPANCA: 'Conta poupança',
    SALARIO: 'Conta salário',
    PAGAMENTO: 'Conta de pagamento',
  };
  return valor ? rotulos[valor] : 'Não informado';
}

function rotuloEscolaridade(valor: FormacaoAcademicaResponse['escolaridade']): string {
  const rotulos = {
    ENSINO_FUNDAMENTAL: 'Ensino fundamental',
    ENSINO_MEDIO: 'Ensino médio',
    TECNICO: 'Técnico',
    TECNOLOGO: 'Tecnólogo',
    GRADUACAO: 'Graduação',
    POS_GRADUACAO: 'Pós-graduação',
    MBA: 'MBA',
    MESTRADO: 'Mestrado',
    DOUTORADO: 'Doutorado',
    POS_DOUTORADO: 'Pós-doutorado',
  };
  return rotulos[valor];
}

function Pill({ label, tone }: { label: string; tone: 'teal' | 'amber' | 'green' | 'red' }) {
  const toneStyle =
    tone === 'teal'
      ? styles.pill_teal
      : tone === 'amber'
        ? styles.pill_amber
        : tone === 'green'
          ? styles.pill_green
          : styles.pill_red;

  return (
    <View style={[styles.pill, toneStyle]}>
      <Text style={styles.pillText}>{label}</Text>
    </View>
  );
}

function MenuIcon({
  tipo,
  ativo,
  desktop = false,
}: {
  tipo: IconeMenu;
  ativo: boolean;
  desktop?: boolean;
}) {
  const paleta: Record<IconeMenu, { cor: string; fundo: string; borda: string }> = {
    inicio: { cor: '#2563EB', fundo: '#EFF6FF', borda: '#DBEAFE' },
    pessoal: { cor: '#2563EB', fundo: '#EFF6FF', borda: '#DBEAFE' },
    arquivos: { cor: '#7C3AED', fundo: '#F5F3FF', borda: '#DDD6FE' },
    rh: { cor: '#DB2777', fundo: '#FDF2F8', borda: '#FBCFE8' },
    jornada: { cor: '#0D9488', fundo: '#F0FDFA', borda: '#CCFBF1' },
    colaboradores: { cor: '#D97706', fundo: '#FFFBEB', borda: '#FDE68A' },
    administracao: { cor: '#475569', fundo: '#F1F5F9', borda: '#CBD5E1' },
    org: { cor: '#059669', fundo: '#ECFDF5', borda: '#A7F3D0' },
  };
  const cores = paleta[tipo];
  const Icone = {
    inicio: Home,
    pessoal: UserRound,
    arquivos: FileText,
    rh: Gift,
    jornada: Clock3,
    colaboradores: UsersRound,
    administracao: Settings,
    org: Network,
  }[tipo];

  return (
    <View
      style={[
        styles.menuIconCanvas,
        desktop && styles.menuIconCanvasWeb,
        { backgroundColor: cores.fundo, borderColor: ativo ? cores.cor : cores.borda },
      ]}
    >
      <Icone color={cores.cor} size={desktop ? 24 : 20} strokeWidth={2.1} />
    </View>
  );
}

function Banner({
  texto,
  tone,
  onClose,
}: {
  texto: string;
  tone: 'erro' | 'sucesso';
  onClose: () => void;
}) {
  return (
    <Pressable style={[styles.banner, tone === 'erro' ? styles.bannerErro : styles.bannerSucesso]} onPress={onClose}>
      <Text style={styles.bannerTexto}>{texto}</Text>
    </Pressable>
  );
}

function ActionButton({
  label,
  onPress,
  tone,
}: {
  label: string;
  onPress: () => void;
  tone: 'primary' | 'dark' | 'danger' | 'ghost';
}) {
  const toneStyle =
    tone === 'primary'
      ? styles.action_primary
      : tone === 'dark'
        ? styles.action_dark
        : tone === 'danger'
          ? styles.action_danger
          : styles.action_ghost;

  return (
    <Pressable style={({ pressed }) => [styles.action, toneStyle, pressed && styles.pressed]} onPress={onPress}>
      <Text style={[styles.actionText, tone === 'ghost' && styles.actionTextGhost]}>{label}</Text>
    </Pressable>
  );
}

function ListaBeneficios({ beneficios }: { beneficios: BeneficioResponse[] }) {
  if (!beneficios.length) {
    return <Empty text="Nenhum benefício cadastrado." />;
  }
  return (
    <View style={styles.stackInterno}>
      {beneficios.map((b) => (
        <ListItem
          key={b.id}
          title={b.tipo.replace(/_/g, ' ')}
          subtitle={b.descricao ?? 'Sem descrição'}
          right={b.valor === null
            ? <Text style={styles.money}>Sem valor</Text>
            : <Text style={styles.money}>{formatarDinheiro(b.valor)}</Text>}
        />
      ))}
    </View>
  );
}

function ListaPonto({ ponto }: { ponto: EspelhoPontoResponse[] }) {
  if (!ponto.length) {
    return <Empty text="Nenhum espelho de ponto recebido." />;
  }
  return (
    <View style={styles.stackInterno}>
      {ponto.map((p) => (
        <ListItem
          key={p.id}
          title={`${String(p.mes).padStart(2, '0')}/${p.ano}`}
          subtitle={`${p.origem} - ${p.classificacao}`}
          right={<Text style={styles.saldo}>{p.saldoFormatado}</Text>}
        />
      ))}
    </View>
  );
}

function ListaHistoricoAlteracoes({
  historico,
}: {
  historico: HistoricoAlteracaoFuncionarioResponse[];
}) {
  if (!historico.length) {
    return <Empty text="Nenhuma modificação registrada." />;
  }
  return (
    <View style={styles.stackInterno}>
      {historico.map((item) => (
        <ListItem
          key={item.id}
          title={item.campo}
          subtitle={`${item.alteradoPorNome} - ${formatarDataHora(item.alteradoEm)}`}
        >
          <Text style={styles.historicoValor}>
            {item.valorAnterior ?? 'Não informado'} → {item.valorNovo ?? 'Não informado'}
          </Text>
        </ListItem>
      ))}
    </View>
  );
}

function obterAssinaturaAtual(
  consentimentos: ConsentimentoResponse[],
  termo: TermoLgpdResponse | null,
): ConsentimentoResponse | undefined {
  if (!termo) {
    return undefined;
  }

  return consentimentos.find(
    (consentimento) =>
      consentimento.aceito &&
      consentimento.versaoTermo === termo.versao &&
      consentimento.urlTermo === termo.url,
  );
}

function LgpdSection({
  consentimentos,
  termo,
  onAbrirTermos,
  onAssinar,
}: {
  consentimentos: ConsentimentoResponse[];
  termo: TermoLgpdResponse | null;
  onAbrirTermos: () => void;
  onAssinar: () => void;
}) {
  const assinatura = obterAssinaturaAtual(consentimentos, termo);

  return (
    <Section title="LGPD" subtitle="Termos de tratamento de dados pessoais">
      {termo ? (
        <>
          <Text style={styles.lgpdTexto}>
            A assinatura confirma que você leu os termos vigentes. Ela permanece válida durante
            seu vínculo com a empresa e será solicitada novamente apenas se os termos mudarem.
          </Text>
          <InfoLine label="Versão vigente" value={termo.versao} />
          <InfoLine
            label="Situação"
            value={assinatura ? 'Assinado' : 'Assinatura pendente'}
          />
          {assinatura ? (
            <InfoLine label="Assinado em" value={formatarDataHora(assinatura.registradoEm)} />
          ) : null}
          <Pressable
            style={({ pressed }) => [styles.termoLink, pressed && styles.pressed]}
            onPress={onAbrirTermos}
          >
            <Text style={styles.termoLinkTexto}>Acessar termos em link externo</Text>
          </Pressable>
          {!assinatura ? (
            <ActionButton label="Assinar termo" onPress={onAssinar} tone="primary" />
          ) : null}
        </>
      ) : (
        <Empty text="Termo LGPD indisponível." />
      )}
    </Section>
  );
}

function ListItem({
  title,
  subtitle,
  right,
  children,
}: {
  title: string;
  subtitle?: string;
  right?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <View style={styles.listItem}>
      <View style={styles.listTop}>
        <View style={styles.listText}>
          <Text style={styles.listTitle}>{title}</Text>
          {subtitle ? <Text style={styles.listSubtitle}>{subtitle}</Text> : null}
        </View>
        {right}
      </View>
      {children}
    </View>
  );
}

function Empty({ text }: { text: string }) {
  return <Text style={styles.empty}>{text}</Text>;
}

function formatarDataHora(valor: string): string {
  const data = new Date(valor);
  if (Number.isNaN(data.getTime())) {
    return valor;
  }
  return data.toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  centro: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F8FAFC',
    gap: 12,
  },
  centroTexto: {
    color: '#64748B',
    fontSize: responsiveFontSize(14),
  },
  container: {
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 48,
    gap: 18,
    width: '100%',
    maxWidth: 1180,
    alignSelf: 'center',
  },
  containerWeb: {
    maxWidth: 1360,
    paddingHorizontal: 32,
    paddingTop: 24,
    paddingBottom: 64,
    gap: 22,
  },
  topo: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 16,
    borderRadius: 24,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingHorizontal: 20,
    paddingVertical: 17,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.06,
    shadowRadius: 24,
    elevation: 2,
  },
  topoWeb: {
    paddingHorizontal: 26,
    paddingVertical: 21,
  },
  identidade: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 13,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 16,
    backgroundColor: '#DBEAFE',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarTexto: {
    color: '#1D4ED8',
    fontSize: responsiveFontSize(19),
    fontWeight: '900',
  },
  topoTexto: {
    flex: 1,
    minWidth: 0,
    gap: 4,
    paddingTop: 2,
  },
  marca: {
    color: '#2563EB',
    fontSize: responsiveFontSize(9),
    fontWeight: '900',
    letterSpacing: 1.4,
  },
  topoDireita: {
    alignItems: 'flex-end',
    justifyContent: 'center',
    flexShrink: 0,
  },
  boasVindas: {
    color: '#0F172A',
    fontSize: responsiveFontSize(18),
    fontWeight: '900',
    lineHeight: responsiveLineHeight(22),
    letterSpacing: -0.3,
  },
  boasVindasSubtitulo: {
    color: '#64748B',
    fontSize: responsiveFontSize(12),
    fontWeight: '800',
  },
  sair: {
    borderWidth: 1,
    borderColor: '#DBEAFE',
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: '#EFF6FF',
  },
  sairTexto: {
    color: '#1D4ED8',
    fontWeight: '800',
  },
  statusBar: {
    flexDirection: 'row',
    gap: 8,
    flexWrap: 'wrap',
  },
  navegacaoCabecalho: {
    gap: 4,
    marginTop: 2,
  },
  navegacaoKicker: {
    color: '#2563EB',
    fontSize: responsiveFontSize(9),
    fontWeight: '900',
    letterSpacing: 1.3,
  },
  navegacaoTitulo: {
    color: '#0F172A',
    fontSize: responsiveFontSize(22),
    lineHeight: responsiveLineHeight(28),
    fontWeight: '900',
    letterSpacing: -0.6,
  },
  moduloCabecalho: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 13,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 20,
    padding: 12,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.05,
    shadowRadius: 18,
    elevation: 2,
  },
  moduloCabecalhoWeb: {
    padding: 16,
    borderRadius: 24,
  },
  voltar: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#DBEAFE',
  },
  moduloTituloBloco: {
    flex: 1,
    gap: 2,
  },
  moduloKicker: {
    color: '#2563EB',
    fontSize: responsiveFontSize(9),
    fontWeight: '900',
    letterSpacing: 1.3,
  },
  moduloTitulo: {
    color: '#0F172A',
    fontSize: responsiveFontSize(20),
    lineHeight: responsiveLineHeight(25),
    fontWeight: '900',
    letterSpacing: -0.5,
  },
  tabs: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  tabsWeb: {
    gap: 14,
    alignItems: 'stretch',
  },
  preAdmissaoCard: {
    backgroundColor: '#EFF6FF',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#BFDBFE',
    borderLeftWidth: 5,
    borderLeftColor: '#2563EB',
    padding: 14,
    gap: 12,
  },
  preAdmissaoTexto: {
    color: '#475569',
    fontSize: responsiveFontSize(13),
    lineHeight: responsiveLineHeight(19),
    fontWeight: '700',
  },
  preAdmissaoBotao: {
    alignSelf: 'flex-start',
    borderRadius: 16,
    paddingHorizontal: 18,
    paddingVertical: 11,
    alignItems: 'center',
    backgroundColor: '#334155',
  },
  preAdmissaoBotaoTexto: {
    color: '#FFFFFF',
    fontSize: responsiveFontSize(13),
    fontWeight: '800',
  },
  tab: {
    flexGrow: 1,
    flexBasis: 132,
    minWidth: 132,
    minHeight: 94,
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    padding: 14,
    borderRadius: 20,
    gap: 11,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 7 },
    shadowOpacity: 0.04,
    shadowRadius: 16,
    elevation: 1,
  },
  tabWeb: {
    flexGrow: 0,
    flexBasis: 'auto',
    minWidth: 190,
    minHeight: 112,
    padding: 18,
  },
  tabAtiva: {
    backgroundColor: '#EFF6FF',
    borderColor: '#93C5FD',
    shadowColor: '#2563EB',
    shadowOpacity: 0.12,
  },
  tabTexto: {
    maxWidth: 132,
    color: '#64748B',
    fontSize: responsiveFontSize(12),
    lineHeight: responsiveLineHeight(16),
    fontWeight: '800',
  },
  tabTextoWeb: {
    maxWidth: 190,
    fontSize: responsiveFontSize(13),
    lineHeight: responsiveLineHeight(20),
  },
  tabTextoAtivo: {
    color: '#2563EB',
    fontWeight: '900',
  },
  menuIconCanvas: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#DBEAFE',
  },
  menuIconCanvasWeb: {
    width: 44,
    height: 44,
    borderRadius: 14,
  },
  stack: {
    gap: 16,
  },
  stackInterno: {
    gap: 10,
  },
  section: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 20,
    gap: 16,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.06,
    shadowRadius: 16,
    elevation: 2,
  },
  sectionHeader: {
    gap: 2,
  },
  sectionTitle: {
    fontSize: responsiveFontSize(18),
    color: '#0F172A',
    fontWeight: '900',
  },
  sectionSubtitle: {
    fontSize: responsiveFontSize(13),
    color: '#64748B',
  },
  notificacao: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#F8FAFC',
    padding: 12,
  },
  notificacaoConteudo: {
    flex: 1,
    gap: 3,
  },
  notificacaoTitulo: {
    color: '#0F172A',
    fontSize: responsiveFontSize(14),
    fontWeight: '800',
  },
  notificacaoDescricao: {
    color: '#64748B',
    fontSize: responsiveFontSize(12),
  },
  notificacaoData: {
    color: '#64748B',
    fontSize: responsiveFontSize(11),
  },
  notificacaoAcao: {
    color: '#2563EB',
    fontSize: responsiveFontSize(12),
    fontWeight: '900',
  },
  infoLine: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#E2E8F0',
    paddingVertical: 11,
    gap: 12,
  },
  infoLabel: {
    color: '#64748B',
    fontSize: responsiveFontSize(13),
    fontWeight: '700',
  },
  infoValue: {
    flex: 1,
    color: '#0F172A',
    fontSize: responsiveFontSize(13),
    fontWeight: '800',
    textAlign: 'right',
  },
  field: {
    gap: 6,
    flex: 1,
  },
  duasColunas: {
    flexDirection: 'row',
    gap: 10,
  },
  label: {
    color: '#475569',
    fontSize: responsiveFontSize(13),
    fontWeight: '700',
  },
  input: {
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 12,
    color: '#0F172A',
    fontSize: responsiveFontSize(15),
    backgroundColor: '#FFFFFF',
  },
  botoesLinha: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  action: {
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 108,
    ...Platform.select({
      web: {
        alignSelf: 'flex-start',
        minHeight: 44,
      },
    }),
  },
  action_primary: {
    backgroundColor: '#2563EB',
  },
  action_dark: {
    backgroundColor: '#334155',
  },
  action_danger: {
    backgroundColor: '#E11D48',
  },
  action_ghost: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
  },
  actionText: {
    color: '#FFFFFF',
    fontSize: responsiveFontSize(13),
    fontWeight: '800',
  },
  actionTextGhost: {
    color: '#334155',
  },
  pressed: {
    opacity: 0.82,
  },
  pill: {
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
    alignSelf: 'flex-start',
    borderWidth: 1,
    borderColor: 'rgba(20,33,28,0.08)',
  },
  pill_teal: {
    backgroundColor: '#DDEFEA',
  },
  pill_amber: {
    backgroundColor: '#FEF3C7',
  },
  pill_green: {
    backgroundColor: '#ECFDF5',
  },
  pill_red: {
    backgroundColor: '#FFF1F2',
  },
  pillText: {
    color: '#334155',
    fontSize: responsiveFontSize(11),
    fontWeight: '800',
  },
  banner: {
    borderRadius: 16,
    padding: 14,
    borderLeftWidth: 5,
  },
  bannerErro: {
    backgroundColor: '#FFF1F2',
    borderWidth: 1,
    borderColor: '#FECDD3',
    borderLeftColor: '#E11D48',
  },
  bannerSucesso: {
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    borderLeftColor: '#2563EB',
  },
  bannerTexto: {
    color: '#334155',
    fontWeight: '700',
  },
  atualizando: {
    color: '#64748B',
    fontSize: responsiveFontSize(12),
    textAlign: 'center',
  },
  listItem: {
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 16,
    padding: 13,
    backgroundColor: '#FFFFFF',
    gap: 10,
  },
  listTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  listText: {
    flex: 1,
    gap: 3,
  },
  listTitle: {
    color: '#0F172A',
    fontSize: responsiveFontSize(14),
    fontWeight: '800',
  },
  listSubtitle: {
    color: '#64748B',
    fontSize: responsiveFontSize(12),
  },
  empty: {
    color: '#64748B',
    fontSize: responsiveFontSize(13),
    paddingVertical: 4,
  },
  money: {
    color: '#2563EB',
    fontWeight: '900',
    fontSize: responsiveFontSize(13),
  },
  saldo: {
    color: '#334155',
    fontWeight: '900',
    fontSize: responsiveFontSize(13),
  },
  formacaoNivel: {
    maxWidth: 125,
    color: '#2563EB',
    fontWeight: '800',
    fontSize: responsiveFontSize(11),
    textAlign: 'right',
  },
  historicoValor: {
    color: '#475569',
    fontSize: responsiveFontSize(12),
    lineHeight: responsiveLineHeight(18),
  },
  lgpdTexto: {
    color: '#64748B',
    fontSize: responsiveFontSize(13),
    lineHeight: responsiveLineHeight(19),
  },
  termoLink: {
    alignSelf: 'flex-start',
    paddingVertical: 5,
  },
  termoLinkTexto: {
    color: '#2563EB',
    fontSize: responsiveFontSize(13),
    fontWeight: '800',
    textDecorationLine: 'underline',
  },
});
