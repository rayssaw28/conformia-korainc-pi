import { responsiveFontSize } from '@/constants/responsive';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  type KeyboardTypeOptions,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import { isAxiosError } from 'axios';
import { Download, Paperclip } from 'lucide-react-native';

import { api } from '@/api/client';
import { baixarArquivo } from '@/api/download';
import {
  ApiError,
  DocumentoResponse,
  DocumentosPessoaisResponse,
  RequisitoDocumentoResponse,
  StatusDocumento,
} from '@/api/types';

type Arquivo = { uri: string; name: string; type: string; file?: File };

const UFS_BRASIL = new Set([
  'AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES', 'GO',
  'MA', 'MT', 'MS', 'MG', 'PA', 'PB', 'PR', 'PE', 'PI',
  'RJ', 'RN', 'RS', 'RO', 'RR', 'SC', 'SP', 'SE', 'TO',
]);

export function DocumentosSection({
  funcionarioId,
  meuId,
  documentos,
  requisitos,
  podeEditar,
  isAdmin,
  onAtualizar,
  onAprovar,
  onReprovar,
  onRemover,
}: {
  funcionarioId: number | null;
  meuId: number | null;
  documentos: DocumentoResponse[];
  requisitos: RequisitoDocumentoResponse[];
  podeEditar: boolean;
  isAdmin: boolean;
  onAtualizar: () => Promise<void>;
  onAprovar: (id: number) => void;
  onReprovar: (id: number, motivo: string) => void;
  onRemover: (id: number) => void;
}) {
  const [dados, setDados] = useState<DocumentosPessoaisResponse | null>(null);
  const [editando, setEditando] = useState<RequisitoDocumentoResponse | null>(null);
  const [arquivo, setArquivo] = useState<Arquivo | null>(null);
  const [cpf, setCpf] = useState('');
  const [ctpsNumero, setCtpsNumero] = useState('');
  const [ctpsSerie, setCtpsSerie] = useState('');
  const [ctpsUf, setCtpsUf] = useState('');
  const [pis, setPis] = useState('');
  const [ctpsDigital, setCtpsDigital] = useState(false);
  const [carregando, setCarregando] = useState(true);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [reprovando, setReprovando] = useState<DocumentoResponse | null>(null);
  const [motivo, setMotivo] = useState('');

  const anexos = useMemo(() => {
    const mapa = new Map<number, DocumentoResponse>();
    documentos
      .filter((item) => item.requisitoId !== null)
      .sort((a, b) => new Date(a.criadoEm).getTime() - new Date(b.criadoEm).getTime())
      .forEach((item) => mapa.set(item.requisitoId!, item));
    return mapa;
  }, [documentos]);

  const carregarDados = useCallback(async () => {
    if (!funcionarioId || !meuId) return;
    setCarregando(true);
    try {
      const url = funcionarioId === meuId
        ? '/api/funcionarios/me/documentos-pessoais'
        : `/api/funcionarios/${funcionarioId}/documentos-pessoais`;
      const { data } = await api.get<DocumentosPessoaisResponse>(url);
      setDados(data);
      preencherDados(data);
    } catch (e) {
      setErro(mensagemErro(e, 'Não foi possível carregar os documentos.'));
    } finally {
      setCarregando(false);
    }
  }, [funcionarioId, meuId]);

  useEffect(() => {
    carregarDados();
  }, [carregarDados]);

  function preencherDados(valor: DocumentosPessoaisResponse) {
    setCpf(valor.cpf ?? '');
    setCtpsNumero(valor.ctpsNumero ?? '');
    setCtpsSerie(valor.ctpsSerie ?? '');
    setCtpsUf(valor.ctpsUfEmissor ?? '');
    setPis(valor.pis ?? '');
    setCtpsDigital(Boolean(valor.ctpsDigital));
  }

  async function selecionarArquivo() {
    const resultado = await DocumentPicker.getDocumentAsync({
      type: ['application/pdf', 'image/*'],
      copyToCacheDirectory: true,
    });
    if (!resultado.canceled && resultado.assets?.length) {
      const asset = resultado.assets[0];
      setArquivo({
        uri: asset.uri,
        name: asset.name,
        type: asset.mimeType ?? 'application/octet-stream',
        file: asset.file,
      });
    }
  }

  function abrirEdicao(requisito: RequisitoDocumentoResponse) {
    if (dados) preencherDados(dados);
    setArquivo(null);
    setErro(null);
    setEditando(requisito);
  }

  async function salvar() {
    if (!editando || !funcionarioId || !meuId) return;
    if (!arquivo && !anexos.has(editando.id)) {
      setErro('Selecione o anexo.');
      return;
    }
    const cpfLimpo = somenteDigitos(cpf);
    const pisLimpo = somenteDigitos(pis);
    const ufNormalizada = normalizarUf(ctpsUf);

    if (editando.tipo === 'CPF' && cpfLimpo.length !== 11) {
      setErro('Informe um CPF com 11 dígitos.');
      return;
    }
    if (editando.tipo === 'CARTEIRA_TRABALHO') {
      if (!ctpsNumero.trim() || !ctpsSerie.trim()) {
        setErro('Informe número e série da Carteira de Trabalho.');
        return;
      }
      if (!UFS_BRASIL.has(ufNormalizada)) {
        setErro('Informe uma UF emissora válida com 2 letras. Exemplo: GO.');
        return;
      }
      if (pisLimpo.length !== 11) {
        setErro('Informe um PIS com 11 dígitos.');
        return;
      }
    }
    setSalvando(true);
    setErro(null);
    try {
      if (editando.tipo === 'CPF' || editando.tipo === 'CARTEIRA_TRABALHO') {
        const url = funcionarioId === meuId
          ? '/api/funcionarios/me/documentos-pessoais'
          : `/api/funcionarios/${funcionarioId}/documentos-pessoais`;
        const { data } = await api.put<DocumentosPessoaisResponse>(url, {
          cpf: cpfLimpo,
          ctpsNumero: ctpsNumero.trim(),
          ctpsSerie: ctpsSerie.trim(),
          ctpsUfEmissor: ufNormalizada,
          pis: pisLimpo,
          ctpsDigital,
        });
        setDados(data);
      }
      if (arquivo) {
        const form = new FormData();
        form.append('requisitoId', String(editando.id));
        if (arquivo.file) {
          form.append('file', arquivo.file, arquivo.name);
        } else {
          form.append('file', arquivo as never);
        }
        const url = funcionarioId === meuId
          ? '/api/funcionarios/me/documentos'
          : `/api/funcionarios/${funcionarioId}/documentos`;
        await api.post(url, form);
      }
      setEditando(null);
      setArquivo(null);
      await onAtualizar();
    } catch (e) {
      setErro(mensagemErro(e, 'Não foi possível salvar o documento.'));
    } finally {
      setSalvando(false);
    }
  }

  return (
    <View style={styles.section}>
      <View>
        <Text style={styles.title}>Documentos</Text>
        <Text style={styles.subtitle}>Documentos exigidos pelo RH</Text>
      </View>
      {carregando ? <ActivityIndicator color="#2563EB" /> : null}
      {erro ? <Text style={styles.error}>{erro}</Text> : null}
      {!carregando && !requisitos.length ? (
        <Text style={styles.empty}>O RH não definiu documentos para envio.</Text>
      ) : null}
      {requisitos.map((requisito) => {
        const documento = anexos.get(requisito.id);
        const emEdicao = editando?.id === requisito.id;
        return (
          <View key={requisito.id} style={styles.card}>
            <View style={styles.cardHeader}>
              <View style={styles.cardText}>
                <Text style={styles.cardTitle}>{requisito.titulo}</Text>
                <Text style={styles.subtitle}>{requisito.descricao ?? 'Documento solicitado pelo RH'}</Text>
                <Status status={documento?.status} />
              </View>
              {podeEditar && !emEdicao ? (
                <Pressable style={styles.edit} onPress={() => abrirEdicao(requisito)}>
                  <Text style={styles.editText}>Editar</Text>
                </Pressable>
              ) : null}
            </View>

            {emEdicao ? (
              <View style={styles.form}>
                {requisito.tipo === 'CPF' ? (
                  <Campo label="Número do CPF" value={formatarCpf(cpf)}
                    onChangeText={(valor) => setCpf(somenteDigitos(valor))} />
                ) : null}
                {requisito.tipo === 'CARTEIRA_TRABALHO' ? (
                  <>
                    <Campo label="Número" value={ctpsNumero} onChangeText={setCtpsNumero} />
                    <Campo label="Série" value={ctpsSerie} onChangeText={setCtpsSerie} />
                    <Campo
                      label="UF emissor"
                      value={ctpsUf}
                      onChangeText={(valor) => setCtpsUf(normalizarUf(valor).slice(0, 2))}
                      autoCapitalize="characters"
                      maxLength={2}
                    />
                    <Campo
                      label="PIS"
                      value={pis}
                      onChangeText={(valor) => setPis(somenteDigitos(valor).slice(0, 11))}
                      keyboardType="number-pad"
                      maxLength={14}
                    />
                    <Pressable style={styles.selector}
                      onPress={() => setCtpsDigital((valor) => !valor)}>
                      <Text style={styles.selectorText}>
                        CTPS digital: {ctpsDigital ? 'Sim' : 'Não'}
                      </Text>
                    </Pressable>
                  </>
                ) : null}
                <Pressable style={styles.file} onPress={selecionarArquivo}>
                  <Paperclip color="#2563EB" size={17} strokeWidth={2.2} />
                  <Text style={styles.fileText}>{arquivo?.name ?? 'Selecionar anexo'}</Text>
                </Pressable>
                <View style={styles.actions}>
                  <Pressable style={styles.cancel} onPress={() => setEditando(null)}>
                    <Text style={styles.cancelText}>Cancelar</Text>
                  </Pressable>
                  <Pressable style={styles.save} disabled={salvando} onPress={salvar}>
                    <Text style={styles.saveText}>{salvando ? 'Salvando...' : 'Salvar'}</Text>
                  </Pressable>
                </View>
              </View>
            ) : (
              <View style={styles.attachment}>
                {requisito.tipo === 'CPF' ? (
                  <Text style={styles.meta}>Número: {formatarCpf(dados?.cpf ?? '') || 'Não informado'}</Text>
                ) : null}
                {requisito.tipo === 'CARTEIRA_TRABALHO' ? (
                  <Text style={styles.meta}>
                    CTPS {dados?.ctpsNumero ?? 'não informada'} · PIS {dados?.pis ?? 'não informado'}
                  </Text>
                ) : null}
                <Text style={styles.meta}>{documento?.nomeArquivo ?? 'Nenhum anexo enviado'}</Text>
                {documento ? (
                  <Pressable style={styles.downloadLink} onPress={() => baixarArquivo(
                    `/api/documentos/${documento.id}/download`,
                    documento.nomeArquivo,
                  )}>
                    <Download color="#2563EB" size={14} strokeWidth={2.2} />
                    <Text style={styles.link}>Baixar anexo</Text>
                  </Pressable>
                ) : null}
                {documento?.motivoReprovacao ? (
                  <Text style={styles.reason}>Motivo: {documento.motivoReprovacao}</Text>
                ) : null}
              </View>
            )}

            {isAdmin && documento?.status === 'PENDENTE' && !emEdicao ? (
              <View style={styles.actions}>
                <Pressable style={styles.approve} onPress={() => onAprovar(documento.id)}>
                  <Text style={styles.saveText}>Aprovar</Text>
                </Pressable>
                <Pressable style={styles.reject} onPress={() => setReprovando(documento)}>
                  <Text style={styles.saveText}>Recusar</Text>
                </Pressable>
              </View>
            ) : null}
            {isAdmin && documento && !emEdicao ? (
              <Pressable style={styles.delete} onPress={() => onRemover(documento.id)}>
                <Text style={styles.deleteText}>Remover documento enviado</Text>
              </Pressable>
            ) : null}
          </View>
        );
      })}

      <Modal visible={Boolean(reprovando)} transparent animationType="fade"
        onRequestClose={() => setReprovando(null)}>
        <View style={styles.overlay}>
          <View style={styles.modal}>
            <Text style={styles.modalTitle}>Motivo da recusa</Text>
            <TextInput style={[styles.input, styles.textarea]} value={motivo}
              onChangeText={setMotivo} multiline maxLength={255}
              placeholder="Explique o que precisa ser corrigido" />
            <View style={styles.actions}>
              <Pressable style={styles.cancel} onPress={() => setReprovando(null)}>
                <Text style={styles.cancelText}>Cancelar</Text>
              </Pressable>
              <Pressable style={styles.reject} onPress={() => {
                if (!reprovando || !motivo.trim()) return;
                onReprovar(reprovando.id, motivo.trim());
                setReprovando(null);
                setMotivo('');
              }}>
                <Text style={styles.saveText}>Recusar</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

function Campo({
  label,
  value,
  onChangeText,
  keyboardType,
  autoCapitalize,
  maxLength,
}: {
  label: string;
  value: string;
  onChangeText: (valor: string) => void;
  keyboardType?: KeyboardTypeOptions;
  autoCapitalize?: 'none' | 'sentences' | 'words' | 'characters';
  maxLength?: number;
}) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        style={styles.input}
        value={value}
        onChangeText={onChangeText}
        keyboardType={keyboardType}
        autoCapitalize={autoCapitalize}
        maxLength={maxLength}
      />
    </View>
  );
}

