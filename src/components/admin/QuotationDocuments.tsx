'use client';

import { useEffect, useState, type DragEvent } from 'react';
import { Download, FileSpreadsheet, FileText, Loader2, Trash2, Upload } from 'lucide-react';
import { toast } from 'sonner';
import IconAction from '@/components/admin/IconAction';
import fileService from '@/services/fileService';
import { oversizeMessage } from '@/lib/uploadLimits';
import { cn } from '@/lib/utils';
import type { ClientFileItem } from '@/types';

const DOCUMENT_MAX_MB = 5;
const ACCEPT = '.pdf,.doc,.docx,.xls,.xlsx,.csv,.txt';
const ALLOWED = /\.(pdf|docx?|xlsx?|csv|txt)$/i;
const size = (b: number) => (b > 1024 * 1024 ? `${(b / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);

/** Private documents attached to one quotation: upload (or drop), download and delete. */
export default function QuotationDocuments({ quotationId }: { quotationId: string }) {
  const [docs, setDocs] = useState<ClientFileItem[] | null>(null);
  const [uploading, setUploading] = useState(false);
  const [over, setOver] = useState(false);

  useEffect(() => {
    fileService.list({ kind: 'document', quotation: quotationId })
      .then((r) => setDocs(r.data))
      .catch(() => { setDocs([]); toast.error('Could not load documents'); });
  }, [quotationId]);

  const upload = async (files: File[]) => {
    if (!files.length) return;
    const wrong = files.filter((f) => !ALLOWED.test(f.name));
    if (wrong.length) { toast.error(`Not allowed: ${wrong.map((f) => f.name).join(', ')}. Use PDF, Word, Excel, CSV or text files.`); return; }
    const tooBig = oversizeMessage(files, DOCUMENT_MAX_MB);
    if (tooBig) { toast.error(tooBig); return; }
    setUploading(true);
    try {
      const res = await fileService.uploadDocuments(files, quotationId);
      setDocs((d) => [...res.data, ...(d ?? [])]);
      toast.success(`${files.length} document${files.length > 1 ? 's' : ''} attached`);
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Upload failed');
    } finally {
      setUploading(false);
    }
  };

  const pick = () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = ACCEPT;
    input.multiple = true;
    input.onchange = () => upload(Array.from(input.files ?? []));
    input.click();
  };

  const remove = async (d: ClientFileItem) => {
    if (!confirm(`Delete "${d.name}"?`)) return;
    try {
      await fileService.delete(d._id);
      setDocs((list) => (list ?? []).filter((x) => x._id !== d._id));
    } catch {
      toast.error('Could not delete the document');
    }
  };

  const onDrop = (e: DragEvent) => { e.preventDefault(); setOver(false); upload(Array.from(e.dataTransfer.files)); };

  return (
    <div className="space-y-4">
      <button
        type="button"
        onClick={pick}
        disabled={uploading}
        onDragOver={(e) => { e.preventDefault(); setOver(true); }}
        onDragLeave={() => setOver(false)}
        onDrop={onDrop}
        className={cn('flex w-full flex-col items-center gap-2 rounded-xl border-2 border-dashed py-8 text-center transition',
          over ? 'border-blue-500 bg-blue-50 dark:bg-blue-950/40' : 'border-gray-200 hover:border-blue-300 hover:bg-blue-50/40 dark:border-gray-700')}
      >
        {uploading ? <Loader2 className="h-7 w-7 animate-spin text-blue-600" /> : <Upload className="h-7 w-7 text-gray-400" />}
        <span className="font-medium">{uploading ? 'Uploading…' : 'Drop files here or click to upload'}</span>
        <span className="text-xs text-gray-500">PDF, Word, Excel, CSV or text · max {DOCUMENT_MAX_MB} MB each</span>
      </button>

      {docs === null ? (
        <div className="flex justify-center py-6"><Loader2 className="h-6 w-6 animate-spin text-blue-600" /></div>
      ) : docs.length === 0 ? (
        <p className="text-center text-sm text-gray-500">No documents attached yet.</p>
      ) : (
        <ul className="divide-y divide-gray-100 rounded-xl border border-gray-200 dark:divide-gray-700 dark:border-gray-700">
          {docs.map((d) => (
            <li key={d._id} className="flex items-center gap-3 px-4 py-3">
              {/\.(xlsx?|csv)$/i.test(d.name) ? <FileSpreadsheet className="h-8 w-8 shrink-0 text-emerald-500" /> : <FileText className={cn('h-8 w-8 shrink-0', /\.pdf$/i.test(d.name) ? 'text-rose-500' : 'text-blue-500')} />}
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium">{d.name}</span>
                <span className="block text-xs text-gray-500">{size(d.bytes)} · {new Date(d.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</span>
              </span>
              <IconAction label="Download" onClick={() => fileService.open(d._id).catch(() => toast.error('Could not open the file'))}><Download /></IconAction>
              <IconAction label="Delete" danger onClick={() => remove(d)}><Trash2 /></IconAction>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
