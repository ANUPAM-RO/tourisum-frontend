'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { Building2, Eye, Landmark, Loader2, Palette, Save } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { ImageField } from '@/components/admin/ImageField';
import { useAuth } from '@/context/AuthContext';
import clientService from '@/services/clientService';
import { cn } from '@/lib/utils';
import type { ClientBrand } from '@/types';

const emptyBrand: ClientBrand = {
  companyName: '', logo: '', website: '', phone: '', email: '', address: '', primaryColor: '', accentColor: '',
  aboutTitle: '', aboutText: '', aboutImage: '',
  bank: { accountName: '', accountNumber: '', bankName: '', branch: '', ifsc: '', upiId: '', qrImage: '' },
};
const inputCls = 'h-10 rounded-xl bg-white dark:bg-gray-900';
const DEFAULT_PRIMARY = '#1e4d8c';
const DEFAULT_ACCENT = '#f59e0b';

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-200">{label}</label>
      {children}
      {hint && <p className="mt-1 text-xs text-gray-500">{hint}</p>}
    </div>
  );
}

function Section({ icon: Icon, title, description, children }: { icon: React.ElementType; title: string; description: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-gray-200/80 bg-white shadow-sm dark:border-gray-700 dark:bg-gray-800">
      <header className="flex items-start gap-3 border-b border-gray-100 px-5 py-4 dark:border-gray-700">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-950/50"><Icon className="h-5 w-5" /></span>
        <div>
          <h3 className="font-semibold">{title}</h3>
          <p className="text-sm text-gray-500">{description}</p>
        </div>
      </header>
      <div className="space-y-4 p-5">{children}</div>
    </section>
  );
}

function ColorField({ label, value, fallback, onChange }: { label: string; value: string; fallback: string; onChange: (v: string) => void }) {
  return (
    <Field label={label} hint={value ? undefined : `Using the default ${fallback}`}>
      <div className="flex items-center gap-2">
        <input type="color" value={value || fallback} onChange={(e) => onChange(e.target.value)} className="h-10 w-12 cursor-pointer rounded-lg border border-input bg-white p-1" />
        <Input className={cn(inputCls, 'font-mono')} value={value} onChange={(e) => onChange(e.target.value)} placeholder={fallback} />
        {value && <Button type="button" variant="ghost" size="sm" onClick={() => onChange('')}>Reset</Button>}
      </div>
    </Field>
  );
}

