'use client';

import { createContext, useContext, useState, type DragEvent } from 'react';
import { ImagePlus, Images, Link2, Loader2, Upload, X } from 'lucide-react';
import { toast } from 'sonner';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import api from '@/lib/api';
import { COVER_IMAGE_MAX_MB, IMAGE_MAX_MB, oversizeMessage } from '@/lib/uploadLimits';
import { forgetLibraryCache, ImageLibraryDialog } from '@/components/admin/ImageLibrary';

/**
 * The quotation the image fields below belong to: uploads are attached to it and stored in its
 * owner's library. Unset outside the quotation editor.
 */
export const UploadQuotationContext = createContext<string | undefined>(undefined);

/**
 * Uploads images and resolves to their URLs. Files over maxMb are refused before upload;
 * large (cover-size) photos go to the 5 MB route.
 */
async function uploadFiles(files: File[], maxMb: number, quotation?: string): Promise<string[]> {
  const images = files.filter((f) => f.type.startsWith('image/'));
  if (!images.length) throw new Error('Please choose an image file (JPG, PNG or WEBP).');
  const tooBig = oversizeMessage(images, maxMb);
  if (tooBig) throw new Error(tooBig);
  const fd = new FormData();
  if (maxMb > IMAGE_MAX_MB) {
    fd.append('image', images[0]);
    const res = await api.post('/upload/cover', fd, { headers: { 'Content-Type': 'multipart/form-data' }, params: quotation ? { quotation } : undefined });
    return [res.data.data.url as string];
  }
  images.forEach((f) => fd.append('images', f));
  const res = await api.post('/upload/multiple', fd, { headers: { 'Content-Type': 'multipart/form-data' }, params: quotation ? { quotation } : undefined });
  return (res.data.data as { url: string }[]).map((img) => img.url);
}

/** Opens the file picker; resolves to the chosen files (empty if cancelled). */
function pickFiles(multiple: boolean): Promise<File[]> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.multiple = multiple;
    input.onchange = () => resolve(Array.from(input.files ?? []));
    input.click();
  });
}

function useUploader(maxMb: number) {
  const quotation = useContext(UploadQuotationContext);
  const [uploading, setUploading] = useState(false);
  const send = async (files: File[]) => {
    if (!files.length) return [];
    setUploading(true);
    try {
      const urls = await uploadFiles(files, maxMb, quotation);
      forgetLibraryCache();
      return urls;
    } catch (error: any) {
      toast.error(error.response?.data?.message || error.message || 'Upload failed');
      return [];
    } finally {
      setUploading(false);
    }
  };
  return { uploading, send, pick: async (multiple: boolean) => send(await pickFiles(multiple)) };
}

/** Drag-and-drop state for a drop target. */
function useDrop(onFiles: (files: File[]) => void) {
  const [over, setOver] = useState(false);
  return {
    over,
    props: {
      onDragOver: (e: DragEvent) => { e.preventDefault(); setOver(true); },
      onDragLeave: () => setOver(false),
      onDrop: (e: DragEvent) => { e.preventDefault(); setOver(false); onFiles(Array.from(e.dataTransfer.files)); },
    },
  };
}

/** One image: drop or upload a file, pick one from the library, or paste a link. */
export function ImageField({
  label,
  hint,
  value,
  onChange,
  aspect = 'h-24 w-36',
  large = false,
}: {
  label?: string;
  hint?: string;
  value: string;
  onChange: (url: string) => void;
  aspect?: string;
  /** Allow up to 5 MB instead of 2 MB: only for full-page photos (quotation cover and intro). */
  large?: boolean;
}) {
  const maxMb = large ? COVER_IMAGE_MAX_MB : IMAGE_MAX_MB;
  const { uploading, send, pick } = useUploader(maxMb);
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [showLink, setShowLink] = useState(false);
  const drop = useDrop(async (files) => { const [url] = await send(files.slice(0, 1)); if (url) onChange(url); });

  return (
    <div>
      {label && <label className="text-sm font-medium mb-1.5 block">{label}</label>}
      <div className="flex items-start gap-4">
        <button
          type="button"
          {...drop.props}
          onClick={async () => { const [url] = await pick(false); if (url) onChange(url); }}
          disabled={uploading}
          className={`${aspect} group relative shrink-0 overflow-hidden rounded-xl border-2 border-dashed transition flex items-center justify-center ${
            drop.over ? 'border-blue-500 bg-blue-50 dark:bg-blue-950/40' : value ? 'border-transparent' : 'border-gray-300 bg-gray-50 hover:border-blue-400 hover:bg-blue-50/50 dark:border-gray-600 dark:bg-gray-800'
          }`}
          aria-label={value ? 'Replace photo' : 'Upload photo'}
          title="Click or drop a photo here"
        >
          {uploading ? (
            <Loader2 className="h-6 w-6 animate-spin text-blue-600" />
          ) : value ? (
            <>
              <img src={value} alt="" className="h-full w-full object-cover" />
              <span className="absolute inset-0 flex items-center justify-center bg-black/45 text-xs font-medium text-white opacity-0 transition group-hover:opacity-100">
                <Upload className="h-4 w-4 mr-1" />Replace
              </span>
            </>
          ) : (
            <span className="flex flex-col items-center gap-1 px-2 text-center text-[11px] leading-tight text-gray-500">
              <ImagePlus className="h-5 w-5 text-gray-400" />
              Drop or click
            </span>
          )}
        </button>
        <div className="flex-1 min-w-0 space-y-2">
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" size="sm" disabled={uploading} onClick={async () => { const [url] = await pick(false); if (url) onChange(url); }}>
              <Upload className="h-4 w-4 mr-1" />Upload
            </Button>
            <Button type="button" variant="outline" size="sm" onClick={() => setLibraryOpen(true)}>
              <Images className="h-4 w-4 mr-1" />Library
            </Button>
            <Button type="button" variant="ghost" size="sm" onClick={() => setShowLink((s) => !s)}>
              <Link2 className="h-4 w-4 mr-1" />Link
            </Button>
            {value && (
              <Button type="button" variant="ghost" size="sm" className="text-red-600 hover:text-red-700" onClick={() => onChange('')}>
                <X className="h-4 w-4 mr-1" />Remove
              </Button>
            )}
          </div>
          {showLink && <Input value={value} onChange={(e) => onChange(e.target.value)} placeholder="https://… paste an image link" autoFocus />}
          <p className="text-xs text-gray-500">{hint ? `${hint} ` : ''}Max {maxMb} MB.</p>
        </div>
      </div>
      <ImageLibraryDialog open={libraryOpen} onOpenChange={setLibraryOpen} onPick={([url]) => url && onChange(url)} />
    </div>
  );
}

