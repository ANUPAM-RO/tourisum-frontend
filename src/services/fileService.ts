import api from '@/lib/api';
import type { ApiResponse, ClientFileItem } from '@/types';

/** The signed-in account's images and documents (a client: only their own). */
export const fileService = {
  list: async (params?: { kind?: 'image' | 'document'; quotation?: string; search?: string; client?: string }) => {
    const clean = Object.fromEntries(Object.entries(params ?? {}).filter(([, v]) => v));
    return (await api.get<ApiResponse<ClientFileItem[]>>('/upload/files', { params: clean })).data;
  },
  uploadDocuments: async (files: File[], quotation?: string) => {
    const fd = new FormData();
    files.forEach((f) => fd.append('files', f));
    return (await api.post<ApiResponse<ClientFileItem[]>>('/upload/documents', fd, {
      headers: { 'Content-Type': 'multipart/form-data' },
      params: quotation ? { quotation } : undefined,
    })).data;
  },
  /**
   * Opens a file through a short-lived signed link. The tab opens straight from the click
   * (browsers block tabs opened after a request) and is pointed at the link when it arrives.
   */
  open: async (id: string) => {
    const tab = window.open('about:blank', '_blank');
    try {
      const res = (await api.get<ApiResponse<{ url: string; name: string }>>(`/upload/files/${id}/download`)).data;
      if (tab) {
        tab.opener = null;
        tab.location.href = res.data.url;
      } else {
        window.location.href = res.data.url;
      }
    } catch (error) {
      tab?.close();
      throw error;
    }
  },
  delete: async (id: string) => (await api.delete<ApiResponse<null>>(`/upload/files/${id}`)).data,
};

export default fileService;
