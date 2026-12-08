import api from '@/lib/api';
import { ApiResponse, Quotation, QuotationInput, QuotationStatus, SiteSettings } from '@/types';

export const quotationService = {
  /** client (super admin only): a client id, or 'own'. from / to: created date, YYYY-MM-DD. */
  getAll: async (params?: { status?: QuotationStatus | 'all'; search?: string; client?: string; from?: string; to?: string }) => {
    const clean = Object.fromEntries(Object.entries(params ?? {}).filter(([, v]) => v && v !== 'all'));
    const response = await api.get<ApiResponse<Quotation[]>>('/quotations', { params: clean });
    return response.data;
  },

  get: async (id: string) => {
    const response = await api.get<ApiResponse<Quotation>>(`/quotations/${id}`);
    return response.data;
  },

  /** Public: the quotation behind a share link, with the branding it prints with. */
  getShared: async (token: string) => {
    const response = await api.get<ApiResponse<{ quotation: Quotation; settings: SiteSettings }>>(`/quotations/share/${token}`);
    return response.data;
  },

  create: async (data: QuotationInput) => {
    const response = await api.post<ApiResponse<Quotation>>('/quotations', data);
    return response.data;
  },

  update: async (id: string, data: Partial<QuotationInput>) => {
    const response = await api.put<ApiResponse<Quotation>>(`/quotations/${id}`, data);
    return response.data;
  },

  duplicate: async (id: string) => {
    const response = await api.post<ApiResponse<Quotation>>(`/quotations/${id}/duplicate`);
    return response.data;
  },

  delete: async (id: string) => {
    const response = await api.delete<ApiResponse<null>>(`/quotations/${id}`);
    return response.data;
  },
};

/** Customer-facing link to the quotation page. */
export const quotationLink = (token: string) =>
  `${typeof window !== 'undefined' ? window.location.origin : ''}/quotation/${token}`;

export default quotationService;
