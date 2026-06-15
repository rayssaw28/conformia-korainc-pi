import { responsiveFontSize } from '@/constants/responsive';
import { useState } from 'react';
import {
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { isAxiosError } from 'axios';
import * as DocumentPicker from 'expo-document-picker';
import { Download, Paperclip, Plus, X } from 'lucide-react-native';

import { api } from '@/api/client';
import { baixarArquivo } from '@/api/download';
import { ApiError, AtestadoResponse, StatusDocumento } from '@/api/types';
import { CalendarDateInput } from '@/components/CalendarDateInput';

type Arquivo = { uri: string; name: string; type: string };

export function AtestadosSection({
  atestados,
  podeEnviar,
  isAdmin,
  exibirColaborador = false,
  onAtualizar,
  onAprovar,
  onReprovar,
  onRemover,
}: {
  atestados: AtestadoResponse[];
  podeEnviar: boolean;
  isAdmin: boolean;
  exibirColaborador?: boolean;
  onAtualizar: () => Promise<void>;
  onAprovar: (id: number) => void;
  onReprovar: (id: number, motivo: string) => void;
  onRemover: (id: number) => void;
}) {
  const [aberto, setAberto] = useState(false);
  const [inicio, setInicio] = useState('');
  const [fim, setFim] = useState('');
  const [observacao, setObservacao] = useState('');
  const [arquivo, setArquivo] = useState<Arquivo | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [reprovandoId, setReprovandoId] = useState<number | null>(null);
  const [motivo, setMotivo] = useState('');

  function limparEFechar() {
    if (enviando) return;
    setAberto(false);
    setInicio('');
    setFim('');
    setObservacao('');
    setArquivo(null);
    setErro(null);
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
      });
    }
  }

  async function enviar() {
    if (!inicio || !fim) {
      setErro('Selecione as datas de início e fim.');
      return;
    }
    if (fim < inicio) {
      setErro('A data de fim não pode ser anterior à data de início.');
      return;
    }
    if (!arquivo) {
      setErro('Anexe o arquivo do atestado.');
      return;
    }

    setEnviando(true);
    setErro(null);
    try {
      const form = new FormData();
      form.append('dataInicio', inicio);
      form.append('dataFim', fim);
      if (observacao.trim()) form.append('observacao', observacao.trim());
      form.append('file', arquivo as never);

      await api.post('/api/funcionarios/me/atestados', form, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      await onAtualizar();
      setAberto(false);
      setInicio('');
      setFim('');
      setObservacao('');
      setArquivo(null);
    } catch (e) {
      setErro(mensagemErro(e, 'Não foi possível enviar o atestado.'));
    } finally {
      setEnviando(false);
    }
  }

  return (
    <View style={styles.section}>
      <View style={styles.header}>
        <View style={styles.headerText}>
          <Text style={styles.title}>Atestados</Text>
          <Text style={styles.subtitle}>Justificativas médicas enviadas</Text>
        </View>
        {podeEnviar ? (
          <Pressable
            accessibilityLabel="Enviar novo atestado"
            style={styles.addButton}
            onPress={() => setAberto(true)}
          >
            <Plus color="#FFFFFF" size={22} strokeWidth={2.4} />
          </Pressable>
        ) : null}
      </View>

      {atestados.length ? (
        <View style={styles.list}>
          {atestados.map((atestado) => (
            <View key={atestado.id} style={styles.item}>
              {exibirColaborador ? (
                <View style={styles.employee}>
                  <Text style={styles.employeeName}>{atestado.funcionarioNome}</Text>
                  <Text style={styles.employeeMeta}>
                    {atestado.cargoNome ?? 'Cargo não informado'} ·{' '}
                    {atestado.departamentoNome ?? 'Sem departamento'}
                  </Text>
                </View>
              ) : null}
              <View style={styles.itemTop}>
                <View style={styles.itemText}>
                  <Text style={styles.itemTitle}>
                    {formatarData(atestado.dataInicio)} até {formatarData(atestado.dataFim)}
                  </Text>
                  <Text style={styles.itemSubtitle}>
                    {atestado.diasCobertos} dia(s) · {atestado.observacao ?? 'Sem observação'}
                  </Text>
                  <Pressable style={styles.fileLink} onPress={() => baixarArquivo(
                    `/api/atestados/${atestado.id}/download`,
                    atestado.nomeArquivo,
                  )}>
                    <Download color="#2563EB" size={14} strokeWidth={2.2} />
                    <Text style={styles.fileName}>{atestado.nomeArquivo}</Text>
                  </Pressable>
                  {atestado.motivoReprovacao ? (
                    <Text style={styles.reason}>Motivo: {atestado.motivoReprovacao}</Text>
                  ) : null}
                </View>
                <Status status={atestado.status} />
              </View>
              {isAdmin && atestado.status === 'PENDENTE' ? (
                <View style={styles.approvalActions}>
                  <Pressable style={styles.approve} onPress={() => onAprovar(atestado.id)}>
                    <Text style={styles.whiteText}>Aprovar</Text>
                  </Pressable>
                  <Pressable style={styles.reject} onPress={() => setReprovandoId(atestado.id)}>
                    <Text style={styles.whiteText}>Negar</Text>
                  </Pressable>
                </View>
              ) : null}
              {(isAdmin || podeEnviar) ? (
                <Pressable style={styles.deleteButton} onPress={() => onRemover(atestado.id)}>
                  <Text style={styles.deleteText}>Remover atestado</Text>
                </Pressable>
              ) : null}
            </View>
          ))}
        </View>
      ) : (
        <Text style={styles.empty}>Nenhum atestado enviado.</Text>
      )}

      <Modal visible={aberto} transparent animationType="fade" onRequestClose={limparEFechar}>
        <View style={styles.overlay}>
          <View style={styles.modal}>
            <View style={styles.modalHeader}>
              <View style={styles.headerText}>
                <Text style={styles.modalTitle}>Enviar atestado</Text>
                <Text style={styles.subtitle}>
                  O envio ficará pendente até a análise do RH.
                </Text>
              </View>
              <Pressable
                accessibilityLabel="Fechar"
                style={styles.closeButton}
                onPress={limparEFechar}
              >
                <X color="#64748B" size={19} strokeWidth={2.2} />
              </Pressable>
            </View>

            {erro ? <Text style={styles.error}>{erro}</Text> : null}

            <View style={styles.dateRow}>
              <CalendarDateInput
                label="Início"
                required
                value={inicio}
                onChange={setInicio}
              />
              <CalendarDateInput
                label="Fim"
                required
                value={fim}
                onChange={setFim}
              />
            </View>
            <Campo label="Observação" value={observacao}
              placeholder="Opcional" onChangeText={setObservacao} />

            <View style={styles.field}>
              <Text style={styles.label}>
                Anexar arquivo<Text style={styles.required}> *</Text>
              </Text>
              <Pressable style={styles.fileButton} onPress={selecionarArquivo}>
                <Paperclip color="#2563EB" size={17} strokeWidth={2.2} />
                <Text style={styles.fileButtonText}>
                  {arquivo?.name ?? 'Selecionar PDF ou imagem'}
                </Text>
              </Pressable>
            </View>

            <View style={styles.actions}>
              <Pressable style={styles.cancel} onPress={limparEFechar}>
                <Text style={styles.cancelText}>Cancelar</Text>
              </Pressable>
              <Pressable
                disabled={enviando}
                style={[styles.send, enviando && styles.disabled]}
                onPress={enviar}
              >
                <Text style={styles.whiteText}>
                  {enviando ? 'Enviando...' : 'Enviar atestado'}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      <Modal visible={reprovandoId !== null} transparent animationType="fade"
        onRequestClose={() => setReprovandoId(null)}>
        <View style={styles.overlay}>
          <View style={styles.modal}>
            <Text style={styles.modalTitle}>Motivo da recusa</Text>
            <TextInput
              style={[styles.input, styles.reasonInput]}
              value={motivo}
              onChangeText={setMotivo}
              multiline
              maxLength={255}
              placeholder="Explique o que precisa ser corrigido"
              placeholderTextColor="#94A3B8"
            />
            <View style={styles.actions}>
              <Pressable style={styles.cancel} onPress={() => setReprovandoId(null)}>
                <Text style={styles.cancelText}>Cancelar</Text>
              </Pressable>
              <Pressable style={styles.reject} onPress={() => {
                if (reprovandoId === null || !motivo.trim()) return;
                onReprovar(reprovandoId, motivo.trim());
                setReprovandoId(null);
                setMotivo('');
              }}>
                <Text style={styles.whiteText}>Negar</Text>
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
  obrigatorio,
  value,
  placeholder,
  onChangeText,
}: {
  label: string;
  obrigatorio?: boolean;
  value: string;
  placeholder: string;
  onChangeText: (valor: string) => void;
}) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>
        {label}{obrigatorio ? <Text style={styles.required}> *</Text> : null}
      </Text>
      <TextInput
        style={styles.input}
        value={value}
        placeholder={placeholder}
        placeholderTextColor="#94A3B8"
        onChangeText={onChangeText}
      />
    </View>
  );
}

