'use client';

import { useState } from 'react';
import { ImagePlus, Loader2, Upload, X } from 'lucide-react';
import { toast } from 'sonner';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import api from '@/lib/api';

/** Opens the file picker and uploads the chosen images; resolves to their URLs. */
function pickAndUpload(multiple: boolean): Promise<string[]> {
  return new Promise((resolve, reject) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.multiple = multiple;
    input.onchange = async () => {
      const files = Array.from(input.files ?? []);
      if (!files.length) return resolve([]);
      try {
        const fd = new FormData();
        files.forEach((f) => fd.append('images', f));
        const res = await api.post('/upload/multiple', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
        resolve((res.data.data as { url: string }[]).map((img) => img.url));
      } catch (error) {
        reject(error);
      }
    };
    input.click();
  });
}

function useUploader() {
  const [uploading, setUploading] = useState(false);
  const upload = async (multiple: boolean) => {
    setUploading(true);
    try {
      return await pickAndUpload(multiple);
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Upload failed');
      return [];
    } finally {
      setUploading(false);
    }
  };
  return { uploading, upload };
}

/** One image: paste a URL or upload a file, with a thumbnail preview. */
export function ImageField({
  label,
  hint,
  value,
  onChange,
  aspect = 'h-20 w-32',
}: {
  label?: string;
  hint?: string;
  value: string;
  onChange: (url: string) => void;
  aspect?: string;
}) {
  const { uploading, upload } = useUploader();
  return (
    <div>
      {label && <label className="text-sm font-medium mb-1 block">{label}</label>}
      <div className="flex items-start gap-3">
        <div className={`${aspect} shrink-0 overflow-hidden rounded-lg border bg-gray-50 dark:border-gray-700 dark:bg-gray-800 flex items-center justify-center`}>
          {value ? <img src={value} alt="" className="h-full w-full object-cover" /> : <ImagePlus className="h-5 w-5 text-gray-400" />}
        </div>
        <div className="flex-1 space-y-2">
          <Input value={value} onChange={(e) => onChange(e.target.value)} placeholder="https://... or upload" />
          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={uploading}
              onClick={async () => {
                const [url] = await upload(false);
                if (url) onChange(url);
              }}
            >
              {uploading ? <Loader2 className="h-4 w-4 mr-1 animate-spin" /> : <Upload className="h-4 w-4 mr-1" />}
              Upload
            </Button>
            {value && (
              <Button type="button" variant="ghost" size="sm" onClick={() => onChange('')}>
                <X className="h-4 w-4 mr-1" /> Remove
              </Button>
            )}
          </div>
        </div>
      </div>
      {hint && <p className="text-xs text-gray-500 mt-1">{hint}</p>}
    </div>
  );
}

/** Several images: thumbnails with remove buttons, upload many at once or add a URL. */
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
  const { uploading, upload } = useUploader();
  const [url, setUrl] = useState('');
  const full = max !== undefined && value.length >= max;
  const add = (urls: string[]) => onChange([...value, ...urls].slice(0, max ?? Infinity));

  return (
    <div>
      {label && <label className="text-sm font-medium mb-1 block">{label}</label>}
      {value.length > 0 && (
        <div className="flex flex-wrap gap-2 mb-2">
          {value.map((src, i) => (
            <div key={`${src}-${i}`} className="relative h-16 w-24 overflow-hidden rounded-lg border dark:border-gray-700">
              <img src={src} alt="" className="h-full w-full object-cover" />
              <button
                type="button"
                onClick={() => onChange(value.filter((_, j) => j !== i))}
                className="absolute right-1 top-1 rounded-full bg-black/60 p-0.5 text-white hover:bg-black"
                aria-label="Remove image"
              >
                <X className="h-3 w-3" />
              </button>
            </div>
          ))}
        </div>
      )}
      {!full && (
        <div className="flex gap-2">
          <Input
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="Paste image URL and press Add"
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                if (url.trim()) { add([url.trim()]); setUrl(''); }
              }
            }}
          />
          <Button type="button" variant="outline" size="sm" className="h-9" onClick={() => { if (url.trim()) { add([url.trim()]); setUrl(''); } }}>
            Add
          </Button>
          <Button type="button" variant="outline" size="sm" className="h-9" disabled={uploading} onClick={async () => add(await upload(true))}>
            {uploading ? <Loader2 className="h-4 w-4 mr-1 animate-spin" /> : <Upload className="h-4 w-4 mr-1" />}
            Upload
          </Button>
        </div>
      )}
      {hint && <p className="text-xs text-gray-500 mt-1">{hint}</p>}
    </div>
  );
}
