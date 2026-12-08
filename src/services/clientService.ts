import api from '@/lib/api';
import type { ApiResponse, Client, ClientAccess, ClientBrand, ClientInput, ClientStatus } from '@/types';

/** Super admin: client accounts. The /me calls are for a signed-in client. */
export const clientService = {
  getAll: async (params?: { search?: string; status?: ClientStatus | 'all'; access?: ClientAccess | 'all' }) => {
    const clean = Object.fromEntries(Object.entries(params ?? {}).filter(([, v]) => v && v !== 'all'));
    return (await api.get<ApiResponse<Client[]>>('/clients', { params: clean })).data;
  },
  get: async (id: string) => (await api.get<ApiResponse<Client>>(`/clients/${id}`)).data,
  create: async (data: ClientInput) => (await api.post<ApiResponse<Client>>('/clients', data)).data,
  update: async (id: string, data: ClientInput) => (await api.put<ApiResponse<Client>>(`/clients/${id}`, data)).data,
  setStatus: async (id: string, status: ClientStatus) => (await api.patch<ApiResponse<Client>>(`/clients/${id}/status`, { status })).data,
  resetPassword: async (id: string, password: string) => (await api.post<ApiResponse<null>>(`/clients/${id}/reset-password`, { password })).data,
  delete: async (id: string) => (await api.delete<ApiResponse<null>>(`/clients/${id}`)).data,

  me: async () => (await api.get<ApiResponse<Client>>('/clients/me')).data,
  updateMyBrand: async (brand: Partial<ClientBrand>) => (await api.put<ApiResponse<Client>>('/clients/me/brand', brand)).data,
};

export default clientService;
