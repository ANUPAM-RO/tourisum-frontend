'use client';

import { useEffect, useMemo, useState } from 'react';
import { Check, FileText, ImageOff, Images, Loader2, Search } from 'lucide-react';
import { toast } from 'sonner';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import api from '@/lib/api';
import { useAuth } from '@/context/AuthContext';

/** A photo that can be picked again: one already used in a quotation, or any upload. */
interface LibraryImage {
  url: string;
  /** What it shows, e.g. the hotel name or the trip title. */
  label: string;
  /** Where it was used (Cover, Hotel, Day…) or the upload date. */
  detail: string;
  /** Which quotation used it, when it came from one. */
  quote?: string;
}

type Source = 'quotations' | 'uploads';

/**
 * Loaded once per page and shared by every picker, so opening the library on another
 * field is instant. Cleared after an upload so new photos show up.
 */
let quotationImagesCache: LibraryImage[] | null = null;
let uploadsCache: { images: LibraryImage[]; nextCursor: string | null } | null = null;
/** Whose photos the caches hold: another login in the same tab must never see them. */
let cacheAccount: string | null = null;

function resetCacheOnAccountChange(account: string | null) {
  if (cacheAccount !== account) {
    cacheAccount = account;
    uploadsCache = null;
    quotationImagesCache = null;
  }
}

/** Call after uploading or saving, so the next time the library opens it shows the new photos. */
export function forgetLibraryCache() {
  uploadsCache = null;
  quotationImagesCache = null;
}

async function loadQuotationImages(): Promise<LibraryImage[]> {
  if (quotationImagesCache) return quotationImagesCache;
  const res = await api.get('/quotations/images');
  quotationImagesCache = (res.data.data as { url: string; label: string; source: string; quoteNumber: string; quoteTitle: string }[]).map((img) => ({
    url: img.url,
    label: img.label || img.quoteTitle,
    detail: img.source,
    quote: `${img.quoteNumber} · ${img.quoteTitle}`,
  }));
  return quotationImagesCache;
}

async function loadUploads(cursor?: string | null) {
  const res = await api.get('/upload/library', { params: cursor ? { cursor } : undefined });
  const data = res.data.data as { images: { url: string; publicId: string; bytes: number; createdAt: string }[]; nextCursor: string | null };
  return {
    images: data.images.map((img) => ({
      url: img.url,
      label: img.publicId.split('/').pop() ?? img.publicId,
      detail: `${new Date(img.createdAt).toLocaleDateString()} · ${(img.bytes / 1024 / 1024).toFixed(1)} MB`,
    })),
    nextCursor: data.nextCursor,
  };
}

/**
 * Pick photos that are already uploaded instead of uploading the same file again.
 * With max > 1 several can be ticked; with max 1 a click picks the photo straight away.
 */
