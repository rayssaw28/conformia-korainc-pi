import { useState } from 'react';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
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

import { login } from '@/api/auth';
import { ApiError } from '@/api/types';

export default function LoginScreen() {
  const { width } = useWindowDimensions();
  const [email, setEmail] = useState('admin@korainc.com.br');
  const [senha, setSenha] = useState('Admin@123');
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const layoutAmplo = width >= 860;

  async function entrar() {
    setErro(null);
    setCarregando(true);
    try {
      await login(email.trim(), senha);
      router.replace('/home');
    } catch (e) {
      if (isAxiosError(e)) {
        const data = e.response?.data as ApiError | undefined;
        setErro(data?.message ?? 'Não foi possível conectar ao servidor. Confira o IP/Wi-Fi.');
      } else if (e instanceof Error) {
        setErro(`Erro inesperado: ${e.message}`);
      } else {
        setErro(`Erro inesperado: ${String(e)}`);
      }
    } finally {
      setCarregando(false);
    }
  }

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        style={styles.keyboard}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.container}
          keyboardShouldPersistTaps="handled"
        >
          <View style={[styles.shell, layoutAmplo && styles.shellAmplo]}>
            <View style={[styles.hero, layoutAmplo && styles.heroAmplo]}>
              <View style={styles.heroGlowUm} />
              <View style={styles.heroGlowDois} />

              <View style={styles.brand}>
                <View style={styles.logoMark}>
                  <Image
                    source={require('../../assets/images/logo-conformia.png')}
                    style={styles.logoMarkImage}
                    resizeMode="contain"
                    accessibilityLabel="Logo da Conformia"
                  />
                </View>
                <Text style={styles.logo}>Conformia</Text>
              </View>

              <View style={styles.heroConteudo}>
                <View style={styles.heroTag}>
                  <View style={styles.heroTagDot} />
                  <Text style={styles.heroTagTexto}>GESTÃO DE PESSOAS</Text>
                </View>
                <Text style={[styles.heroTitulo, !layoutAmplo && styles.heroTituloCompacto]}>
                  Seu RH mais humano, simples e conectado.
                </Text>
                <Text style={styles.heroSubtitulo}>
                  Centralize documentos, jornada, benefícios e desenvolvimento em uma experiência
                  clara para toda a empresa.
                </Text>
              </View>

              <View style={[styles.recursos, !layoutAmplo && styles.recursosCompactos]}>
                <Recurso simbolo="01" titulo="Tudo em um lugar" texto="Rotinas essenciais sem complicação." />
                <Recurso simbolo="02" titulo="Dados protegidos" texto="Acesso seguro e organizado." />
                <Recurso simbolo="03" titulo="Feito para pessoas" texto="Experiência intuitiva em qualquer tela." />
              </View>
            </View>

            <View style={[styles.loginArea, layoutAmplo && styles.loginAreaAmpla]}>
              <View style={styles.card}>
                <View style={styles.cardCabecalho}>
                  <Text style={styles.cardKicker}>BEM-VINDO DE VOLTA</Text>
                  <Text style={styles.cardTitulo}>Acesse sua conta</Text>
                  <Text style={styles.cardSubtitulo}>
                    Entre com suas credenciais para continuar no portal.
                  </Text>
                </View>

                <View style={styles.campo}>
                  <Text style={styles.label}>E-mail corporativo</Text>
                  <TextInput
                    style={styles.input}
                    value={email}
                    onChangeText={setEmail}
                    autoCapitalize="none"
                    autoCorrect={false}
                    keyboardType="email-address"
                    placeholder="seu@email.com"
                    placeholderTextColor="#94A3B8"
                    accessibilityLabel="E-mail corporativo"
                  />
                </View>

                <View style={styles.campo}>
                  <Text style={styles.label}>Senha</Text>
                  <TextInput
                    style={styles.input}
                    value={senha}
                    onChangeText={setSenha}
                    secureTextEntry
                    placeholder="Digite sua senha"
                    placeholderTextColor="#94A3B8"
                    accessibilityLabel="Senha"
                    onSubmitEditing={entrar}
                  />
                </View>

                {erro ? (
                  <View style={styles.erro}>
                    <Text style={styles.erroTexto}>{erro}</Text>
                  </View>
                ) : null}

                <Pressable
                  style={({ pressed }) => [
                    styles.botao,
                    (carregando || pressed) && styles.botaoPressionado,
                  ]}
                  onPress={entrar}
                  disabled={carregando}
                  accessibilityRole="button"
                >
                  {carregando ? (
                    <ActivityIndicator color="#FFFFFF" />
                  ) : (
                    <Text style={styles.botaoTexto}>Entrar no portal</Text>
                  )}
                </Pressable>

                <Text style={styles.rodape}>Ambiente seguro e protegido pela Conformia.</Text>
              </View>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function Recurso({
  simbolo,
  titulo,
  texto,
}: {
  simbolo: string;
  titulo: string;
  texto: string;
}) {
  return (
    <View style={styles.recurso}>
      <View style={styles.recursoIcone}>
        <Text style={styles.recursoIconeTexto}>{simbolo}</Text>
      </View>
      <View style={styles.recursoTexto}>
        <Text style={styles.recursoTitulo}>{titulo}</Text>
        <Text style={styles.recursoDescricao}>{texto}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: '#F1F5F9',
  },
  keyboard: {
    flex: 1,
  },
  container: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 16,
  },
  shell: {
    width: '100%',
    maxWidth: 1180,
    alignSelf: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 28,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 20 },
    shadowOpacity: 0.12,
    shadowRadius: 40,
    elevation: 8,
  },
  shellAmplo: {
    minHeight: 690,
    flexDirection: 'row',
  },
  hero: {
    position: 'relative',
    overflow: 'hidden',
    backgroundColor: '#0F172A',
    padding: 28,
    gap: 30,
  },
  heroAmplo: {
    flex: 1.08,
    padding: 52,
    justifyContent: 'space-between',
  },
  heroGlowUm: {
    position: 'absolute',
    width: 320,
    height: 320,
    borderRadius: 160,
    backgroundColor: '#2563EB',
    opacity: 0.22,
    top: -170,
    right: -100,
  },
  heroGlowDois: {
    position: 'absolute',
    width: 260,
    height: 260,
    borderRadius: 130,
    backgroundColor: '#10B981',
    opacity: 0.14,
    bottom: -170,
    left: -60,
  },
  brand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    zIndex: 1,
  },
  logoMark: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: '#2563EB',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.25,
    shadowRadius: 15,
    elevation: 4,
  },
  logoMarkImage: {
    width: 30,
    height: 30,
  },
  logo: {
    fontSize: 24,
    fontWeight: '900',
    color: '#FFFFFF',
    letterSpacing: -0.7,
  },
  heroConteudo: {
    maxWidth: 520,
    gap: 16,
    zIndex: 1,
  },
  heroTag: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  heroTagDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: '#34D399',
  },
  heroTagTexto: {
    color: '#BFDBFE',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 1.1,
  },
  heroTitulo: {
    color: '#FFFFFF',
    fontSize: 42,
    lineHeight: 48,
    fontWeight: '900',
    letterSpacing: -1.8,
  },
  heroTituloCompacto: {
    fontSize: 30,
    lineHeight: 36,
    letterSpacing: -1,
  },
  heroSubtitulo: {
    color: '#CBD5E1',
    fontSize: 15,
    lineHeight: 24,
    fontWeight: '500',
  },
  recursos: {
    gap: 14,
    zIndex: 1,
  },
  recursosCompactos: {
    display: 'none',
  },
  recurso: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  recursoIcone: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.09)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  recursoIconeTexto: {
    color: '#93C5FD',
    fontSize: 11,
    fontWeight: '900',
  },
  recursoTexto: {
    flex: 1,
    gap: 2,
  },
  recursoTitulo: {
    color: '#F8FAFC',
    fontSize: 13,
    fontWeight: '800',
  },
  recursoDescricao: {
    color: '#94A3B8',
    fontSize: 11,
    lineHeight: 16,
  },
  loginArea: {
    padding: 24,
    backgroundColor: '#FFFFFF',
  },
  loginAreaAmpla: {
    flex: 0.92,
    justifyContent: 'center',
    padding: 58,
  },
  card: {
    width: '100%',
    maxWidth: 420,
    alignSelf: 'center',
    gap: 20,
  },
  cardCabecalho: {
    gap: 8,
    marginBottom: 6,
  },
  cardKicker: {
    color: '#2563EB',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 1.2,
  },
  cardTitulo: {
    color: '#0F172A',
    fontSize: 29,
    lineHeight: 35,
    fontWeight: '900',
    letterSpacing: -0.8,
  },
  cardSubtitulo: {
    color: '#64748B',
    fontSize: 14,
    lineHeight: 21,
  },
  campo: {
    gap: 8,
  },
  label: {
    fontSize: 12,
    color: '#334155',
    fontWeight: '800',
  },
  input: {
    minHeight: 52,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 14,
    paddingHorizontal: 15,
    paddingVertical: 13,
    fontSize: 15,
    color: '#0F172A',
    backgroundColor: '#F8FAFC',
  },
  erro: {
    backgroundColor: '#FFF1F2',
    borderWidth: 1,
    borderColor: '#FECDD3',
    borderRadius: 14,
    padding: 12,
  },
  erroTexto: {
    color: '#BE123C',
    fontSize: 12,
    lineHeight: 18,
    fontWeight: '700',
  },
  botao: {
    minHeight: 52,
    backgroundColor: '#2563EB',
    borderRadius: 14,
    paddingVertical: 15,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#2563EB',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.24,
    shadowRadius: 18,
    elevation: 4,
  },
  botaoPressionado: {
    opacity: 0.82,
    transform: [{ scale: 0.99 }],
  },
  botaoTexto: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '900',
  },
  rodape: {
    color: '#94A3B8',
    fontSize: 10,
    textAlign: 'center',
    marginTop: 4,
  },
});