function Status({ status }: { status?: StatusDocumento }) {
  const label = status === 'APROVADO'
    ? 'Aprovado'
    : status === 'REPROVADO'
      ? 'Recusado'
      : status === 'PENDENTE'
        ? 'Pendente'
        : 'Não enviado';
  return <Text style={styles.status}>{label}</Text>;
}

function somenteDigitos(valor: string): string {
  return valor.replace(/\D/g, '');
}

function normalizarUf(valor: string): string {
  return valor.replace(/[^a-zA-Z]/g, '').toUpperCase();
}

function formatarCpf(valor: string): string {
  return somenteDigitos(valor).slice(0, 11)
    .replace(/^(\d{3})(\d)/, '$1.$2')
    .replace(/^(\d{3})\.(\d{3})(\d)/, '$1.$2.$3')
    .replace(/\.(\d{3})(\d)/, '.$1-$2');
}

function mensagemErro(e: unknown, fallback: string): string {
  if (isAxiosError(e)) {
    const data = e.response?.data as ApiError | undefined;
    const campos = data?.fields?.map((item) => item.message).filter(Boolean).join(' ');
    if (e.response?.status === 401) {
      return 'Sua sessão expirou ou o login não foi reconhecido. Saia e entre novamente antes de enviar documentos.';
    }
    return campos || data?.message || fallback;
  }
  return fallback;
}