export function ImageLibraryDialog({
  open,
  onOpenChange,
  onPick,
  max = 1,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onPick: (urls: string[]) => void;
  max?: number;
}) {
  const { user } = useAuth();
  resetCacheOnAccountChange(user?._id ?? null);
  const [source, setSource] = useState<Source>('quotations');
  const [quoteImages, setQuoteImages] = useState<LibraryImage[] | null>(quotationImagesCache);
  const [uploads, setUploads] = useState(uploadsCache);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [query, setQuery] = useState('');
  const [picked, setPicked] = useState<string[]>([]);

  useEffect(() => {
    if (!open) return;
    setPicked([]);
    setQuery('');
    setQuoteImages(quotationImagesCache);
    setUploads(uploadsCache);
  }, [open, user?._id]);

  useEffect(() => {
    if (!open) return;
    const needs = source === 'quotations' ? !quoteImages : !uploads;
    if (!needs) return;
    setLoading(true);
    const job = source === 'quotations'
      ? loadQuotationImages().then(setQuoteImages)
      : loadUploads().then((r) => { uploadsCache = r; setUploads(r); });
    job
      .catch((error: any) => toast.error(error.response?.data?.message || 'Could not load the image library'))
      .finally(() => setLoading(false));
  }, [open, source, quoteImages, uploads]);

  const loadMore = async () => {
    if (!uploads?.nextCursor) return;
    setLoadingMore(true);
    try {
      const more = await loadUploads(uploads.nextCursor);
      const next = { images: [...uploads.images, ...more.images], nextCursor: more.nextCursor };
      uploadsCache = next;
      setUploads(next);
    } catch {
      toast.error('Could not load more images');
    } finally {
      setLoadingMore(false);
    }
  };

  const all = source === 'quotations' ? quoteImages : uploads?.images;
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!all || !q) return all ?? [];
    return all.filter((img) => `${img.label} ${img.detail} ${img.quote ?? ''}`.toLowerCase().includes(q));
  }, [all, query]);

  const choose = (url: string) => {
    if (max === 1) {
      onPick([url]);
      onOpenChange(false);
      return;
    }
    setPicked((p) => (p.includes(url) ? p.filter((u) => u !== url) : p.length >= max ? p : [...p, url]));
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[min(64rem,calc(100%-2rem))] p-0 gap-0 overflow-hidden">
        <DialogHeader className="p-5 pb-4 border-b dark:border-gray-700">
          <DialogTitle className="flex items-center gap-2 text-lg"><Images className="h-5 w-5 text-blue-600" />Image library</DialogTitle>
          <DialogDescription>
            Reuse a photo you have already uploaded — no need to upload it again.
            {max > 1 && ` Select up to ${max}.`}
          </DialogDescription>
          <div className="flex flex-col sm:flex-row gap-2 pt-2">
            <div className="inline-flex rounded-lg bg-gray-100 dark:bg-gray-800 p-1 text-sm">
              {([['quotations', 'Used in quotations'], ['uploads', 'All uploads']] as const).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setSource(key)}
                  className={`rounded-md px-3 py-1.5 font-medium transition ${source === key ? 'bg-white dark:bg-gray-700 shadow-sm text-gray-900 dark:text-white' : 'text-gray-500 hover:text-gray-800 dark:hover:text-gray-200'}`}
                >
                  {label}
                </button>
              ))}
            </div>
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
              <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={source === 'quotations' ? 'Search hotel, place, trip or quote no.' : 'Search file name'} className="pl-9" />
            </div>
          </div>
        </DialogHeader>

        <div className="max-h-[60vh] min-h-[16rem] overflow-y-auto p-5">
          {loading ? (
            <div className="flex h-56 items-center justify-center"><Loader2 className="h-7 w-7 animate-spin text-blue-600" /></div>
          ) : shown.length === 0 ? (
            <div className="flex h-56 flex-col items-center justify-center gap-2 text-center text-gray-500">
              <ImageOff className="h-8 w-8 text-gray-300" />
              <p className="font-medium">{query ? 'No photos match your search' : source === 'quotations' ? 'No photos used in quotations yet' : 'No uploads yet'}</p>
              {!query && source === 'quotations' && <button type="button" className="text-sm text-blue-600 hover:underline" onClick={() => setSource('uploads')}>Browse all uploads</button>}
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
                {shown.map((img) => {
                  const n = picked.indexOf(img.url);
                  return (
                    <button
                      key={img.url}
                      type="button"
                      onClick={() => choose(img.url)}
                      className={`group relative overflow-hidden rounded-xl border-2 bg-gray-50 text-left transition dark:bg-gray-800 ${n >= 0 ? 'border-blue-600 ring-2 ring-blue-600/30' : 'border-transparent hover:border-blue-300'}`}
                      title={img.quote ? `${img.label} — ${img.quote}` : img.label}
                    >
                      <div className="aspect-[4/3] overflow-hidden">
                        <img src={img.url} alt={img.label} loading="lazy" className="h-full w-full object-cover transition duration-300 group-hover:scale-105" />
                      </div>
                      <div className="px-2 py-1.5">
                        <p className="truncate text-xs font-medium text-gray-800 dark:text-gray-100">{img.label}</p>
                        <p className="truncate text-[11px] text-gray-500">
                          {img.quote ? <><FileText className="mr-0.5 inline h-3 w-3 -mt-0.5" />{img.detail} · {img.quote}</> : img.detail}
                        </p>
                      </div>
                      {n >= 0 && (
                        <span className="absolute right-2 top-2 flex h-6 w-6 items-center justify-center rounded-full bg-blue-600 text-xs font-bold text-white shadow">
                          {max > 1 ? n + 1 : <Check className="h-4 w-4" />}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
              {source === 'uploads' && uploads?.nextCursor && !query && (
                <div className="mt-4 flex justify-center">
                  <Button type="button" variant="outline" onClick={loadMore} disabled={loadingMore}>
                    {loadingMore && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}Load more
                  </Button>
                </div>
              )}
            </>
          )}
        </div>

        {max > 1 && (
          <DialogFooter className="m-0 px-5 py-3 sm:items-center">
            <p className="mr-auto text-sm text-gray-500">{picked.length} of {max} selected</p>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="button" disabled={!picked.length} onClick={() => { onPick(picked); onOpenChange(false); }}>
              Add {picked.length || ''} photo{picked.length === 1 ? '' : 's'}
            </Button>
          </DialogFooter>
        )}
      </DialogContent>
    </Dialog>
  );
}
