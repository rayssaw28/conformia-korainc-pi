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

import {
  CargoResponse,
  ConsentimentoResponse,
  DepartamentoResponse,
  FuncionarioResponse,
  Perfil,
} from '@/api/types';

export function GestaoColaboradorActions({
  funcionario,
  funcionarios,
  departamentos,
  cargos,
  consentimentos,
  onAprovar,
  onReprovar,
  onAtualizarProfissional,
  onDesligar,
  onRedefinirSenha,
}: {
  funcionario: FuncionarioResponse;
  funcionarios: FuncionarioResponse[];
  departamentos: DepartamentoResponse[];
  cargos: CargoResponse[];
  consentimentos: ConsentimentoResponse[];
  onAprovar: (id: number) => void;
  onReprovar: (id: number, motivo: string) => void;
  onAtualizarProfissional: (
    id: number,
    request: { perfil: Perfil; departamentoId: number | null; cargoId: number | null; gestorId: number | null },
  ) => Promise<void>;
  onDesligar: (id: number, motivo: string) => Promise<void>;
  onRedefinirSenha: (id: number, senha: string) => Promise<void>;
}) {
  const [modal, setModal] = useState<'vinculo' | 'revisao' | 'senha' | 'desligar' | null>(null);
  const [perfil, setPerfil] = useState<Perfil>(funcionario.perfil);
  const [departamentoId, setDepartamentoId] = useState(String(funcionario.departamentoId ?? ''));
  const [cargoId, setCargoId] = useState(String(funcionario.cargoId ?? ''));
  const [gestorId, setGestorId] = useState(String(funcionario.gestorId ?? ''));
  const [motivo, setMotivo] = useState('');
  const [motivoDesligamento, setMotivoDesligamento] = useState('');
  const [senha, setSenha] = useState('');
  const cargosDisponiveis = useMemo(
    () => cargos.filter((item) => String(item.departamentoId) === departamentoId),
    [cargos, departamentoId],
  );

  function abrirVinculo() {
    setPerfil(funcionario.perfil);
    setDepartamentoId(String(funcionario.departamentoId ?? ''));
    setCargoId(String(funcionario.cargoId ?? ''));
    setGestorId(String(funcionario.gestorId ?? ''));
    setModal('vinculo');
  }

  return (
    <View style={styles.stack}>
      <View style={styles.card}>
        <Text style={styles.title}>Gestão do vínculo</Text>
        <Text style={styles.subtitle}>Alterações administrativas do colaborador</Text>
        <View style={styles.actions}>
          <Botao label="Editar cargo e estrutura" onPress={abrirVinculo} />
          <Botao label="Redefinir senha" onPress={() => setModal('senha')} />
          <Botao label="Desligar colaborador" danger onPress={() => setModal('desligar')} />
        </View>
        {funcionario.statusAdmissao === 'AGUARDANDO_APROVACAO' ? (
          <View style={styles.actions}>
            <Botao label="Aprovar admissão" onPress={() => onAprovar(funcionario.id)} />
            <Botao label="Solicitar revisão" danger onPress={() => setModal('revisao')} />
          </View>
        ) : null}
      </View>

      <View style={styles.card}>
        <Text style={styles.title}>Consentimentos LGPD</Text>
        <Text style={styles.subtitle}>Versão, link e data de cada assinatura</Text>
        {consentimentos.length ? consentimentos.map((item) => (
          <View key={item.id} style={styles.consentimento}>
            <View style={styles.consentimentoText}>
              <Text style={styles.itemTitle}>{item.versaoTermo}</Text>
              <Text style={styles.subtitle}>{formatarData(item.registradoEm)}</Text>
              <Text style={styles.link}>{item.urlTermo ?? 'Link não informado'}</Text>
            </View>
            <Text style={styles.accepted}>{item.aceito ? 'Aceito' : 'Não aceito'}</Text>
          </View>
        )) : <Text style={styles.empty}>Nenhum consentimento registrado.</Text>}
      </View>

      <Modal visible={modal === 'vinculo'} transparent animationType="fade" onRequestClose={() => setModal(null)}>
        <View style={styles.overlay}><View style={styles.modal}>
          <Text style={styles.modalTitle}>Editar vínculo profissional</Text>
          <Seletor label="Perfil" valor={perfil}
            opcoes={[['FUNCIONARIO', 'Funcionário'], ['GESTOR', 'Gestor']]}
            onChange={(valor) => setPerfil(valor as Perfil)} />
          <Seletor label="Departamento" valor={departamentoId}
            opcoes={departamentos.map((item) => [String(item.id), item.nome])}
            onChange={(valor) => {
              setDepartamentoId(valor);
              setCargoId('');
            }} />
          <Seletor label="Cargo" valor={cargoId}
            opcoes={cargosDisponiveis.map((item) => [String(item.id), item.nome])}
            onChange={setCargoId} />
          <Seletor label="Líder direto" valor={gestorId}
            opcoes={funcionarios.filter((item) => item.id !== funcionario.id)
              .map((item) => [String(item.id), item.nome])}
            onChange={setGestorId} />
          <Rodape onCancelar={() => setModal(null)} onConfirmar={async () => {
            await onAtualizarProfissional(funcionario.id, {
              perfil,
              departamentoId: numeroOuNulo(departamentoId),
              cargoId: numeroOuNulo(cargoId),
              gestorId: numeroOuNulo(gestorId),
            });
            setModal(null);
          }} label="Salvar" />
        </View></View>
      </Modal>

      <Modal visible={modal === 'revisao'} transparent animationType="fade" onRequestClose={() => setModal(null)}>
        <View style={styles.overlay}><View style={styles.modal}>
          <Text style={styles.modalTitle}>Orientação para revisão</Text>
          <TextInput style={[styles.input, styles.textarea]} value={motivo} onChangeText={setMotivo}
            multiline maxLength={255} placeholder="Descreva o que precisa ser corrigido" />
          <Rodape danger onCancelar={() => setModal(null)} onConfirmar={() => {
            if (!motivo.trim()) return;
            onReprovar(funcionario.id, motivo.trim());
            setMotivo('');
            setModal(null);
          }} label="Enviar orientação" />
        </View></View>
      </Modal>

      <Modal visible={modal === 'senha'} transparent animationType="fade" onRequestClose={() => setModal(null)}>
        <View style={styles.overlay}><View style={styles.modal}>
          <Text style={styles.modalTitle}>Redefinir senha</Text>
          <TextInput style={styles.input} value={senha} onChangeText={setSenha}
            secureTextEntry placeholder="Nova senha, mínimo de 6 caracteres" />
          <Rodape onCancelar={() => setModal(null)} onConfirmar={async () => {
            if (senha.length < 6) return;
            await onRedefinirSenha(funcionario.id, senha);
            setSenha('');
            setModal(null);
          }} label="Redefinir" />
        </View></View>
      </Modal>

      <Modal visible={modal === 'desligar'} transparent animationType="fade" onRequestClose={() => setModal(null)}>
        <View style={styles.overlay}><View style={styles.modal}>
          <Text style={styles.modalTitle}>Desligar {funcionario.nome}?</Text>
          <Text style={styles.subtitle}>O acesso será encerrado e o histórico será preservado.</Text>
          <TextInput
            style={[styles.input, styles.textarea]}
            value={motivoDesligamento}
            onChangeText={setMotivoDesligamento}
            multiline
            maxLength={255}
            placeholder="Informe o motivo do desligamento"
          />
          <Rodape danger onCancelar={() => setModal(null)} onConfirmar={async () => {
            if (!motivoDesligamento.trim()) return;
            await onDesligar(funcionario.id, motivoDesligamento.trim());
            setMotivoDesligamento('');
            setModal(null);
          }} label="Confirmar desligamento" />
        </View></View>
      </Modal>
    </View>
  );
}

