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
import { Plus } from 'lucide-react-native';

import { api } from '@/api/client';
import {
  ApiError,
  RequisitoDocumentoResponse,
  TipoDocumento,
} from '@/api/types';

const TIPOS: { id: TipoDocumento; label: string }[] = [
  { id: 'CPF', label: 'CPF' },
  { id: 'CARTEIRA_TRABALHO', label: 'Carteira de Trabalho' },
  { id: 'COMPROVANTE_RESIDENCIA', label: 'Comprovante de residência' },
  { id: 'OUTRO', label: 'Documento personalizado' },
];

export function AdminDocumentosSection({
  requisitos,
  onAtualizar,
}: {
  requisitos: RequisitoDocumentoResponse[];
  onAtualizar: () => Promise<void>;
}) {
  const [aberto, setAberto] = useState(false);
  const [editando, setEditando] = useState<RequisitoDocumentoResponse | null>(null);
  const [titulo, setTitulo] = useState('');
  const [descricao, setDescricao] = useState('');
  const [tipo, setTipo] = useState<TipoDocumento>('OUTRO');
  const [erro, setErro] = useState<string | null>(null);

  function abrir(item?: RequisitoDocumentoResponse) {
    setEditando(item ?? null);
    setTitulo(item?.titulo ?? '');
    setDescricao(item?.descricao ?? '');
    setTipo(item?.tipo ?? 'OUTRO');
    setErro(null);
    setAberto(true);
  }

  async function salvar() {
    if (!titulo.trim()) {
      setErro('Informe o nome do documento.');
      return;
    }
    try {
      const body = { titulo: titulo.trim(), tipo, descricao: descricao.trim() || null };
      if (editando) await api.put(`/api/requisitos-documentos/${editando.id}`, body);
      else await api.post('/api/requisitos-documentos', body);
      setAberto(false);
      await onAtualizar();
    } catch (e) {
      setErro(mensagemErro(e, 'Não foi possível salvar o documento exigido.'));
    }
  }

  async function remover(id: number) {
    try {
      await api.delete(`/api/requisitos-documentos/${id}`);
      await onAtualizar();
    } catch (e) {
      setErro(mensagemErro(e, 'Não foi possível remover o documento exigido.'));
    }
  }

  return (
    <View style={styles.section}>
      <View style={styles.header}>
        <View style={styles.headerText}>
          <Text style={styles.title}>Documentos dos colaboradores</Text>
          <Text style={styles.subtitle}>
            Defina quais documentos aparecem para envio nos perfis dos colaboradores
          </Text>
        </View>
        <Pressable style={styles.plus} onPress={() => abrir()}>
          <Plus color="#FFFFFF" size={21} strokeWidth={2.4} />
        </Pressable>
      </View>
      {erro ? <Text style={styles.error}>{erro}</Text> : null}
      {requisitos.map((item) => (
        <View key={item.id} style={styles.item}>
          <View style={styles.itemText}>
            <Text style={styles.itemTitle}>{item.titulo}</Text>
            <Text style={styles.subtitle}>{item.descricao ?? 'Sem descrição'}</Text>
          </View>
          <Pressable style={styles.edit} onPress={() => abrir(item)}>
            <Text style={styles.editText}>Editar</Text>
          </Pressable>
          <Pressable style={styles.remove} onPress={() => remover(item.id)}>
            <Text style={styles.removeText}>Remover</Text>
          </Pressable>
        </View>
      ))}

      <Modal visible={aberto} transparent animationType="fade"
        onRequestClose={() => setAberto(false)}>
        <View style={styles.overlay}>
          <View style={styles.modal}>
            <Text style={styles.modalTitle}>
              {editando ? 'Editar documento exigido' : 'Adicionar documento exigido'}
            </Text>
            {erro ? <Text style={styles.error}>{erro}</Text> : null}
            <Text style={styles.label}>Nome</Text>
            <TextInput style={styles.input} value={titulo} onChangeText={setTitulo} />
            <Text style={styles.label}>Tipo</Text>
            <View style={styles.chips}>
              {TIPOS.map((item) => (
                <Pressable key={item.id}
                  style={[styles.chip, tipo === item.id && styles.chipActive]}
                  onPress={() => setTipo(item.id)}>
                  <Text style={[styles.chipText, tipo === item.id && styles.chipTextActive]}>
                    {item.label}
                  </Text>
                </Pressable>
              ))}
            </View>
            <Text style={styles.label}>Orientação para o colaborador</Text>
            <TextInput style={[styles.input, styles.textarea]} value={descricao}
              onChangeText={setDescricao} multiline maxLength={255} />
            <View style={styles.actions}>
              <Pressable style={styles.cancel} onPress={() => setAberto(false)}>
                <Text style={styles.cancelText}>Cancelar</Text>
              </Pressable>
              <Pressable style={styles.save} onPress={salvar}>
                <Text style={styles.saveText}>Salvar</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

function mensagemErro(e: unknown, fallback: string): string {
  if (isAxiosError(e)) return (e.response?.data as ApiError | undefined)?.message ?? fallback;
  return fallback;
}

const styles = StyleSheet.create({
  section: { backgroundColor: '#FFF', borderRadius: 24, borderWidth: 1, borderColor: '#E2E8F0', padding: 20, gap: 16, shadowColor: '#0F172A', shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.05, shadowRadius: 18, elevation: 2 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 },
  headerText: { flex: 1, gap: 2 },
  title: { color: '#0F172A', fontSize: responsiveFontSize(19), fontWeight: '900', letterSpacing: -0.4 },
  subtitle: { color: '#64748B', fontSize: responsiveFontSize(12) },
  plus: { width: 38, height: 38, borderRadius: 19, backgroundColor: '#2563EB', alignItems: 'center', justifyContent: 'center' },
  item: { borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 18, padding: 13, flexDirection: 'row', alignItems: 'center', gap: 9, backgroundColor: '#F8FAFC' },
  itemText: { flex: 1, gap: 2 },
  itemTitle: { color: '#0F172A', fontSize: responsiveFontSize(13), fontWeight: '900' },
  edit: { backgroundColor: '#EFF6FF', borderRadius: 12, padding: 8 },
  editText: { color: '#2563EB', fontSize: responsiveFontSize(10), fontWeight: '400' },
  remove: { backgroundColor: '#FFF1F2', borderRadius: 12, padding: 8 },
  removeText: { color: '#BE123C', fontSize: responsiveFontSize(10), fontWeight: '400' },
  error: { color: '#BE123C', backgroundColor: '#FFF1F2', borderRadius: 16, padding: 10 },
  overlay: { flex: 1, backgroundColor: 'rgba(15,23,42,0.58)', alignItems: 'center', justifyContent: 'center', padding: 20 },
  modal: { width: '100%', maxWidth: 560, backgroundColor: '#FFF', borderRadius: 24, padding: 22, gap: 14 },
  modalTitle: { color: '#0F172A', fontSize: responsiveFontSize(18), fontWeight: '900' },
  label: { color: '#475569', fontSize: responsiveFontSize(12), fontWeight: '800' },
  input: { borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 16, padding: 11, color: '#0F172A' },
  textarea: { minHeight: 80, textAlignVertical: 'top' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  chip: { borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 7 },
  chipActive: { backgroundColor: '#2563EB', borderColor: '#2563EB' },
  chipText: { color: '#475569', fontSize: responsiveFontSize(10), fontWeight: '800' },
  chipTextActive: { color: '#FFF' },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8 },
  cancel: { borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 16, paddingHorizontal: 15, paddingVertical: 10 },
  cancelText: { color: '#334155', fontSize: responsiveFontSize(12), fontWeight: '800' },
  save: { backgroundColor: '#2563EB', borderRadius: 16, paddingHorizontal: 15, paddingVertical: 10 },
  saveText: { color: '#FFF', fontSize: responsiveFontSize(12), fontWeight: '800' },
});
