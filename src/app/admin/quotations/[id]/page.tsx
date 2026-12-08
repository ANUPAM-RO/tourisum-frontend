'use client';

import React, { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import {
  ArrowDown, ArrowLeft, ArrowRight, ArrowUp, CalendarDays, CarFront, Check, Copy, CopyPlus, Download, ExternalLink, Eye, Hotel, IndianRupee,
  ListChecks, Loader2, MapPin, MapPinned, MessageCircle, Paperclip, Plus, Save, ScrollText, ShieldCheck, Sparkles, Star, Trash2, Users, Wand2,
} from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { ImageField, ImageListField, UploadQuotationContext } from '@/components/admin/ImageField';
import QuotationDocuments from '@/components/admin/QuotationDocuments';
import dashboardService from '@/services/dashboardService';
import { forgetLibraryCache } from '@/components/admin/ImageLibrary';
import { downloadQuotationPdf } from '@/lib/downloadPdf';
import { cn } from '@/lib/utils';
import QuotationDocument from '@/components/quotation/QuotationDocument';
import { useSiteSettings } from '@/lib/hooks';
import { useAuth } from '@/context/AuthContext';
import quotationService, { quotationLink } from '@/services/quotationService';
import tourService from '@/services/tourService';
import type { Quotation, QuotationInput, QuotationSections, QuotationStatus, SiteSettings, Tour } from '@/types';

interface DayRow { title: string; description: string; images: string[]; stay: string; meals: string }
interface HotelRow { name: string; location: string; googleMapLink: string; image: string; starRating: number; nights: number; roomType: string }
interface SightRow { name: string; image: string }

interface QForm {
  status: QuotationStatus;
  tour: string | null;
  title: string;
  tagline: string;
  route: string;
  coverImage: string;
  durationDays: number;
  durationNights: number;
  hotelCategory: string;
  price: number;
  priceLabel: string;
  totalPrice: string;
  priceNote: string;
  guest: Quotation['guest'];
  vehicle: Quotation['vehicle'];
  intro: Quotation['intro'];
  days: DayRow[];
  hotels: HotelRow[];
  sights: SightRow[];
  inclusions: string;
  exclusions: string;
  paymentPolicy: string;
  cancellationPolicy: string;
  terms: string;
  guidelines: string;
  sections: QuotationSections;
}

const emptyDay: DayRow = { title: '', description: '', images: [], stay: '', meals: '' };
const emptyHotel: HotelRow = { name: '', location: '', googleMapLink: '', image: '', starRating: 3, nights: 1, roomType: '' };

const emptyForm: QForm = {
  status: 'draft', tour: null, title: '', tagline: '', route: '', coverImage: '', durationDays: 6, durationNights: 5,
  hotelCategory: '3 Star', price: 0, priceLabel: 'Per Person', totalPrice: '', priceNote: '',
  guest: { name: '', phone: '', email: '', adults: 2, children: 0, rooms: '', mealPlan: '', pickup: '', drop: '', travelDate: '' },
  vehicle: { name: '', image: '', description: '' },
  intro: { title: '', text: '', image: '' },
  days: [{ ...emptyDay }], hotels: [], sights: [], inclusions: '', exclusions: '',
  paymentPolicy: '', cancellationPolicy: '', terms: '', guidelines: '',
  sections: { intro: true, about: true, hotels: true, sights: true, policies: true, terms: true, guidelines: true, bank: true },
};

const lines = (text: string) => text.split('\n').map((l) => l.trim()).filter(Boolean);
const list = (text: string) => text.split(',').map((l) => l.trim()).filter(Boolean);

function toForm(q: Quotation): QForm {
  return {
    status: q.status, tour: q.tour, title: q.title, tagline: q.tagline, route: q.route, coverImage: q.coverImage,
    durationDays: q.durationDays, durationNights: q.durationNights, hotelCategory: q.hotelCategory, price: q.price,
    priceLabel: q.priceLabel, totalPrice: q.totalPrice ? String(q.totalPrice) : '', priceNote: q.priceNote,
    guest: { ...emptyForm.guest, ...q.guest }, vehicle: { ...emptyForm.vehicle, ...q.vehicle }, intro: { ...emptyForm.intro, ...q.intro },
    days: q.days.length ? q.days.map((d) => ({ ...d, images: d.images ?? [], meals: d.meals.join(', ') })) : [{ ...emptyDay }],
    hotels: q.hotels.map((h) => ({ ...emptyHotel, ...h })), sights: q.sights.map((s) => ({ ...s })),
    inclusions: q.inclusions.join('\n'), exclusions: q.exclusions.join('\n'),
    paymentPolicy: q.paymentPolicy.join('\n'), cancellationPolicy: q.cancellationPolicy.join('\n'),
    terms: q.terms.join('\n'), guidelines: q.guidelines.join('\n'),
    sections: { ...emptyForm.sections, ...q.sections },
  };
}

function toInput(f: QForm): QuotationInput {
  return {
    status: f.status, tour: f.tour, title: f.title.trim(), tagline: f.tagline.trim(), route: f.route.trim(), coverImage: f.coverImage.trim(),
    durationDays: Number(f.durationDays) || 1, durationNights: Number(f.durationNights) || 0, hotelCategory: f.hotelCategory.trim(),
    price: Number(f.price) || 0, priceLabel: f.priceLabel.trim(), totalPrice: f.totalPrice ? Number(f.totalPrice) : null, priceNote: f.priceNote.trim(),
    guest: { ...f.guest, adults: Number(f.guest.adults) || 0, children: Number(f.guest.children) || 0 },
    vehicle: f.vehicle, intro: f.intro,
    days: f.days.filter((d) => d.title.trim() || d.description.trim()).map((d) => ({
      title: d.title.trim(), description: d.description.trim(), images: d.images, stay: d.stay.trim(), meals: list(d.meals),
    })),
    hotels: f.hotels.filter((h) => h.name.trim()).map((h) => ({ ...h, name: h.name.trim(), googleMapLink: h.googleMapLink.trim(), starRating: Number(h.starRating), nights: Number(h.nights) })),
    sights: f.sights.filter((s) => s.name.trim() || s.image),
    inclusions: lines(f.inclusions), exclusions: lines(f.exclusions),
    paymentPolicy: lines(f.paymentPolicy), cancellationPolicy: lines(f.cancellationPolicy), terms: lines(f.terms), guidelines: lines(f.guidelines),
    sections: f.sections,
  };
}

/** Pre-fills a quotation with everything a tour already has. */
function fromTour(t: Tour): QForm {
  const stars = Math.max(0, ...(t.hotels ?? []).map((h) => h.starRating));
  return {
    ...emptyForm,
    tour: t._id, title: t.title, tagline: t.tagline, coverImage: t.coverImage,
    route: t.places.map((p) => p.name).slice(0, 5).join(' | '),
    durationDays: t.durationDays, durationNights: t.durationNights, price: t.price,
    hotelCategory: stars ? `${stars} Star` : emptyForm.hotelCategory,
    guest: { ...emptyForm.guest, pickup: t.startCity, drop: t.endCity },
    intro: { title: t.tagline, text: t.description, image: t.gallery[0] ?? '' },
    days: t.itinerary.length
      ? t.itinerary.map((d) => ({ title: d.title, description: d.description, images: [], stay: d.stay, meals: d.meals.join(', ') }))
      : [{ ...emptyDay }],
    hotels: (t.hotels ?? []).map((h) => ({ ...emptyHotel, name: h.name, location: h.location, googleMapLink: h.googleMapLink ?? '', image: h.image, starRating: h.starRating })),
    sights: t.places.filter((p) => p.images?.length).map((p) => ({ name: p.name, image: p.images![0] })),
    inclusions: t.inclusions.join('\n'), exclusions: t.exclusions.join('\n'),
  };
}

/* ---------------------------------------------------------------- building blocks */

const inputCls = 'h-10 rounded-xl bg-white dark:bg-gray-900';
const selectCls = 'h-10 w-full rounded-xl border border-input bg-white px-3 text-sm dark:bg-gray-900';

function Field({ label, hint, children, className }: { label: string; hint?: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={className}>
      <label className="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-200">{label}</label>
      {children}
      {hint && <p className="mt-1 text-xs text-gray-500">{hint}</p>}
    </div>
  );
}

/** A white card with an icon header: one block of the form. */
function Section({ icon: Icon, title, description, actions, children, className }: {
  icon: React.ElementType; title: string; description?: string; actions?: React.ReactNode; children: React.ReactNode; className?: string;
}) {
  return (
    <section className={cn('rounded-2xl border border-gray-200/80 bg-white shadow-sm dark:border-gray-700 dark:bg-gray-800', className)}>
      <header className="flex items-start gap-3 border-b border-gray-100 px-5 py-4 dark:border-gray-700">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-950/50"><Icon className="h-5 w-5" /></span>
        <div className="min-w-0 flex-1">
          <h3 className="font-semibold text-gray-900 dark:text-white">{title}</h3>
          {description && <p className="text-sm text-gray-500">{description}</p>}
        </div>
        {actions}
      </header>
      <div className="space-y-5 p-5">{children}</div>
    </section>
  );
}

/** Number box with − / + buttons: easier than typing for nights, guests and so on. */
function Stepper({ value, onChange, min = 0, max = 99 }: { value: number; onChange: (n: number) => void; min?: number; max?: number }) {
  const n = Number(value) || 0;
  return (
    <div className="flex h-10 items-center overflow-hidden rounded-xl border border-input bg-white dark:bg-gray-900">
      <button type="button" className="h-full w-10 text-lg text-gray-500 hover:bg-gray-50 disabled:opacity-30 dark:hover:bg-gray-800" disabled={n <= min} onClick={() => onChange(Math.max(min, n - 1))} aria-label="Less">−</button>
      <input
        type="number" min={min} max={max} value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="h-full w-full min-w-0 flex-1 bg-transparent text-center text-sm font-semibold outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none"
      />
      <button type="button" className="h-full w-10 text-lg text-gray-500 hover:bg-gray-50 disabled:opacity-30 dark:hover:bg-gray-800" disabled={n >= max} onClick={() => onChange(Math.min(max, n + 1))} aria-label="More">+</button>
    </div>
  );
}

function StarPicker({ value, onChange }: { value: number; onChange: (n: number) => void }) {
  return (
    <div className="flex h-10 items-center gap-0.5">
      {[1, 2, 3, 4, 5].map((n) => (
        <button key={n} type="button" onClick={() => onChange(value === n ? 0 : n)} className="p-0.5" aria-label={`${n} star`} title={value === n ? 'Click again for “not rated”' : `${n} star`}>
          <Star className={cn('h-6 w-6 transition', n <= value ? 'fill-amber-400 text-amber-400' : 'text-gray-300 hover:text-amber-300')} />
        </button>
      ))}
      <span className="ml-2 text-xs text-gray-500">{value ? `${value} star` : 'Not rated'}</span>
    </div>
  );
}

const MEALS = ['Breakfast', 'Lunch', 'Dinner'];

/** Breakfast / Lunch / Dinner chips that keep any other meal text already in the list. */
function MealChips({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const items = list(value);
  const has = (m: string) => items.some((i) => i.toLowerCase() === m.toLowerCase());
  const toggle = (m: string) => {
    const next = has(m) ? items.filter((i) => i.toLowerCase() !== m.toLowerCase()) : [...items, m];
    const order = (s: string) => { const k = MEALS.findIndex((x) => x.toLowerCase() === s.toLowerCase()); return k < 0 ? 99 : k; };
    onChange(next.sort((a, b) => order(a) - order(b)).join(', '));
  };
  return (
    <div className="flex flex-wrap gap-2">
      {MEALS.map((m) => (
        <button
          key={m} type="button" onClick={() => toggle(m)}
          className={cn('inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-sm font-medium transition',
            has(m) ? 'border-emerald-500 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300' : 'border-gray-200 bg-white text-gray-500 hover:border-gray-300 dark:border-gray-700 dark:bg-gray-900')}
        >
          {has(m) ? <Check className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}{m}
        </button>
      ))}
    </div>
  );
}

/** Lines of text for a list (inclusions, exclusions…), with a running count. */
function ListBox({ label, tone, value, onChange, rows = 10, placeholder }: {
  label: string; tone: 'green' | 'red'; value: string; onChange: (v: string) => void; rows?: number; placeholder?: string;
}) {
  const count = lines(value).length;
  return (
    <div className={cn('overflow-hidden rounded-xl border', tone === 'green' ? 'border-emerald-200 dark:border-emerald-900' : 'border-rose-200 dark:border-rose-900')}>
      <div className={cn('flex items-center justify-between px-4 py-2 text-sm font-semibold', tone === 'green' ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300' : 'bg-rose-50 text-rose-800 dark:bg-rose-950/40 dark:text-rose-300')}>
        {label}<span className="text-xs font-medium opacity-70">{count} item{count === 1 ? '' : 's'}</span>
      </div>
      <Textarea rows={rows} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className="rounded-none border-0 bg-white focus-visible:ring-0 dark:bg-gray-900" />
    </div>
  );
}

const SECTION_LABELS: Record<keyof QuotationSections, [string, string]> = {
  intro: ['Destination intro', 'Photo and story about the destination'],
  about: ['About the company', 'Your company profile page'],
  hotels: ['Hotels', 'Hotel cards with photos and map links'],
  sights: ['Scenic sites', 'Photo grid of places to see'],
  policies: ['Payment & cancellation', 'Payment and cancellation policies'],
  terms: ['Terms & conditions', 'Your standard terms'],
  guidelines: ['Guidelines', 'Travel tips for the guest'],
  bank: ['Booking & bank details', 'Bank account and payment QR'],
};

const STATUS_STYLE: Record<QuotationStatus, string> = {
  draft: 'bg-gray-100 text-gray-700 border-gray-200 dark:bg-gray-800 dark:text-gray-200 dark:border-gray-700',
  sent: 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/50 dark:text-blue-300 dark:border-blue-900',
  confirmed: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-900',
  cancelled: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-900',
};

type StepKey = 'trip' | 'guest' | 'itinerary' | 'hotels' | 'inex' | 'policies' | 'files';

const STEPS: { key: StepKey; label: string; hint: string; icon: React.ElementType }[] = [
  { key: 'trip', label: 'Trip & Cover', hint: 'Title, route, cover', icon: MapPinned },
  { key: 'guest', label: 'Guest & Price', hint: 'Who and how much', icon: Users },
  { key: 'itinerary', label: 'Day-wise Plan', hint: 'Each day of the trip', icon: CalendarDays },
  { key: 'hotels', label: 'Hotels & Car', hint: 'Stays and vehicle', icon: Hotel },
  { key: 'inex', label: 'Inclusions & Sights', hint: "What's covered", icon: ListChecks },
  { key: 'policies', label: 'Policies & Pages', hint: 'Terms, pages to print', icon: ScrollText },
  { key: 'files', label: 'Documents', hint: 'Supporting files', icon: Paperclip },
];

/** True on screens wide enough for the side-by-side live preview. */
function useWideScreen() {
  const [wide, setWide] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 1536px)');
    const update = () => setWide(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);
  return wide;
}

/* ---------------------------------------------------------------- page */

export default function QuotationEditorPage() {
  const { id } = useParams<{ id: string }>();
  const isNew = id === 'new';
  const router = useRouter();
  const { settings: siteSettings } = useSiteSettings();
  const { isClient: isClientAccount } = useAuth();
  /** The owning client's branding over the site's, so the preview matches the customer's PDF. */
  const [branded, setBranded] = useState<SiteSettings | null>(null);
  const settings = branded ?? siteSettings;
  const [form, setForm] = useState<QForm>(emptyForm);
  const [saved, setSaved] = useState<Quotation | null>(null);
  /** The form as last saved, to tell when there are unsaved changes. */
  const [savedSnapshot, setSavedSnapshot] = useState(() => JSON.stringify(toInput(emptyForm)));
  const [tours, setTours] = useState<Tour[]>([]);
  const [loading, setLoading] = useState(!isNew);
  const [saving, setSaving] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [step, setStep] = useState<StepKey>('trip');
  const [previewOpen, setPreviewOpen] = useState(false);
  const [sidePreview, setSidePreview] = useState(true);
  const wide = useWideScreen();

  useEffect(() => {
    tourService.getTemplates().then((r) => {
      setTours(r.data);
      // /admin/quotations/new?tour=<id> starts from that tour.
      const fromId = isNew ? new URLSearchParams(window.location.search).get('tour') : null;
      const tour = fromId && r.data.find((t) => t._id === fromId);
      if (tour) setForm(fromTour(tour));
    }).catch(() => toast.error('Failed to load tours'));
    if (!isNew) {
      quotationService.get(id)
        .then((r) => {
          const f = toForm(r.data);
          setSaved(r.data);
          setForm(f);
          setSavedSnapshot(JSON.stringify(toInput(f)));
        })
        .catch(() => toast.error('Quotation not found'))
        .finally(() => setLoading(false));
    }
  }, [id, isNew]);

  // Branding of the quotation's owner (or, for a new one, of whoever is creating it).
  const savedId = saved?._id;
  useEffect(() => {
    dashboardService.branding(savedId).then((r) => setBranded(r.data)).catch(() => {});
  }, [savedId]);

  const input = useMemo(() => toInput(form), [form]);
  const dirty = useMemo(() => JSON.stringify(input) !== savedSnapshot, [input, savedSnapshot]);

  // Warn before closing the tab with unsaved changes.
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  const set = <K extends keyof QForm>(key: K, value: QForm[K]) => setForm((f) => ({ ...f, [key]: value }));
  const setGuest = (key: keyof QForm['guest'], value: string | number) => setForm((f) => ({ ...f, guest: { ...f.guest, [key]: value } }));
  const updateDay = (i: number, patch: Partial<DayRow>) => set('days', form.days.map((d, j) => (j === i ? { ...d, ...patch } : d)));
  const moveDay = (i: number, by: number) => {
    const days = [...form.days];
    [days[i], days[i + by]] = [days[i + by], days[i]];
    set('days', days);
  };
  const updateHotel = (i: number, patch: Partial<HotelRow>) => set('hotels', form.hotels.map((h, j) => (j === i ? { ...h, ...patch } : h)));
  const updateSight = (i: number, patch: Partial<SightRow>) => set('sights', form.sights.map((s, j) => (j === i ? { ...s, ...patch } : s)));

  const applyTour = (tourId: string) => {
    const tour = tours.find((t) => t._id === tourId);
    if (!tour) return;
    if (form.title && !confirm(`Replace the trip details with "${tour.title}"? Guest details are kept.`)) return;
    setForm((f) => ({ ...fromTour(tour), guest: { ...f.guest, pickup: f.guest.pickup || tour.startCity, drop: f.guest.drop || tour.endCity }, status: f.status }));
    toast.success('Filled from tour — review and customise each step.');
  };

  const save = async (): Promise<Quotation | null> => {
    if (!form.title.trim()) { setStep('trip'); toast.error('Trip title is required (Trip & Cover step)'); return null; }
    setSaving(true);
    try {
      const res = saved ? await quotationService.update(saved._id, input) : await quotationService.create(input);
      setSaved(res.data);
      setSavedSnapshot(JSON.stringify(input));
      forgetLibraryCache();
      toast.success(saved ? 'Quotation saved' : `Quotation ${res.data.quoteNumber} created`);
      if (!saved) router.replace(`/admin/quotations/${res.data._id}`);
      return res.data;
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Failed to save quotation');
      return null;
    } finally {
      setSaving(false);
    }
  };

  // Ctrl+S / Cmd+S saves.
  const saveRef = useRef(save);
  useEffect(() => { saveRef.current = save; });
  const onKey = useCallback((e: KeyboardEvent) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); saveRef.current(); }
  }, []);
  useEffect(() => {
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onKey]);

  /**
   * Browsers block tabs opened after an await, so the tab is opened straight from the click
   * and pointed at its address once the quotation has been saved.
   */
  const saveThenOpen = async (urlFor: (q: Quotation) => string) => {
    const tab = window.open('about:blank', '_blank');
    const q = await save();
    if (!tab) {
      if (q) window.location.href = urlFor(q);
      return;
    }
    if (q) tab.location.href = urlFor(q);
    else tab.close();
  };

  const viewPage = () => saveThenOpen((q) => quotationLink(q.shareToken));

  /** Saves first so the PDF includes the latest edits, then downloads it. */
  const downloadPdf = async () => {
    const q = await save();
    if (!q) return;
    setDownloading(true);
    try {
      await downloadQuotationPdf(q.shareToken);
    } catch (error: any) {
      toast.error(error.message);
    } finally {
      setDownloading(false);
    }
  };

  const copyLink = async () => {
    const q = await save();
    if (!q) return;
    await navigator.clipboard.writeText(quotationLink(q.shareToken));
    toast.success('Customer link copied');
  };

  const sendWhatsApp = () => saveThenOpen((q) => {
    const digits = q.guest.phone.replace(/\D/g, '');
    const to = digits.length === 10 ? `91${digits}` : digits;
    const company = settings.brochure.companyName.trim() || settings.siteName;
    const text = `Hello ${q.guest.name || ''}, here is your ${q.title} ${q.durationNights}N/${q.durationDays}D tour quotation from ${company}:\n${quotationLink(q.shareToken)}`;
    return `https://wa.me/${to}?text=${encodeURIComponent(text)}`;
  });

  const preview = useMemo<Quotation>(() => ({
    ...input,
    _id: saved?._id ?? 'preview', quoteNumber: saved?.quoteNumber ?? 'Q-NEW', shareToken: '',
    createdAt: saved?.createdAt ?? new Date().toISOString(), updatedAt: new Date().toISOString(),
  }), [input, saved]);
  // Typing stays smooth: the preview catches up a moment later.
  const deferredPreview = useDeferredValue(preview);

  /** Which steps already have their main content, for the tick marks. */
  const done: Record<StepKey, boolean> = {
    trip: !!(form.title.trim() && form.coverImage),
    guest: !!(form.guest.name.trim() && Number(form.price) > 0),
    itinerary: form.days.some((d) => d.title.trim()),
    hotels: form.hotels.some((h) => h.name.trim()) || !!form.vehicle.name.trim(),
    inex: lines(form.inclusions).length > 0,
    policies: Object.values(form.sections).some(Boolean),
    files: false,
  };
  // Documents are optional, so they don't count towards progress.
  const doneCount = Object.entries(done).filter(([k, v]) => k !== 'files' && v).length;
  const stepIndex = STEPS.findIndex((s) => s.key === step);

  if (loading) {
    return <div className="flex justify-center py-20"><Loader2 className="h-8 w-8 animate-spin text-blue-600" /></div>;
  }

  const b = settings.brochure;
  const showSide = wide && sidePreview;

  return (
    <div className="-mt-4 md:-mt-6">
      {/* ---------- sticky top bar ---------- */}
      <div className="sticky top-16 z-20 -mx-4 mb-6 border-b border-gray-200 bg-gray-50/90 px-4 py-3 backdrop-blur md:-mx-6 md:px-6 dark:border-gray-700 dark:bg-gray-900/90">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <Link href="/admin/quotations" className="rounded-xl p-2 text-gray-500 hover:bg-white hover:text-gray-900 dark:hover:bg-gray-800" aria-label="Back to quotations"><ArrowLeft className="h-5 w-5" /></Link>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="truncate text-xl font-bold text-gray-900 dark:text-white">{form.title.trim() || 'New quotation'}</h1>
                <span className="rounded-md bg-white px-2 py-0.5 font-mono text-xs text-gray-500 ring-1 ring-gray-200 dark:bg-gray-800 dark:ring-gray-700">{saved?.quoteNumber ?? 'Not saved yet'}</span>
                <select
                  value={form.status}
                  onChange={(e) => set('status', e.target.value as QuotationStatus)}
                  className={cn('h-7 rounded-full border px-2.5 text-xs font-semibold capitalize outline-none', STATUS_STYLE[form.status])}
                  aria-label="Status"
                >
                  <option value="draft">Draft</option><option value="sent">Sent</option><option value="confirmed">Confirmed</option><option value="cancelled">Cancelled</option>
                </select>
              </div>
              <p className="truncate text-sm text-gray-500">
                {form.guest.name.trim() ? `For ${form.guest.name.trim()} · ` : ''}{form.durationNights}N / {form.durationDays}D
                {' · '}
                {dirty ? <span className="font-medium text-amber-600">Unsaved changes</span> : saved ? <span className="text-emerald-600">All changes saved</span> : 'Fill in the steps below'}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" className="h-9 rounded-xl bg-white dark:bg-gray-800" onClick={() => (wide ? setSidePreview((s) => !s) : setPreviewOpen(true))}>
              <Eye className="h-4 w-4 mr-1.5" />{wide && sidePreview ? 'Hide preview' : 'Preview'}
            </Button>
            <Button variant="outline" className="h-9 rounded-xl bg-white dark:bg-gray-800" onClick={viewPage} disabled={saving} title="Save and open the customer's page">
              <ExternalLink className="h-4 w-4 sm:mr-1.5" /><span className="hidden sm:inline">Open</span>
            </Button>
            <Button variant="outline" className="h-9 rounded-xl bg-white dark:bg-gray-800" onClick={copyLink} disabled={saving} title="Save and copy the customer link">
              <Copy className="h-4 w-4 sm:mr-1.5" /><span className="hidden sm:inline">Copy link</span>
            </Button>
            <Button
              variant="outline"
              className="h-9 rounded-xl border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300"
              onClick={sendWhatsApp}
              disabled={saving || !form.guest.phone.trim()}
              title={form.guest.phone.trim() ? 'Save and send on WhatsApp' : 'Add the guest phone number first (Guest & Price step)'}
            >
              <MessageCircle className="h-4 w-4 sm:mr-1.5" /><span className="hidden sm:inline">WhatsApp</span>
            </Button>
            <Button variant="outline" className="h-9 rounded-xl bg-white dark:bg-gray-800" onClick={downloadPdf} disabled={saving || downloading}>
              {downloading ? <Loader2 className="h-4 w-4 sm:mr-1.5 animate-spin" /> : <Download className="h-4 w-4 sm:mr-1.5" />}
              <span className="hidden sm:inline">{downloading ? 'Preparing…' : 'PDF'}</span>
            </Button>
            <Button className="relative h-9 rounded-xl bg-blue-600 px-4 text-white hover:bg-blue-700" onClick={save} disabled={saving} title="Save (Ctrl+S)">
              {saving ? <Loader2 className="h-4 w-4 mr-1.5 animate-spin" /> : <Save className="h-4 w-4 mr-1.5" />}Save
              {dirty && !saving && <span className="absolute -right-1 -top-1 h-3 w-3 rounded-full border-2 border-gray-50 bg-amber-500 dark:border-gray-900" />}
            </Button>
          </div>
        </div>
      </div>

      <div className={cn('grid gap-6', showSide && 'grid-cols-[minmax(0,1fr)_440px]')}>
        <UploadQuotationContext.Provider value={savedId}>
        <div className="min-w-0 space-y-6">
          {/* ---------- start from a tour ---------- */}
          <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-blue-600 to-indigo-600 p-5 text-white shadow-sm">
            <Sparkles className="pointer-events-none absolute -right-4 -top-4 h-28 w-28 text-white/10" />
            <div className="relative flex flex-col gap-4 md:flex-row md:items-center">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/15"><Wand2 className="h-5 w-5" /></span>
              <div className="flex-1">
                <p className="font-semibold">{isNew && !form.title ? 'Start quickly from a tour' : 'Refill from a tour'}</p>
                <p className="text-sm text-blue-100">Copies the itinerary, hotels, inclusions, places and photos — then change anything for this guest.</p>
              </div>
              <select value="" onChange={(e) => applyTour(e.target.value)} className="h-10 rounded-xl border-0 bg-white px-3 text-sm text-gray-900 shadow-sm md:w-80">
                <option value="">Choose a tour…</option>
                {(['mine', 'site'] as const).map((group) => {
                  const list = tours.filter((t) => (group === 'mine') === !!t.mine);
                  if (!list.length) return null;
                  const label = group === 'mine' ? (isClientAccount ? 'Your tours' : 'Site tours') : 'Site tours';
                  return (
                    <optgroup key={group} label={label}>
                      {list.map((t) => <option key={t._id} value={t._id}>{t.title} ({t.durationNights}N/{t.durationDays}D)</option>)}
                    </optgroup>
                  );
                })}
              </select>
            </div>
          </div>

          {/* ---------- steps ---------- */}
          <nav className="rounded-2xl border border-gray-200/80 bg-white p-2 shadow-sm dark:border-gray-700 dark:bg-gray-800" aria-label="Quotation steps">
            <div className="grid grid-cols-2 gap-1 sm:grid-cols-4 2xl:grid-cols-7">
              {STEPS.map((s, i) => {
                const active = s.key === step;
                return (
                  <button
                    key={s.key}
                    type="button"
                    onClick={() => setStep(s.key)}
                    className={cn('flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-left transition',
                      active ? 'bg-blue-600 text-white shadow-sm' : 'text-gray-600 hover:bg-gray-50 dark:text-gray-300 dark:hover:bg-gray-700/50')}
                    aria-current={active ? 'step' : undefined}
                  >
                    <span className={cn('flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold',
                      active ? 'bg-white/20 text-white' : done[s.key] ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300' : 'bg-gray-100 text-gray-500 dark:bg-gray-700')}>
                      {done[s.key] && !active ? <Check className="h-4 w-4" /> : i + 1}
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-semibold">{s.label}</span>
                      <span className={cn('block truncate text-[11px]', active ? 'text-blue-100' : 'text-gray-400')}>{s.hint}</span>
                    </span>
                  </button>
                );
              })}
            </div>
            <div className="mx-2 mt-2 h-1 overflow-hidden rounded-full bg-gray-100 dark:bg-gray-700">
              <div className="h-full rounded-full bg-emerald-500 transition-all" style={{ width: `${(doneCount / (STEPS.length - 1)) * 100}%` }} />
            </div>
          </nav>

          {/* ---------- 1. trip & cover ---------- */}
          {step === 'trip' && (
            <>
              <Section icon={MapPinned} title="Trip details" description="The big title, tagline and route printed on the cover page.">
                <div className="grid gap-4 md:grid-cols-2">
                  <Field label="Destination / trip title *" hint="e.g. Kashmir"><Input className={inputCls} value={form.title} onChange={(e) => set('title', e.target.value)} placeholder="Kashmir" /></Field>
                  <Field label="Cover tagline" hint="Script line above the title"><Input className={inputCls} value={form.tagline} onChange={(e) => set('tagline', e.target.value)} placeholder="Paradise found..!" /></Field>
                </div>
                <Field label="Route" hint="Separate places with | — shown under the title"><Input className={inputCls} value={form.route} onChange={(e) => set('route', e.target.value)} placeholder="Srinagar | Gulmarg | Pahalgam | Sonmarg" /></Field>
                <div className="grid gap-4 sm:grid-cols-3">
                  <Field label="Nights"><Stepper value={form.durationNights} onChange={(n) => setForm((f) => ({ ...f, durationNights: n, durationDays: n + 1 }))} /></Field>
                  <Field label="Days"><Stepper value={form.durationDays} min={1} onChange={(n) => set('durationDays', n)} /></Field>
                  <Field label="Hotel category">
                    <Input className={inputCls} value={form.hotelCategory} onChange={(e) => set('hotelCategory', e.target.value)} list="hotel-categories" placeholder="3 Star" />
                    <datalist id="hotel-categories">{['3 Star', '4 Star', '5 Star', 'Deluxe', 'Premium', 'Luxury', 'Houseboat', 'Budget'].map((c) => <option key={c} value={c} />)}</datalist>
                  </Field>
                </div>
              </Section>

              <div className="grid gap-6 xl:grid-cols-2">
                <Section icon={Sparkles} title="Cover photo" description="Full-page background of the first page.">
                  <ImageField hint="Use a large photo, at least 1600px wide." value={form.coverImage} onChange={(v) => set('coverImage', v)} aspect="h-36 w-28" large />
                </Section>
                <Section icon={MapPin} title="Destination intro page" description="A photo and a short story about the place.">
                  <ImageField hint="Fills the left half of the page — portrait works best." value={form.intro.image} onChange={(v) => set('intro', { ...form.intro, image: v })} aspect="h-36 w-28" large />
                </Section>
              </div>

              <Section icon={ScrollText} title="Intro text" description="Shown beside the intro photo.">
                <Field label="Headline"><Input className={inputCls} value={form.intro.title} onChange={(e) => set('intro', { ...form.intro, title: e.target.value })} placeholder="Kashmir, the Crown Jewel of India, transforms with every season." /></Field>
                <Field label="Text" hint="Put each point on its own line to show bullets."><Textarea rows={6} className="rounded-xl bg-white dark:bg-gray-900" value={form.intro.text} onChange={(e) => set('intro', { ...form.intro, text: e.target.value })} /></Field>
              </Section>
            </>
          )}

          {/* ---------- 2. guest & price ---------- */}
          {step === 'guest' && (
            <>
              <Section icon={Users} title="Guest" description="Who this quotation is for.">
                <div className="grid gap-4 md:grid-cols-3">
                  <Field label="Guest name"><Input className={inputCls} value={form.guest.name} onChange={(e) => setGuest('name', e.target.value)} placeholder="Mr. Sharma" /></Field>
                  <Field label="Phone / WhatsApp" hint="Not printed — used for the WhatsApp button"><Input className={inputCls} type="tel" value={form.guest.phone} onChange={(e) => setGuest('phone', e.target.value)} placeholder="98765 43210" /></Field>
                  <Field label="Email" hint="Not printed"><Input className={inputCls} type="email" value={form.guest.email} onChange={(e) => setGuest('email', e.target.value)} /></Field>
                </div>
                <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-4">
                  <Field label="Adults"><Stepper value={form.guest.adults} onChange={(n) => setGuest('adults', n)} /></Field>
                  <Field label="Children"><Stepper value={form.guest.children} onChange={(n) => setGuest('children', n)} /></Field>
                  <Field label="Rooms"><Input className={inputCls} value={form.guest.rooms} onChange={(e) => setGuest('rooms', e.target.value)} placeholder="2 Double rooms" /></Field>
                  <Field label="Travel date" hint="e.g. 25 March 2027"><Input className={inputCls} value={form.guest.travelDate} onChange={(e) => setGuest('travelDate', e.target.value)} /></Field>
                </div>
                <div className="grid gap-4 md:grid-cols-3">
                  <Field label="Meal plan">
                    <Input className={inputCls} value={form.guest.mealPlan} onChange={(e) => setGuest('mealPlan', e.target.value)} list="meal-plans" placeholder="Breakfast & Dinner (MAP)" />
                    <datalist id="meal-plans">{['Room only (EP)', 'Breakfast only (CP)', 'Breakfast & Dinner (MAP)', 'All meals (AP)'].map((m) => <option key={m} value={m} />)}</datalist>
                  </Field>
                  <Field label="Pick-up point"><Input className={inputCls} value={form.guest.pickup} onChange={(e) => setGuest('pickup', e.target.value)} placeholder="Jammu Railway Station" /></Field>
                  <Field label="Drop point"><Input className={inputCls} value={form.guest.drop} onChange={(e) => setGuest('drop', e.target.value)} /></Field>
                </div>
              </Section>

              <Section icon={IndianRupee} title="Price" description="Leave the package price at 0 to show “On request”.">
                <div className="grid gap-4 md:grid-cols-3">
                  <Field label="Package price">
                    <div className="relative">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-gray-400">₹</span>
                      <Input className={cn(inputCls, 'pl-7 font-semibold')} type="number" min={0} value={form.price} onChange={(e) => set('price', Number(e.target.value))} />
                    </div>
                  </Field>
                  <Field label="Price label">
                    <select className={selectCls} value={['Per Person', 'Per Couple', 'Per Family', 'Total'].includes(form.priceLabel) ? form.priceLabel : '__custom'} onChange={(e) => set('priceLabel', e.target.value === '__custom' ? '' : e.target.value)}>
                      {['Per Person', 'Per Couple', 'Per Family', 'Total'].map((l) => <option key={l} value={l}>{l}</option>)}
                      <option value="__custom">Other…</option>
                    </select>
                    {!['Per Person', 'Per Couple', 'Per Family', 'Total'].includes(form.priceLabel) && (
                      <Input className={cn(inputCls, 'mt-2')} value={form.priceLabel} onChange={(e) => set('priceLabel', e.target.value)} placeholder="e.g. Per Room" autoFocus />
                    )}
                  </Field>
                  <Field label="Total package cost" hint="Optional">
                    <div className="relative">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-gray-400">₹</span>
                      <Input className={cn(inputCls, 'pl-7')} type="number" min={0} value={form.totalPrice} onChange={(e) => set('totalPrice', e.target.value)} />
                    </div>
                    {form.priceLabel === 'Per Person' && Number(form.price) > 0 && Number(form.guest.adults) > 0 && (
                      <button type="button" className="mt-1 text-xs text-blue-600 hover:underline" onClick={() => set('totalPrice', String(Number(form.price) * Number(form.guest.adults)))}>
                        Use ₹{(Number(form.price) * Number(form.guest.adults)).toLocaleString('en-IN')} ({form.guest.adults} adults × ₹{Number(form.price).toLocaleString('en-IN')})
                      </button>
                    )}
                  </Field>
                </div>
                <Field label="Price note" hint="Optional, e.g. GST 5% extra · Valid till 31 Jan"><Input className={inputCls} value={form.priceNote} onChange={(e) => set('priceNote', e.target.value)} /></Field>
              </Section>
            </>
          )}

          {/* ---------- 3. day-wise plan ---------- */}
          {step === 'itinerary' && (
            <div className="space-y-4">
              {form.days.map((d, i) => (
                <div key={i} className="relative flex gap-4">
                  <div className="flex flex-col items-center">
                    <span className="flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-2xl bg-blue-600 text-white shadow-sm">
                      <span className="text-[10px] font-medium uppercase leading-none opacity-80">Day</span>
                      <span className="text-lg font-bold leading-tight">{i + 1}</span>
                    </span>
                    {i < form.days.length - 1 && <span className="mt-2 w-0.5 flex-1 rounded bg-blue-100 dark:bg-blue-950" />}
                  </div>
                  <div className="min-w-0 flex-1 rounded-2xl border border-gray-200/80 bg-white p-5 shadow-sm dark:border-gray-700 dark:bg-gray-800">
                    <div className="mb-3 flex items-center gap-2">
                      <Input className={cn(inputCls, 'flex-1 font-semibold')} value={d.title} onChange={(e) => updateDay(i, { title: e.target.value })} placeholder="Title, e.g. Arrival & transfer to hotel in Srinagar" />
                      <div className="flex shrink-0">
                        <Button type="button" variant="ghost" size="icon" disabled={i === 0} onClick={() => moveDay(i, -1)} aria-label="Move up" title="Move up"><ArrowUp className="h-4 w-4" /></Button>
                        <Button type="button" variant="ghost" size="icon" disabled={i === form.days.length - 1} onClick={() => moveDay(i, 1)} aria-label="Move down" title="Move down"><ArrowDown className="h-4 w-4" /></Button>
                        <Button type="button" variant="ghost" size="icon" onClick={() => set('days', [...form.days.slice(0, i + 1), { ...d, images: [...d.images] }, ...form.days.slice(i + 1)])} aria-label="Duplicate day" title="Duplicate day"><CopyPlus className="h-4 w-4" /></Button>
                        <Button type="button" variant="ghost" size="icon" className="text-red-600" disabled={form.days.length === 1} onClick={() => set('days', form.days.filter((_, j) => j !== i))} aria-label="Remove day" title="Remove day"><Trash2 className="h-4 w-4" /></Button>
                      </div>
                    </div>
                    <Textarea rows={5} className="rounded-xl bg-white dark:bg-gray-900" value={d.description} onChange={(e) => updateDay(i, { description: e.target.value })} placeholder="What happens on this day. Put each point on its own line to show bullets." />
                    <div className="mt-4 grid gap-4 md:grid-cols-2">
                      <Field label="Overnight stay"><Input className={inputCls} value={d.stay} onChange={(e) => updateDay(i, { stay: e.target.value })} placeholder="Hotel Sideeq Palace, Srinagar" /></Field>
                      <Field label="Meals"><MealChips value={d.meals} onChange={(v) => updateDay(i, { meals: v })} /></Field>
                    </div>
                    <div className="mt-4">
                      <ImageListField label="Photos for this day (up to 3)" value={d.images} onChange={(v) => updateDay(i, { images: v })} max={3} />
                    </div>
                  </div>
                </div>
              ))}
              <Button type="button" variant="outline" className="ml-16 h-10 rounded-xl border-dashed" onClick={() => set('days', [...form.days, { ...emptyDay }])}>
                <Plus className="h-4 w-4 mr-1" /> Add day {form.days.length + 1}
              </Button>
            </div>
          )}

          {/* ---------- 4. hotels & car ---------- */}
          {step === 'hotels' && (
            <>
              <Section
                icon={Hotel}
                title="Hotels"
                description="Each hotel prints as a card with photo, stars, nights and a Google Maps link."
                actions={<Button type="button" variant="outline" size="sm" className="rounded-lg" onClick={() => set('hotels', [...form.hotels, { ...emptyHotel }])}><Plus className="h-4 w-4 mr-1" />Add hotel</Button>}
              >
                {form.hotels.length === 0 && (
                  <button type="button" onClick={() => set('hotels', [{ ...emptyHotel }])} className="flex w-full flex-col items-center gap-2 rounded-xl border-2 border-dashed border-gray-200 py-10 text-gray-500 hover:border-blue-300 hover:text-blue-600 dark:border-gray-700">
                    <Hotel className="h-8 w-8" /><span className="font-medium">Add the first hotel</span>
                  </button>
                )}
                {form.hotels.map((h, i) => (
                  <div key={i} className="rounded-xl border border-gray-200 p-4 dark:border-gray-700">
                    <div className="mb-3 flex items-center justify-between">
                      <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-blue-700 dark:bg-blue-950/50 dark:text-blue-300">Hotel {i + 1}</span>
                      <Button type="button" variant="ghost" size="sm" className="text-red-600" onClick={() => set('hotels', form.hotels.filter((_, j) => j !== i))}><Trash2 className="h-4 w-4 mr-1" />Remove</Button>
                    </div>
                    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
                      <div className="space-y-4">
                        <div className="grid gap-4 sm:grid-cols-2">
                          <Field label="Hotel name *"><Input className={inputCls} value={h.name} onChange={(e) => updateHotel(i, { name: e.target.value })} /></Field>
                          <Field label="Location"><Input className={inputCls} value={h.location} onChange={(e) => updateHotel(i, { location: e.target.value })} placeholder="Srinagar" /></Field>
                        </div>
                        <Field label="Stars"><StarPicker value={h.starRating} onChange={(n) => updateHotel(i, { starRating: n })} /></Field>
                        <div className="grid gap-4 sm:grid-cols-2">
                          <Field label="Nights"><Stepper value={h.nights} onChange={(n) => updateHotel(i, { nights: n })} /></Field>
                          <Field label="Room type"><Input className={inputCls} value={h.roomType} onChange={(e) => updateHotel(i, { roomType: e.target.value })} placeholder="Deluxe Double" /></Field>
                        </div>
                      </div>
                      <div className="space-y-4">
                        <ImageField label="Hotel photo" value={h.image} onChange={(v) => updateHotel(i, { image: v })} />
                        <Field label="Google Maps link" hint="Shown as “View on Google Maps” in the quotation and PDF">
                          <Input className={inputCls} type="url" value={h.googleMapLink} onChange={(e) => updateHotel(i, { googleMapLink: e.target.value })} placeholder="https://maps.app.goo.gl/..." />
                        </Field>
                      </div>
                    </div>
                  </div>
                ))}
              </Section>

              <Section icon={CarFront} title="Vehicle" description="Leave the name empty to hide the vehicle card.">
                <div className="grid gap-4 lg:grid-cols-2">
                  <div className="space-y-4">
                    <Field label="Vehicle"><Input className={inputCls} value={form.vehicle.name} onChange={(e) => set('vehicle', { ...form.vehicle, name: e.target.value })} placeholder="Tempo Traveller 13 Seater" /></Field>
                    <Field label="Description"><Input className={inputCls} value={form.vehicle.description} onChange={(e) => set('vehicle', { ...form.vehicle, description: e.target.value })} placeholder="Non-AC, pick-up & drop and all sightseeing" /></Field>
                  </div>
                  <ImageField label="Vehicle photo" value={form.vehicle.image} onChange={(v) => set('vehicle', { ...form.vehicle, image: v })} />
                </div>
              </Section>
            </>
          )}

          {/* ---------- 5. inclusions & sights ---------- */}
          {step === 'inex' && (
            <>
              <Section icon={ListChecks} title="Inclusions & exclusions" description="One item per line.">
                <div className="grid gap-4 md:grid-cols-2">
                  <ListBox label="✓ Included" tone="green" value={form.inclusions} onChange={(v) => set('inclusions', v)} placeholder={'Accommodation on twin sharing\nBreakfast & dinner\nAll transfers by private car'} />
                  <ListBox label="✕ Not included" tone="red" value={form.exclusions} onChange={(v) => set('exclusions', v)} placeholder={'Air / train fare\nPony & sledge rides\nPersonal expenses'} />
                </div>
              </Section>

              <Section
                icon={MapPin}
                title="Scenic sites / tourist spots"
                description="Photo grid with names — 3, 6 or 9 look best."
                actions={<Button type="button" variant="outline" size="sm" className="rounded-lg" onClick={() => set('sights', [...form.sights, { name: '', image: '' }])}><Plus className="h-4 w-4 mr-1" />Add site</Button>}
              >
                {form.sights.length === 0 ? (
                  <button type="button" onClick={() => set('sights', [{ name: '', image: '' }])} className="flex w-full flex-col items-center gap-2 rounded-xl border-2 border-dashed border-gray-200 py-10 text-gray-500 hover:border-blue-300 hover:text-blue-600 dark:border-gray-700">
                    <MapPin className="h-8 w-8" /><span className="font-medium">Add the first site</span>
                  </button>
                ) : (
                  <div className="grid gap-4 md:grid-cols-2">
                    {form.sights.map((s, i) => (
                      <div key={i} className="space-y-3 rounded-xl border border-gray-200 p-4 dark:border-gray-700">
                        <div className="flex gap-2">
                          <Input className={inputCls} value={s.name} onChange={(e) => updateSight(i, { name: e.target.value })} placeholder="e.g. Dal Lake" />
                          <Button type="button" variant="ghost" size="icon" className="h-10 w-10 text-red-600" onClick={() => set('sights', form.sights.filter((_, j) => j !== i))} aria-label="Remove site"><Trash2 className="h-4 w-4" /></Button>
                        </div>
                        <ImageField value={s.image} onChange={(v) => updateSight(i, { image: v })} />
                      </div>
                    ))}
                  </div>
                )}
              </Section>
            </>
          )}

          {/* ---------- 6. policies & pages ---------- */}
          {step === 'policies' && (
            <>
              <Section icon={ScrollText} title="Pages in this PDF" description="Switch off any page you don't want this guest to see.">
                <div className="grid gap-3 md:grid-cols-2">
                  {(Object.keys(SECTION_LABELS) as (keyof QuotationSections)[]).map((k) => (
                    <label key={k} className={cn('flex cursor-pointer items-center gap-3 rounded-xl border p-3.5 transition', form.sections[k] ? 'border-blue-200 bg-blue-50/50 dark:border-blue-900 dark:bg-blue-950/20' : 'border-gray-200 dark:border-gray-700')}>
                      <span className="flex-1">
                        <span className="block text-sm font-medium">{SECTION_LABELS[k][0]}</span>
                        <span className="block text-xs text-gray-500">{SECTION_LABELS[k][1]}</span>
                      </span>
                      <Switch checked={form.sections[k]} onCheckedChange={(v) => set('sections', { ...form.sections, [k]: v })} />
                    </label>
                  ))}
                </div>
              </Section>

              <Section icon={ShieldCheck} title="Policies for this quotation" description="Leave a box empty to use your standard text from Settings → PDF Brochure. One point per line.">
                <div className="grid gap-4 lg:grid-cols-2">
                  {([
                    ['paymentPolicy', 'Payment policy'],
                    ['cancellationPolicy', 'Cancellation policy'],
                    ['terms', 'Terms & conditions'],
                    ['guidelines', 'Guidelines'],
                  ] as const).map(([key, label]) => (
                    <Field key={key} label={label}>
                      <Textarea rows={6} className="rounded-xl bg-white dark:bg-gray-900" value={form[key]} onChange={(e) => set(key, e.target.value)} placeholder={b[key].length ? `Using default:\n${b[key].slice(0, 3).join('\n')}${b[key].length > 3 ? '\n…' : ''}` : 'No default set in Settings'} />
                      {!form[key] && b[key].length > 0 && (
                        <button type="button" className="mt-1 text-xs text-blue-600 hover:underline" onClick={() => set(key, b[key].join('\n'))}>Copy the default here to edit it for this guest</button>
                      )}
                    </Field>
                  ))}
                </div>
              </Section>
            </>
          )}

          {/* ---------- 7. documents ---------- */}
          {step === 'files' && (
            <Section icon={Paperclip} title="Supporting documents" description="Tickets, vouchers, ID copies or invoices for this quotation. Private — only your account can open them; they are not shown to the guest.">
              {savedId ? <QuotationDocuments quotationId={savedId} /> : (
                <div className="flex flex-col items-center gap-3 rounded-xl border-2 border-dashed border-gray-200 py-10 text-center dark:border-gray-700">
                  <Paperclip className="h-8 w-8 text-gray-300" />
                  <p className="text-sm text-gray-500">Save the quotation first, then attach documents to it.</p>
                  <Button type="button" className="rounded-xl bg-blue-600 text-white hover:bg-blue-700" onClick={save} disabled={saving}><Save className="h-4 w-4 mr-1.5" />Save quotation</Button>
                </div>
              )}
            </Section>
          )}

          {/* ---------- back / next ---------- */}
          <div className="flex items-center justify-between pb-6">
            <Button type="button" variant="outline" className="h-10 rounded-xl" disabled={stepIndex === 0} onClick={() => setStep(STEPS[stepIndex - 1].key)}>
              <ArrowLeft className="h-4 w-4 mr-1.5" />{stepIndex > 0 ? STEPS[stepIndex - 1].label : 'Back'}
            </Button>
            {stepIndex < STEPS.length - 1 ? (
              <Button type="button" className="h-10 rounded-xl bg-blue-600 text-white hover:bg-blue-700" onClick={() => setStep(STEPS[stepIndex + 1].key)}>
                {STEPS[stepIndex + 1].label}<ArrowRight className="h-4 w-4 ml-1.5" />
              </Button>
            ) : (
              <Button type="button" className="h-10 rounded-xl bg-emerald-600 text-white hover:bg-emerald-700" onClick={downloadPdf} disabled={saving || downloading}>
                {downloading ? <Loader2 className="h-4 w-4 mr-1.5 animate-spin" /> : <Download className="h-4 w-4 mr-1.5" />}Save & download PDF
              </Button>
            )}
          </div>
        </div>
        </UploadQuotationContext.Provider>

        {/* ---------- live preview (wide screens) ---------- */}
        {showSide && (
          <aside className="min-w-0">
            <div className="sticky top-40 overflow-hidden rounded-2xl border border-gray-200/80 bg-white shadow-sm dark:border-gray-700 dark:bg-gray-800">
              <div className="flex items-center justify-between border-b border-gray-100 px-4 py-2.5 dark:border-gray-700">
                <span className="flex items-center gap-2 text-sm font-semibold"><Eye className="h-4 w-4 text-blue-600" />Live preview</span>
                <button type="button" onClick={() => setPreviewOpen(true)} className="text-xs font-medium text-blue-600 hover:underline">Enlarge</button>
              </div>
              <div className="overflow-y-auto bg-slate-200 py-4 dark:bg-slate-900" style={{ maxHeight: 'calc(100vh - 13rem)' }}>
                <div style={{ zoom: 0.5 }}>
                  <QuotationDocument quotation={deferredPreview} settings={settings} />
                </div>
              </div>
            </div>
          </aside>
        )}
      </div>

      {/* ---------- full preview ---------- */}
      <Dialog open={previewOpen} onOpenChange={setPreviewOpen}>
        <DialogContent className="max-w-[min(64rem,calc(100%-2rem))] gap-0 p-0 overflow-hidden">
          <div className="flex items-center justify-between border-b px-5 py-3 pr-12 dark:border-gray-700">
            <DialogTitle className="flex items-center gap-2 text-base"><Eye className="h-4 w-4 text-blue-600" />Preview — exactly what the guest will see</DialogTitle>
          </div>
          {previewOpen && (
            <div className="overflow-y-auto bg-slate-200 py-6 dark:bg-slate-900" style={{ maxHeight: '82vh' }}>
              <div style={{ zoom: 0.75 }}>
                <QuotationDocument quotation={deferredPreview} settings={settings} />
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
