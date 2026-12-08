import api from '@/lib/api';
import type { ActivityEntry, ApiResponse, QuotationDashboard, SiteSettings } from '@/types';

/** Figures for the signed-in client; the super admin may pass a client id (or 'own'). */
export const dashboardService = {
  quotations: async (client?: string) =>
    (await api.get<ApiResponse<QuotationDashboard>>('/dashboard/quotations', { params: client ? { client } : undefined })).data,
  activity: async (params?: { client?: string; page?: number }) =>
    (await api.get<ApiResponse<ActivityEntry[]> & { pagination: { total: number; page: number; pages: number } }>('/dashboard/activity', { params })).data,
  /** Settings a quotation previews with: the owning client's branding over the site's. */
  branding: async (quotationId?: string) =>
    (await api.get<ApiResponse<SiteSettings>>('/dashboard/branding', { params: quotationId ? { quotation: quotationId } : undefined })).data,
};

export default dashboardService;