/** A client's company details, printed on every quotation they send instead of the site's. */
export default function BrandPage() {
  const { updateProfile } = useAuth();
  const [brand, setBrand] = useState<ClientBrand>(emptyBrand);
  const [saved, setSaved] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    clientService.me()
      .then((r) => {
        const b = { ...emptyBrand, ...r.data.brand, bank: { ...emptyBrand.bank, ...r.data.brand?.bank } };
        setBrand(b);
        setSaved(JSON.stringify(b));
      })
      .catch(() => toast.error('Could not load your branding'))
      .finally(() => setLoading(false));
  }, []);

  const dirty = useMemo(() => JSON.stringify(brand) !== saved, [brand, saved]);
  const set = <K extends keyof ClientBrand>(k: K, v: ClientBrand[K]) => setBrand((b) => ({ ...b, [k]: v }));
  const setBank = (k: keyof ClientBrand['bank'], v: string) => setBrand((b) => ({ ...b, bank: { ...b.bank, [k]: v } }));

  const save = async () => {
    setSaving(true);
    try {
      const res = await clientService.updateMyBrand(brand);
      setSaved(JSON.stringify(brand));
      // The sidebar shows the logo and company name.
      await updateProfile({}).catch(() => {});
      toast.success('Branding saved — your quotations now use it');
      return res;
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Could not save');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <div className="flex justify-center py-20"><Loader2 className="h-8 w-8 animate-spin text-blue-600" /></div>;

  const primary = brand.primaryColor || DEFAULT_PRIMARY;
  const accent = brand.accentColor || DEFAULT_ACCENT;

  return (
    <div className="space-y-6">
      <div className="sticky top-16 z-20 -mx-4 -mt-4 border-b border-gray-200 bg-gray-50/90 px-4 py-3 backdrop-blur md:-mx-6 md:-mt-6 md:px-6 dark:border-gray-700 dark:bg-gray-900/90">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold">My Brand</h1>
            <p className="text-sm text-gray-500">{dirty ? <span className="font-medium text-amber-600">Unsaved changes</span> : 'Printed on every quotation and PDF you send.'}</p>
          </div>
          <Button className="h-10 rounded-xl bg-blue-600 px-5 text-white hover:bg-blue-700" onClick={save} disabled={saving || !dirty}>
            {saving ? <Loader2 className="h-4 w-4 mr-1.5 animate-spin" /> : <Save className="h-4 w-4 mr-1.5" />}Save
          </Button>
        </div>
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-6">
          <Section icon={Building2} title="Company" description="Name, logo and contact details on the cover and the last page.">
            <div className="grid gap-4 md:grid-cols-2">
              <Field label="Company name"><Input className={inputCls} value={brand.companyName} onChange={(e) => set('companyName', e.target.value)} /></Field>
              <Field label="Website"><Input className={inputCls} value={brand.website} onChange={(e) => set('website', e.target.value)} placeholder="www.example.com" /></Field>
              <Field label="Phone / WhatsApp"><Input className={inputCls} value={brand.phone} onChange={(e) => set('phone', e.target.value)} /></Field>
              <Field label="Email"><Input className={inputCls} type="email" value={brand.email} onChange={(e) => set('email', e.target.value)} /></Field>
            </div>
            <Field label="Address"><Textarea rows={2} className="rounded-xl bg-white dark:bg-gray-900" value={brand.address} onChange={(e) => set('address', e.target.value)} /></Field>
            <ImageField label="Logo" hint="PNG with a transparent background looks best on photos." value={brand.logo} onChange={(v) => set('logo', v)} aspect="h-20 w-32" />
          </Section>

          <Section icon={Palette} title="Colours" description="Headings, bands and highlights in your quotations.">
            <div className="grid gap-4 md:grid-cols-2">
              <ColorField label="Main colour" value={brand.primaryColor} fallback={DEFAULT_PRIMARY} onChange={(v) => set('primaryColor', v)} />
              <ColorField label="Accent colour" value={brand.accentColor} fallback={DEFAULT_ACCENT} onChange={(v) => set('accentColor', v)} />
            </div>
          </Section>

          <Section icon={Building2} title="About page" description="Leave empty to skip your own story and use the standard text.">
            <Field label="Title"><Input className={inputCls} value={brand.aboutTitle} onChange={(e) => set('aboutTitle', e.target.value)} placeholder="Travel With Us" /></Field>
            <Field label="Text"><Textarea rows={5} className="rounded-xl bg-white dark:bg-gray-900" value={brand.aboutText} onChange={(e) => set('aboutText', e.target.value)} /></Field>
            <ImageField label="Photo" value={brand.aboutImage} onChange={(v) => set('aboutImage', v)} />
          </Section>

          <Section icon={Landmark} title="Booking & bank details" description="Shown on the booking page so guests can pay you directly.">
            <div className="grid gap-4 md:grid-cols-2">
              <Field label="Account name"><Input className={inputCls} value={brand.bank.accountName} onChange={(e) => setBank('accountName', e.target.value)} /></Field>
              <Field label="Account number"><Input className={inputCls} value={brand.bank.accountNumber} onChange={(e) => setBank('accountNumber', e.target.value)} /></Field>
              <Field label="Bank name"><Input className={inputCls} value={brand.bank.bankName} onChange={(e) => setBank('bankName', e.target.value)} /></Field>
              <Field label="Branch"><Input className={inputCls} value={brand.bank.branch} onChange={(e) => setBank('branch', e.target.value)} /></Field>
              <Field label="IFSC"><Input className={cn(inputCls, 'uppercase')} value={brand.bank.ifsc} onChange={(e) => setBank('ifsc', e.target.value.toUpperCase())} /></Field>
              <Field label="UPI ID"><Input className={inputCls} value={brand.bank.upiId} onChange={(e) => setBank('upiId', e.target.value)} placeholder="name@bank" /></Field>
            </div>
            <ImageField label="Payment QR code" value={brand.bank.qrImage} onChange={(v) => setBank('qrImage', v)} aspect="h-24 w-24" />
          </Section>
        </div>

        <aside>
          <div className="sticky top-40 overflow-hidden rounded-2xl border border-gray-200/80 bg-white shadow-sm dark:border-gray-700 dark:bg-gray-800">
            <p className="flex items-center gap-2 border-b border-gray-100 px-4 py-2.5 text-sm font-semibold dark:border-gray-700"><Eye className="h-4 w-4 text-blue-600" />How your cover looks</p>
            <div className="relative aspect-[210/297] overflow-hidden" style={{ background: `linear-gradient(160deg, ${primary}, #0f172a)` }}>
              <div className="absolute left-5 top-5 flex items-center gap-2">
                {brand.logo ? <img src={brand.logo} alt="" className="h-10 max-w-[8rem] object-contain" /> : <span className="rounded bg-white/15 px-2 py-1 text-xs text-white/70">Your logo</span>}
              </div>
              <div className="absolute inset-x-5 bottom-16 text-white">
                <p className="font-serif text-lg italic" style={{ color: accent }}>Paradise found..!</p>
                <p className="text-4xl font-bold">Kashmir</p>
                <p className="mt-1 text-xs text-white/70">Srinagar | Gulmarg | Pahalgam</p>
              </div>
              <div className="absolute inset-x-0 bottom-0 px-5 py-3 text-[11px] text-white" style={{ background: accent }}>
                {[brand.companyName, brand.phone, brand.website].filter(Boolean).join('  ·  ') || 'Company · phone · website'}
              </div>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