function Seletor({ label, valor, opcoes, onChange }: {
  label: string; valor: string; opcoes: string[][]; onChange: (valor: string) => void;
}) {
  const [aberto, setAberto] = useState(false);
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <Pressable style={styles.selector} onPress={() => setAberto(true)}>
        <Text style={styles.selectorText}>{opcoes.find(([id]) => id === valor)?.[1] ?? 'Não informado'}</Text>
      </Pressable>
      <Modal visible={aberto} transparent animationType="fade" onRequestClose={() => setAberto(false)}>
        <View style={styles.overlay}><View style={styles.options}>
          <Text style={styles.modalTitle}>{label}</Text>
          <ScrollView>
            <Pressable style={styles.option} onPress={() => { onChange(''); setAberto(false); }}>
              <Text style={styles.optionText}>Não informado</Text>
            </Pressable>
            {opcoes.map(([id, texto]) => (
              <Pressable key={id} style={styles.option} onPress={() => { onChange(id); setAberto(false); }}>
                <Text style={styles.optionText}>{texto}</Text>
              </Pressable>
            ))}
          </ScrollView>
        </View></View>
      </Modal>
    </View>
  );
}

function Botao({ label, onPress, danger }: { label: string; onPress: () => void; danger?: boolean }) {
  const acaoSemNegrito = label.startsWith('Editar') || label.startsWith('Remover');
  return (
    <Pressable style={[styles.button, danger && styles.danger]} onPress={onPress}>
      <Text style={[styles.buttonText, acaoSemNegrito && styles.actionTextRegular]}>
        {label}
      </Text>
    </Pressable>
  );
}