function Status({ status }: { status: StatusDocumento }) {
  const label = status === 'APROVADO' ? 'Aprovado' : status === 'REPROVADO' ? 'Negado' : 'Pendente';
  const tone = status === 'APROVADO'
    ? styles.approved
    : status === 'REPROVADO'
      ? styles.rejected
      : styles.pending;
  return (
    <View style={[styles.status, tone]}>
      <Text style={styles.statusText}>{label}</Text>
    </View>
  );
}

function formatarData(valor: string): string {
  const [ano, mes, dia] = valor.split('-');
  return `${dia}/${mes}/${ano}`;
}

function mensagemErro(e: unknown, fallback: string): string {
  if (isAxiosError(e)) {
    return (e.response?.data as ApiError | undefined)?.message ?? fallback;
  }
  return fallback;
}

const styles = StyleSheet.create({
  section: { backgroundColor: '#FFF', borderRadius: 24, borderWidth: 1, borderColor: '#E2E8F0', padding: 20, gap: 16, shadowColor: '#0F172A', shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.05, shadowRadius: 18, elevation: 2 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  headerText: { flex: 1, gap: 2 },
  title: { fontSize: responsiveFontSize(18), color: '#0F172A', fontWeight: '900' },
  subtitle: { fontSize: responsiveFontSize(13), color: '#64748B' },
  addButton: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center', backgroundColor: '#2563EB' },
  list: { gap: 10 },
  item: { borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 16, padding: 13, backgroundColor: '#FFFFFF', gap: 11 },
  employee: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#E2E8F0', paddingBottom: 9, gap: 2 },
  employeeName: { color: '#0F172A', fontSize: responsiveFontSize(15), fontWeight: '900' },
  employeeMeta: { color: '#047857', fontSize: responsiveFontSize(12), fontWeight: '800' },
  itemTop: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10 },
  itemText: { flex: 1, gap: 3 },
  itemTitle: { color: '#0F172A', fontSize: responsiveFontSize(15), fontWeight: '900' },
  itemSubtitle: { color: '#64748B', fontSize: responsiveFontSize(13) },
  fileName: { color: '#2563EB', fontSize: responsiveFontSize(11), fontWeight: '700' },
  fileLink: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 6 },
  reason: { color: '#BE123C', fontSize: responsiveFontSize(11), fontWeight: '700' },
  status: { borderRadius: 999, paddingHorizontal: 9, paddingVertical: 4 },
  approved: { backgroundColor: '#ECFDF5' },
  rejected: { backgroundColor: '#FFF1F2' },
  pending: { backgroundColor: '#FFE59A' },
  statusText: { color: '#334155', fontSize: responsiveFontSize(10), fontWeight: '800' },
  approvalActions: { flexDirection: 'row', gap: 8 },
  approve: { flex: 1, alignItems: 'center', borderRadius: 16, padding: 11, backgroundColor: '#2563EB' },
  reject: { flex: 1, alignItems: 'center', borderRadius: 16, padding: 11, backgroundColor: '#E11D48' },
  deleteButton: { alignItems: 'center', borderRadius: 16, padding: 11, backgroundColor: '#FFF1F2' },
  deleteText: { color: '#BE123C', fontSize: responsiveFontSize(11), fontWeight: '400' },
  whiteText: { color: '#FFF', fontSize: responsiveFontSize(13), fontWeight: '900' },
  empty: { color: '#64748B', fontSize: responsiveFontSize(13), paddingVertical: 4 },
  overlay: { flex: 1, backgroundColor: 'rgba(17,28,23,0.5)', alignItems: 'center', justifyContent: 'center', padding: 20 },
  modal: { width: '100%', maxWidth: 520, borderRadius: 24, backgroundColor: '#FFF', padding: 22, gap: 16 },
  modalHeader: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 },
  modalTitle: { color: '#0F172A', fontSize: responsiveFontSize(18), fontWeight: '900' },
  closeButton: { width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: '#F1F5F9' },
  dateRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  field: { flex: 1, gap: 6 },
  label: { color: '#334155', fontSize: responsiveFontSize(13), fontWeight: '800' },
  required: { color: '#E11D48' },
  input: { borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 16, paddingHorizontal: 12, paddingVertical: 12, color: '#0F172A', fontSize: responsiveFontSize(15), backgroundColor: '#FFF' },
  reasonInput: { minHeight: 90, textAlignVertical: 'top' },
  fileButton: { borderWidth: 1, borderStyle: 'dashed', borderColor: '#80B5A2', borderRadius: 16, padding: 13, backgroundColor: '#F8FAFC', flexDirection: 'row', alignItems: 'center', gap: 8 },
  fileButtonText: { color: '#2563EB', fontSize: responsiveFontSize(13), fontWeight: '800' },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8 },
  cancel: { borderRadius: 16, borderWidth: 1, borderColor: '#CBD5E1', backgroundColor: '#FFF', paddingHorizontal: 16, paddingVertical: 12 },
  cancelText: { color: '#334155', fontSize: responsiveFontSize(12), fontWeight: '800' },
  send: { borderRadius: 16, backgroundColor: '#2563EB', paddingHorizontal: 16, paddingVertical: 12 },
  disabled: { opacity: 0.65 },
  error: { color: '#BE123C', backgroundColor: '#FFF1F2', borderRadius: 16, padding: 12, fontSize: responsiveFontSize(13), borderLeftWidth: 5, borderLeftColor: '#E11D48' },
});
