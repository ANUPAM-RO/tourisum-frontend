'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Download, Eye, FileSpreadsheet, FileText, FolderOpen, ImageIcon, Loader2, Search, Trash2, Upload, X } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import IconAction from '@/components/admin/IconAction';
import { useAuth } from '@/context/AuthContext';
import fileService from '@/services/fileService';
import clientService from '@/services/clientService';
import { IMAGE_MAX_MB, oversizeMessage } from '@/lib/uploadLimits';
import { forgetLibraryCache } from '@/components/admin/ImageLibrary';
import { cn } from '@/lib/utils';
import api from '@/lib/api';
import type { Client, ClientFileItem } from '@/types';

const DOCUMENT_MAX_MB = 5;
const DOCUMENT_ACCEPT = '.pdf,.doc,.docx,.xls,.xlsx,.csv,.txt';
const size = (b: number) => (b > 1024 * 1024 ? `${(b / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);
const ownerName = (o: ClientFileItem['owner']) => (o && typeof o === 'object' ? o.companyName || o.name : 'Admin');

function pick(accept: string, multiple = true): Promise<File[]> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = accept;
    input.multiple = multiple;
    input.onchange = () => resolve(Array.from(input.files ?? []));
    input.click();
  });
}

/** Every image and document of the signed-in account; the super admin can pick one client's. */
export default function FilesPage() {
  const { isAdmin } = useAuth();
  const [files, setFiles] = useState<ClientFileItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [kind, setKind] = useState<'all' | 'image' | 'document'>('all');
  const [search, setSearch] = useState('');
  const [client, setClient] = useState('');
  const [clients, setClients] = useState<Client[]>([]);
  const [uploading, setUploading] = useState(false);
  const [preview, setPreview] = useState<ClientFileItem | null>(null);

  useEffect(() => {
    const fromUrl = new URLSearchParams(window.location.search).get('client');
    if (fromUrl) setClient(fromUrl);
    if (isAdmin) clientService.getAll().then((r) => setClients(r.data)).catch(() => {});
  }, [isAdmin]);

  const load = async () => {
    try {
      setFiles((await fileService.list({ search: search.trim() || undefined, client: isAdmin ? client || undefined : undefined })).data);
    } catch {
      toast.error('Failed to load files');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const t = setTimeout(load, 250);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search, client]);

  const shown = useMemo(() => (kind === 'all' ? files : files.filter((f) => f.kind === kind)), [files, kind]);
  const counts = { all: files.length, image: files.filter((f) => f.kind === 'image').length, document: files.filter((f) => f.kind === 'document').length };
  // The super admin uploads into their own library, not into a client's from here.
  const canUpload = !isAdmin || !client || client === 'own';

  const uploadImages = async () => {
    const chosen = await pick('image/*');
    if (!chosen.length) return;
    const tooBig = oversizeMessage(chosen, IMAGE_MAX_MB);
    if (tooBig) { toast.error(tooBig); return; }
    setUploading(true);
    try {
      const fd = new FormData();
      chosen.forEach((f) => fd.append('images', f));
      await api.post('/upload/multiple', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
      forgetLibraryCache();
      toast.success(`${chosen.length} image${chosen.length > 1 ? 's' : ''} uploaded`);
      load();
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Upload failed');
    } finally {
      setUploading(false);
    }
  };

  const uploadDocuments = async () => {
    const chosen = await pick(DOCUMENT_ACCEPT);
    if (!chosen.length) return;
    const tooBig = oversizeMessage(chosen, DOCUMENT_MAX_MB);
    if (tooBig) { toast.error(tooBig); return; }
    setUploading(true);
    try {
      await fileService.uploadDocuments(chosen);
      toast.success(`${chosen.length} document${chosen.length > 1 ? 's' : ''} uploaded`);
      load();
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Upload failed');
    } finally {
      setUploading(false);
    }
  };

  const remove = async (f: ClientFileItem) => {
    const warn = f.kind === 'image' ? '\n\nIf this photo is used in a quotation, it will disappear from that quotation and its PDF.' : '';
    if (!confirm(`Delete "${f.name}"?${warn}`)) return;
    try {
      await fileService.delete(f._id);
      forgetLibraryCache();
      setFiles((list) => list.filter((x) => x._id !== f._id));
      toast.success('Deleted');
    } catch {
      toast.error('Could not delete the file');
    }
  };

  const open = (f: ClientFileItem) => fileService.open(f._id).catch(() => toast.error('Could not open the file'));

  return (
    <div className="space-y-6">
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-blue-600 to-indigo-600 p-6 text-white shadow-sm">
        <FolderOpen className="pointer-events-none absolute -right-6 -top-6 h-36 w-36 text-white/10" />
        <div className="relative flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <h1 className="text-2xl font-bold md:text-3xl">Images & Files</h1>
            <p className="mt-1 text-blue-100">{isAdmin ? 'Files uploaded by you and your clients.' : 'Your photo library and supporting documents. Only you can see them.'}</p>
          </div>
          {canUpload && (
            <div className="flex flex-wrap gap-2">
              <Button className="h-10 rounded-xl bg-white px-4 font-semibold text-blue-700 hover:bg-blue-50" onClick={uploadImages} disabled={uploading}>
                {uploading ? <Loader2 className="h-4 w-4 mr-1.5 animate-spin" /> : <ImageIcon className="h-4 w-4 mr-1.5" />}Upload images
              </Button>
              <Button className="h-10 rounded-xl bg-white/15 px-4 font-semibold text-white hover:bg-white/25" onClick={uploadDocuments} disabled={uploading}>
                <Upload className="h-4 w-4 mr-1.5" />Upload documents
              </Button>
            </div>
          )}
        </div>
      </div>

      <div className="flex flex-col gap-3 rounded-2xl border border-gray-200/80 bg-white p-3 shadow-sm lg:flex-row lg:items-center dark:border-gray-700 dark:bg-gray-800">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
          <Input placeholder="Search by file name…" value={search} onChange={(e) => setSearch(e.target.value)} className="h-10 rounded-xl bg-white pl-9 pr-9 dark:bg-gray-900" />
          {search && <button type="button" onClick={() => setSearch('')} className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1 text-gray-400 hover:text-gray-700" aria-label="Clear search"><X className="h-4 w-4" /></button>}
        </div>
        {isAdmin && (
          <select value={client} onChange={(e) => setClient(e.target.value)} className="h-10 rounded-xl border border-input bg-white px-3 text-sm lg:w-56 dark:bg-gray-900" aria-label="Client">
            <option value="">All clients</option>
            <option value="own">My own (admin)</option>
            {clients.map((c) => <option key={c._id} value={c._id}>{c.companyName}</option>)}
          </select>
        )}
        <div className="flex gap-1 rounded-xl bg-gray-100 p-1 dark:bg-gray-900">
          {([['all', 'All'], ['image', 'Images'], ['document', 'Documents']] as const).map(([k, label]) => (
            <button key={k} type="button" onClick={() => setKind(k)}
              className={cn('inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition', kind === k ? 'bg-white text-gray-900 shadow-sm dark:bg-gray-700 dark:text-white' : 'text-gray-500 hover:text-gray-800')}>
              {label}<span className="rounded-full bg-gray-200 px-1.5 text-[11px] text-gray-500 dark:bg-gray-800">{counts[k]}</span>
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="flex justify-center py-20"><Loader2 className="h-8 w-8 animate-spin text-blue-600" /></div>
      ) : shown.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-2xl border-2 border-dashed border-gray-200 bg-white py-16 text-center dark:border-gray-700 dark:bg-gray-800">
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-50 text-blue-600 dark:bg-blue-950/50"><FolderOpen className="h-7 w-7" /></span>
          <p className="font-semibold">{search ? 'No files match' : 'No files yet'}</p>
          <p className="max-w-sm text-sm text-gray-500">Photos you upload in a quotation appear here too, ready to reuse in your next quotation.</p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
          {shown.map((f) => (
            <div key={f._id} className="group overflow-hidden rounded-2xl border border-gray-200/80 bg-white shadow-sm transition hover:shadow-md dark:border-gray-700 dark:bg-gray-800">
              <button type="button" onClick={() => (f.kind === 'image' ? setPreview(f) : open(f))} className="relative block aspect-[4/3] w-full overflow-hidden bg-gray-50 dark:bg-gray-900">
                {f.kind === 'image' && f.url
                  ? <img src={f.url} alt={f.name} loading="lazy" className="h-full w-full object-cover transition duration-500 group-hover:scale-105" />
                  : (
                    <span className="flex h-full flex-col items-center justify-center gap-2 text-gray-400">
                      {/\.(xlsx?|csv)$/i.test(f.name) ? <FileSpreadsheet className="h-12 w-12 text-emerald-500" /> : <FileText className={cn('h-12 w-12', /\.pdf$/i.test(f.name) ? 'text-rose-500' : 'text-blue-500')} />}
                      <span className="rounded bg-gray-200 px-2 py-0.5 text-[11px] font-bold uppercase text-gray-600 dark:bg-gray-700 dark:text-gray-300">{f.name.split('.').pop()}</span>
                    </span>
                  )}
              </button>
              <div className="space-y-1 p-3">
                <p className="truncate text-sm font-medium" title={f.name}>{f.name || 'Untitled'}</p>
                <p className="truncate text-xs text-gray-500">
                  {size(f.bytes)} · {new Date(f.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                  {isAdmin && ` · ${ownerName(f.owner)}`}
                </p>
                {f.quotation && (
                  <Link href={`/admin/quotations/${f.quotation._id}`} className="block truncate text-xs text-blue-600 hover:underline">
                    {f.quotation.quoteNumber} · {f.quotation.title}
                  </Link>
                )}
                <div className="flex justify-end gap-0.5 pt-1">
                  {f.kind === 'image' && <IconAction label="Preview" onClick={() => setPreview(f)}><Eye /></IconAction>}
                  <IconAction label={f.kind === 'image' ? 'Open full size' : 'Download'} onClick={() => open(f)}><Download /></IconAction>
                  <IconAction label="Delete" danger onClick={() => remove(f)}><Trash2 /></IconAction>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <Dialog open={!!preview} onOpenChange={(o) => !o && setPreview(null)}>
        <DialogContent className="max-w-[min(64rem,calc(100%-2rem))] gap-0 overflow-hidden p-0">
          <DialogTitle className="truncate border-b px-5 py-3 pr-12 text-base dark:border-gray-700">{preview?.name}</DialogTitle>
          {preview?.url && <img src={preview.url} alt={preview.name} className="max-h-[80vh] w-full bg-gray-900 object-contain" />}
        </DialogContent>
      </Dialog>
    </div>
  );
}