function Rodape({ label, onCancelar, onConfirmar, danger }: {
  label: string; onCancelar: () => void; onConfirmar: () => void; danger?: boolean;
}) {
  return (
    <View style={styles.footer}>
      <Pressable style={styles.cancel} onPress={onCancelar}><Text style={styles.cancelText}>Cancelar</Text></Pressable>
      <Pressable style={[styles.confirm, danger && styles.danger]} onPress={onConfirmar}>
        <Text style={styles.buttonText}>{label}</Text>
      </Pressable>
    </View>
  );
}

function numeroOuNulo(valor: string): number | null {
  return valor ? Number(valor) : null;
}

function formatarData(valor: string): string {
  return new Date(valor).toLocaleString('pt-BR');
}

const styles = StyleSheet.create({
  stack: { gap: 14 },
  card: { backgroundColor: '#FFF', borderRadius: 24, borderWidth: 1, borderColor: '#E2E8F0', padding: 20, gap: 14, shadowColor: '#0F172A', shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.05, shadowRadius: 18, elevation: 2 },
  title: { color: '#0F172A', fontSize: responsiveFontSize(17), fontWeight: '900' },
  subtitle: { color: '#64748B', fontSize: responsiveFontSize(12) },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  button: { borderRadius: 16, backgroundColor: '#2563EB', paddingHorizontal: 12, paddingVertical: 10 },
  danger: { backgroundColor: '#E11D48' },
  buttonText: { color: '#FFF', fontSize: responsiveFontSize(11), fontWeight: '800' },
  actionTextRegular: { fontWeight: '400' },
  consentimento: { borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 16, padding: 10, flexDirection: 'row', gap: 8 },
  consentimentoText: { flex: 1, gap: 2 },
  itemTitle: { color: '#0F172A', fontSize: responsiveFontSize(13), fontWeight: '900' },
  link: { color: '#2563EB', fontSize: responsiveFontSize(10) },
  accepted: { color: '#2563EB', fontSize: responsiveFontSize(10), fontWeight: '900' },
  empty: { color: '#64748B', fontSize: responsiveFontSize(13) },
  overlay: { flex: 1, backgroundColor: 'rgba(15,23,42,0.58)', alignItems: 'center', justifyContent: 'center', padding: 20 },
  modal: { width: '100%', maxWidth: 540, backgroundColor: '#FFF', borderRadius: 24, padding: 22, gap: 14 },
  options: { width: '100%', maxWidth: 480, maxHeight: '75%', backgroundColor: '#FFF', borderRadius: 12, padding: 16, gap: 10 },
  modalTitle: { color: '#0F172A', fontSize: responsiveFontSize(18), fontWeight: '900' },
  field: { gap: 6 },
  label: { color: '#475569', fontSize: responsiveFontSize(12), fontWeight: '700' },
  selector: { borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 16, padding: 11 },
  selectorText: { color: '#0F172A', fontSize: responsiveFontSize(13) },
  option: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#E2E8F0', padding: 12 },
  optionText: { color: '#334155', fontSize: responsiveFontSize(13), fontWeight: '700' },
  input: { borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 16, padding: 11, color: '#0F172A' },
  textarea: { minHeight: 90, textAlignVertical: 'top' },
  footer: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8 },
  cancel: { borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 16, paddingHorizontal: 15, paddingVertical: 10 },
  cancelText: { color: '#334155', fontSize: responsiveFontSize(11), fontWeight: '800' },
  confirm: { borderRadius: 16, backgroundColor: '#2563EB', paddingHorizontal: 15, paddingVertical: 10 },
});
