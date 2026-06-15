import { api, saveToken, clearToken } from '@/api/client';
import { LoginResponse } from '@/api/types';

export async function login(email: string, senha: string): Promise<LoginResponse> {
  const { data } = await api.post<LoginResponse>('/auth/login', { email, senha });
  await saveToken(data.token);
  return data;
}

export async function logout(): Promise<void> {
  await clearToken();
}