/** Several images: thumbnails with remove buttons; upload or drop many at once, pick from the library or add a link. */
export function ImageListField({
  label,
  hint,
  value,
  onChange,
  max,
}: {
  label?: string;
  hint?: string;
  value: string[];
  onChange: (urls: string[]) => void;
  max?: number;
}) {
  const { uploading, send, pick } = useUploader(IMAGE_MAX_MB);
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [url, setUrl] = useState('');
  const [showLink, setShowLink] = useState(false);
  const room = max === undefined ? Infinity : max - value.length;
  const add = (urls: string[]) => onChange([...value, ...urls].slice(0, max ?? Infinity));
  const addLink = () => { if (url.trim()) { add([url.trim()]); setUrl(''); } };
  const drop = useDrop(async (files) => add(await send(files.slice(0, room))));

  return (
    <div>
      {label && <label className="text-sm font-medium mb-1.5 block">{label}</label>}
      <div className="flex flex-wrap gap-2">
        {value.map((src, i) => (
          <div key={`${src}-${i}`} className="group relative h-20 w-28 overflow-hidden rounded-xl border dark:border-gray-700">
            <img src={src} alt="" className="h-full w-full object-cover" />
            <button
              type="button"
              onClick={() => onChange(value.filter((_, j) => j !== i))}
              className="absolute right-1 top-1 rounded-full bg-black/60 p-1 text-white opacity-80 transition hover:bg-red-600 group-hover:opacity-100"
              aria-label="Remove image"
            >
              <X className="h-3 w-3" />
            </button>
          </div>
        ))}
        {room > 0 && (
          <button
            type="button"
            {...drop.props}
            disabled={uploading}
            onClick={async () => add(await pick(true))}
            className={`flex h-20 w-28 flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed text-[11px] text-gray-500 transition ${
              drop.over ? 'border-blue-500 bg-blue-50 dark:bg-blue-950/40' : 'border-gray-300 bg-gray-50 hover:border-blue-400 hover:bg-blue-50/50 dark:border-gray-600 dark:bg-gray-800'
            }`}
          >
            {uploading ? <Loader2 className="h-5 w-5 animate-spin text-blue-600" /> : <><ImagePlus className="h-5 w-5 text-gray-400" />Drop or click</>}
          </button>
        )}
      </div>
      {room > 0 && (
        <div className="mt-2 flex flex-wrap gap-2">
          <Button type="button" variant="outline" size="sm" onClick={() => setLibraryOpen(true)}>
            <Images className="h-4 w-4 mr-1" />Library
          </Button>
          <Button type="button" variant="ghost" size="sm" onClick={() => setShowLink((s) => !s)}>
            <Link2 className="h-4 w-4 mr-1" />Link
          </Button>
        </div>
      )}
      {room > 0 && showLink && (
        <div className="mt-2 flex gap-2">
          <Input
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://… paste an image link"
            autoFocus
            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addLink(); } }}
          />
          <Button type="button" variant="outline" size="sm" className="h-9" onClick={addLink}>Add</Button>
        </div>
      )}
      <p className="text-xs text-gray-500 mt-1.5">{hint ? `${hint} ` : ''}Max {IMAGE_MAX_MB} MB each.</p>
      <ImageLibraryDialog open={libraryOpen} onOpenChange={setLibraryOpen} onPick={add} max={room === Infinity ? 10 : Math.max(room, 1)} />
    </div>
  );
}