const styles = StyleSheet.create({
  section: { backgroundColor: '#FFF', borderRadius: 24, borderWidth: 1, borderColor: '#E2E8F0', padding: 20, gap: 16, shadowColor: '#0F172A', shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.05, shadowRadius: 18, elevation: 2 },
  title: { color: '#0F172A', fontSize: responsiveFontSize(18), fontWeight: '900' },
  subtitle: { color: '#64748B', fontSize: responsiveFontSize(13) },
  empty: { color: '#64748B', fontSize: responsiveFontSize(13) },
  error: { color: '#BE123C', backgroundColor: '#FFF1F2', borderRadius: 16, padding: 12, borderLeftWidth: 5, borderLeftColor: '#E11D48' },
  card: { borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 16, padding: 13, gap: 11, backgroundColor: '#FFFFFF' },
  cardHeader: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  cardText: { flex: 1, gap: 4 },
  cardTitle: { color: '#0F172A', fontSize: responsiveFontSize(15), fontWeight: '900' },
  status: { alignSelf: 'flex-start', color: '#047857', backgroundColor: '#ECFDF5', borderRadius: 999, paddingHorizontal: 9, paddingVertical: 5, fontSize: responsiveFontSize(10), fontWeight: '900', overflow: 'hidden' },
  edit: { backgroundColor: '#EFF6FF', borderRadius: 12, paddingHorizontal: 11, paddingVertical: 9 },
  editText: { color: '#2563EB', fontSize: responsiveFontSize(12), fontWeight: '400' },
  form: { gap: 9 },
  field: { gap: 5 },
  label: { color: '#334155', fontSize: responsiveFontSize(13), fontWeight: '800' },
  input: { borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 16, padding: 12, color: '#0F172A', backgroundColor: '#FFF', fontSize: responsiveFontSize(15) },
  textarea: { minHeight: 90, textAlignVertical: 'top' },
  selector: { borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 16, padding: 12, backgroundColor: '#FFF' },
  selectorText: { color: '#0F172A', fontSize: responsiveFontSize(13) },
  file: { borderWidth: 1, borderStyle: 'dashed', borderColor: '#80B5A2', borderRadius: 16, padding: 12, backgroundColor: '#F8FAFC', flexDirection: 'row', alignItems: 'center', gap: 8 },
  fileText: { color: '#2563EB', fontSize: responsiveFontSize(12), fontWeight: '800' },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8 },
  cancel: { borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 16, paddingHorizontal: 15, paddingVertical: 11 },
  cancelText: { color: '#334155', fontSize: responsiveFontSize(12), fontWeight: '800' },
  save: { backgroundColor: '#2563EB', borderRadius: 16, paddingHorizontal: 15, paddingVertical: 11 },
  approve: { flex: 1, backgroundColor: '#2563EB', borderRadius: 16, padding: 11, alignItems: 'center' },
  reject: { flex: 1, backgroundColor: '#E11D48', borderRadius: 16, padding: 11, alignItems: 'center' },
  saveText: { color: '#FFF', fontSize: responsiveFontSize(12), fontWeight: '800' },
  attachment: { gap: 4, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: '#E2E8F0', paddingTop: 9 },
  meta: { color: '#475569', fontSize: responsiveFontSize(12) },
  link: { color: '#2563EB', fontSize: responsiveFontSize(11), fontWeight: '800' },
  downloadLink: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 6 },
  reason: { color: '#BE123C', fontSize: responsiveFontSize(11), fontWeight: '700' },
  delete: { backgroundColor: '#FFF1F2', borderRadius: 16, padding: 9, alignItems: 'center' },
  deleteText: { color: '#BE123C', fontSize: responsiveFontSize(11), fontWeight: '400' },
  overlay: { flex: 1, backgroundColor: 'rgba(15,23,42,0.58)', alignItems: 'center', justifyContent: 'center', padding: 20 },
  modal: { width: '100%', maxWidth: 480, backgroundColor: '#FFF', borderRadius: 24, padding: 22, gap: 14 },
  modalTitle: { color: '#0F172A', fontSize: responsiveFontSize(18), fontWeight: '900' },
});
