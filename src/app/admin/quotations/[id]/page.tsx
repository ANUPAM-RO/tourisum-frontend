'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { ArrowDown, ArrowLeft, ArrowUp, Copy, Download, ExternalLink, Loader2, MessageCircle, Plus, Save, Trash2, Wand2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ImageField, ImageListField } from '@/components/admin/ImageField';
import { downloadQuotationPdf } from '@/lib/downloadPdf';
import QuotationDocument from '@/components/quotation/QuotationDocument';
import { useSiteSettings } from '@/lib/hooks';
import quotationService, { quotationLink } from '@/services/quotationService';
import tourService from '@/services/tourService';
import type { Quotation, QuotationInput, QuotationSections, QuotationStatus, Tour } from '@/types';

interface DayRow { title: string; description: string; images: string[]; stay: string; meals: string }
interface HotelRow { name: string; location: string; image: string; starRating: number; nights: number; roomType: string }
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
const emptyHotel: HotelRow = { name: '', location: '', image: '', starRating: 3, nights: 1, roomType: '' };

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
    hotels: f.hotels.filter((h) => h.name.trim()).map((h) => ({ ...h, name: h.name.trim(), starRating: Number(h.starRating), nights: Number(h.nights) })),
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
    hotels: (t.hotels ?? []).map((h) => ({ ...emptyHotel, name: h.name, location: h.location, image: h.image, starRating: h.starRating })),
    sights: t.places.filter((p) => p.images?.length).map((p) => ({ name: p.name, image: p.images![0] })),
    inclusions: t.inclusions.join('\n'), exclusions: t.exclusions.join('\n'),
  };
}

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="text-sm font-medium mb-1 block">{label}</label>
      {children}
      {hint && <p className="text-xs text-gray-500 mt-1">{hint}</p>}
    </div>
  );
}

const SECTION_LABELS: Record<keyof QuotationSections, string> = {
  intro: 'Destination intro page', about: 'About the company page', hotels: 'Hotels', sights: 'Scenic sites',
  policies: 'Payment & cancellation policy', terms: 'Terms & conditions', guidelines: 'Guidelines', bank: 'Booking & bank details',
};

export default function QuotationEditorPage() {
  const { id } = useParams<{ id: string }>();
  const isNew = id === 'new';
  const router = useRouter();
  const { settings } = useSiteSettings();
  const [form, setForm] = useState<QForm>(emptyForm);
  const [saved, setSaved] = useState<Quotation | null>(null);
  const [tours, setTours] = useState<Tour[]>([]);
  const [loading, setLoading] = useState(!isNew);
  const [saving, setSaving] = useState(false);
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    tourService.getAllAdmin().then((r) => {
      setTours(r.data);
      // /admin/quotations/new?tour=<id> starts from that tour.
      const fromId = isNew ? new URLSearchParams(window.location.search).get('tour') : null;
      const tour = fromId && r.data.find((t) => t._id === fromId);
      if (tour) setForm(fromTour(tour));
    }).catch(() => toast.error('Failed to load tours'));
    if (!isNew) {
      quotationService.get(id)
        .then((r) => { setSaved(r.data); setForm(toForm(r.data)); })
        .catch(() => toast.error('Quotation not found'))
        .finally(() => setLoading(false));
    }
  }, [id, isNew]);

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
    toast.success('Filled from tour — review and customise each tab.');
  };

  const save = async (): Promise<Quotation | null> => {
    if (!form.title.trim()) { toast.error('Trip title is required (Trip & Cover tab)'); return null; }
    setSaving(true);
    try {
      const res = saved ? await quotationService.update(saved._id, toInput(form)) : await quotationService.create(toInput(form));
      setSaved(res.data);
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

  /** Saves first so the PDF includes the latest edits, then downloads it. */
  const viewPage = () => saveThenOpen((q) => quotationLink(q.shareToken));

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
    ...toInput(form),
    _id: saved?._id ?? 'preview', quoteNumber: saved?.quoteNumber ?? 'Q-NEW', shareToken: '',
    createdAt: saved?.createdAt ?? new Date().toISOString(), updatedAt: new Date().toISOString(),
  }), [form, saved]);

  if (loading) {
    return <div className="flex justify-center py-20"><Loader2 className="h-8 w-8 animate-spin text-blue-600" /></div>;
  }

  const b = settings.brochure;

  return (
    <div>
      <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 mb-6">
        <div className="flex items-center gap-3">
          <Link href="/admin/quotations" className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800" aria-label="Back"><ArrowLeft className="h-5 w-5" /></Link>
          <div>
            <h1 className="text-2xl font-bold">{saved ? `Quotation ${saved.quoteNumber}` : 'New Quotation'}</h1>
            <p className="text-gray-500 text-sm">Every text and image below appears in the customer&apos;s PDF.</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <select value={form.status} onChange={(e) => set('status', e.target.value as QuotationStatus)} className="h-9 rounded-md border border-input bg-transparent px-3 text-sm" aria-label="Status">
            <option value="draft">Draft</option><option value="sent">Sent</option><option value="confirmed">Confirmed</option><option value="cancelled">Cancelled</option>
          </select>
          <Button variant="outline" onClick={viewPage} disabled={saving}><ExternalLink className="h-4 w-4 mr-2" />View page</Button>
          <Button variant="outline" onClick={copyLink} disabled={saving}><Copy className="h-4 w-4 mr-2" />Copy link</Button>
          <Button variant="outline" onClick={sendWhatsApp} disabled={saving || !form.guest.phone.trim()} title={form.guest.phone.trim() ? '' : 'Add the guest phone number first'}>
            <MessageCircle className="h-4 w-4 mr-2" />WhatsApp guest
          </Button>
          <Button variant="outline" onClick={downloadPdf} disabled={saving || downloading}>
            {downloading ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Download className="h-4 w-4 mr-2" />}
            {downloading ? 'Preparing PDF…' : 'Download PDF'}
          </Button>
          <Button onClick={save} disabled={saving}>
            {saving ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Save className="h-4 w-4 mr-2" />}Save
          </Button>
        </div>
      </div>

      <Card className="border-0 mb-6">
        <CardContent className="p-4 flex flex-col md:flex-row md:items-center gap-3">
          <Wand2 className="h-5 w-5 text-blue-600 shrink-0" />
          <div className="flex-1 text-sm">
            <p className="font-medium">Start from a tour</p>
            <p className="text-gray-500">Copies the itinerary, hotels, inclusions, places and images — then customise anything for this guest.</p>
          </div>
          <select value="" onChange={(e) => applyTour(e.target.value)} className="h-9 md:w-80 rounded-md border border-input bg-transparent px-3 text-sm">
            <option value="">Choose a tour…</option>
            {tours.map((t) => <option key={t._id} value={t._id}>{t.title} ({t.durationNights}N/{t.durationDays}D)</option>)}
          </select>
        </CardContent>
      </Card>

      <Tabs defaultValue="trip" className="w-full">
        <TabsList className="flex w-full flex-wrap h-auto mb-6">
          <TabsTrigger value="trip">Trip & Cover</TabsTrigger>
          <TabsTrigger value="guest">Guest & Price</TabsTrigger>
          <TabsTrigger value="itinerary">Day-wise Plan</TabsTrigger>
          <TabsTrigger value="hotels">Hotels & Car</TabsTrigger>
          <TabsTrigger value="inex">Inclusions & Sights</TabsTrigger>
          <TabsTrigger value="policies">Policies & Pages</TabsTrigger>
          <TabsTrigger value="preview">Preview</TabsTrigger>
        </TabsList>

        <TabsContent value="trip">
          <Card className="border-0"><CardContent className="p-6 space-y-4">
            <div className="grid md:grid-cols-2 gap-4">
              <Field label="Destination / trip title *" hint="Big title on the cover, e.g. Kashmir"><Input value={form.title} onChange={(e) => set('title', e.target.value)} /></Field>
              <Field label="Cover tagline" hint="Script line above the title, e.g. Paradise found..!"><Input value={form.tagline} onChange={(e) => set('tagline', e.target.value)} /></Field>
            </div>
            <Field label="Route" hint="Shown under the title, e.g. Srinagar | Gulmarg | Pahalgam | Sonmarg"><Input value={form.route} onChange={(e) => set('route', e.target.value)} /></Field>
            <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
              <Field label="Nights"><Input type="number" min={0} value={form.durationNights} onChange={(e) => set('durationNights', Number(e.target.value))} /></Field>
              <Field label="Days"><Input type="number" min={1} value={form.durationDays} onChange={(e) => set('durationDays', Number(e.target.value))} /></Field>
              <Field label="Hotel category" hint="e.g. 3 Star, Deluxe, Houseboat"><Input value={form.hotelCategory} onChange={(e) => set('hotelCategory', e.target.value)} /></Field>
            </div>
            <ImageField label="Cover photo" hint="Full-page background of the first page. Use a large landscape/portrait photo (at least 1600px)." value={form.coverImage} onChange={(v) => set('coverImage', v)} aspect="h-28 w-20" />
            <div className="border-t pt-4 dark:border-gray-700 space-y-4">
              <h3 className="font-semibold">Destination intro page</h3>
              <Field label="Headline" hint="e.g. Kashmir, the Crown Jewel of India, transforms with every season."><Input value={form.intro.title} onChange={(e) => set('intro', { ...form.intro, title: e.target.value })} /></Field>
              <Field label="Text"><Textarea rows={6} value={form.intro.text} onChange={(e) => set('intro', { ...form.intro, text: e.target.value })} /></Field>
              <ImageField label="Intro photo" hint="Fills the left half of the page (portrait works best)." value={form.intro.image} onChange={(v) => set('intro', { ...form.intro, image: v })} aspect="h-28 w-20" />
            </div>
          </CardContent></Card>
        </TabsContent>

        <TabsContent value="guest">
          <Card className="border-0"><CardContent className="p-6 space-y-4">
            <h3 className="font-semibold">Guest</h3>
            <div className="grid md:grid-cols-3 gap-4">
              <Field label="Guest name"><Input value={form.guest.name} onChange={(e) => setGuest('name', e.target.value)} placeholder="Mr. Sharma" /></Field>
              <Field label="Phone / WhatsApp" hint="Not printed — used for the WhatsApp button"><Input value={form.guest.phone} onChange={(e) => setGuest('phone', e.target.value)} /></Field>
              <Field label="Email" hint="Not printed"><Input value={form.guest.email} onChange={(e) => setGuest('email', e.target.value)} /></Field>
              <Field label="Adults"><Input type="number" min={0} value={form.guest.adults} onChange={(e) => setGuest('adults', Number(e.target.value))} /></Field>
              <Field label="Children"><Input type="number" min={0} value={form.guest.children} onChange={(e) => setGuest('children', Number(e.target.value))} /></Field>
              <Field label="Rooms"><Input value={form.guest.rooms} onChange={(e) => setGuest('rooms', e.target.value)} placeholder="4 Double rooms" /></Field>
              <Field label="Meal plan"><Input value={form.guest.mealPlan} onChange={(e) => setGuest('mealPlan', e.target.value)} placeholder="Breakfast & Dinner (MAP)" /></Field>
              <Field label="Pick-up point"><Input value={form.guest.pickup} onChange={(e) => setGuest('pickup', e.target.value)} placeholder="Jammu Railway Station" /></Field>
              <Field label="Drop point"><Input value={form.guest.drop} onChange={(e) => setGuest('drop', e.target.value)} /></Field>
              <Field label="Travel date" hint="Free text, e.g. 25 March 2027 or End of March"><Input value={form.guest.travelDate} onChange={(e) => setGuest('travelDate', e.target.value)} /></Field>
            </div>
            <div className="border-t pt-4 dark:border-gray-700 space-y-4">
              <h3 className="font-semibold">Price</h3>
              <div className="grid md:grid-cols-3 gap-4">
                <Field label="Package price (₹)" hint="0 shows “On request”"><Input type="number" min={0} value={form.price} onChange={(e) => set('price', Number(e.target.value))} /></Field>
                <Field label="Price label"><Input value={form.priceLabel} onChange={(e) => set('priceLabel', e.target.value)} placeholder="Per Person" /></Field>
                <Field label="Total package cost (₹)" hint="Optional"><Input type="number" min={0} value={form.totalPrice} onChange={(e) => set('totalPrice', e.target.value)} /></Field>
              </div>
              <Field label="Price note" hint="Optional, e.g. GST 5% extra · Valid till 31 Jan"><Input value={form.priceNote} onChange={(e) => set('priceNote', e.target.value)} /></Field>
            </div>
          </CardContent></Card>
        </TabsContent>

        <TabsContent value="itinerary" className="space-y-4">
          {form.days.map((d, i) => (
            <Card key={i} className="border-0"><CardContent className="p-5 space-y-3">
              <div className="flex items-center justify-between">
                <p className="font-semibold">Day {i + 1}</p>
                <div className="flex gap-1">
                  <Button type="button" variant="ghost" size="icon" disabled={i === 0} onClick={() => moveDay(i, -1)} aria-label="Move up"><ArrowUp className="h-4 w-4" /></Button>
                  <Button type="button" variant="ghost" size="icon" disabled={i === form.days.length - 1} onClick={() => moveDay(i, 1)} aria-label="Move down"><ArrowDown className="h-4 w-4" /></Button>
                  <Button type="button" variant="ghost" size="icon" className="text-red-600" disabled={form.days.length === 1} onClick={() => set('days', form.days.filter((_, j) => j !== i))} aria-label="Remove day"><Trash2 className="h-4 w-4" /></Button>
                </div>
              </div>
              <Input value={d.title} onChange={(e) => updateDay(i, { title: e.target.value })} placeholder="Title, e.g. Arrival & transfer to hotel in Srinagar" />
              <Textarea rows={5} value={d.description} onChange={(e) => updateDay(i, { description: e.target.value })} placeholder="What happens on this day. Put each point on its own line to show bullets." />
              <div className="grid md:grid-cols-2 gap-3">
                <Input value={d.stay} onChange={(e) => updateDay(i, { stay: e.target.value })} placeholder="Overnight stay, e.g. Hotel Sideeq Palace, Srinagar" />
                <Input value={d.meals} onChange={(e) => updateDay(i, { meals: e.target.value })} placeholder="Meals, e.g. Breakfast, Dinner" />
              </div>
              <ImageListField label="Photos for this day (up to 3)" value={d.images} onChange={(v) => updateDay(i, { images: v })} max={3} />
            </CardContent></Card>
          ))}
          <Button type="button" variant="outline" onClick={() => set('days', [...form.days, { ...emptyDay }])}><Plus className="h-4 w-4 mr-1" /> Add day</Button>
        </TabsContent>

        <TabsContent value="hotels" className="space-y-4">
          <Card className="border-0"><CardContent className="p-6 space-y-4">
            <h3 className="font-semibold">Vehicle</h3>
            <div className="grid md:grid-cols-2 gap-4">
              <Field label="Vehicle" hint="Leave empty to hide the vehicle card"><Input value={form.vehicle.name} onChange={(e) => set('vehicle', { ...form.vehicle, name: e.target.value })} placeholder="Tempo Traveller 13 Seater" /></Field>
              <Field label="Description"><Input value={form.vehicle.description} onChange={(e) => set('vehicle', { ...form.vehicle, description: e.target.value })} placeholder="Non-AC, pick-up & drop and all sightseeing" /></Field>
            </div>
            <ImageField label="Vehicle photo" value={form.vehicle.image} onChange={(v) => set('vehicle', { ...form.vehicle, image: v })} />
          </CardContent></Card>
          {form.hotels.map((h, i) => (
            <Card key={i} className="border-0"><CardContent className="p-5 space-y-3">
              <div className="flex items-center justify-between">
                <p className="font-semibold">Hotel {i + 1}</p>
                <Button type="button" variant="ghost" size="icon" className="text-red-600" onClick={() => set('hotels', form.hotels.filter((_, j) => j !== i))} aria-label="Remove hotel"><Trash2 className="h-4 w-4" /></Button>
              </div>
              <div className="grid md:grid-cols-2 gap-3">
                <Field label="Hotel name *"><Input value={h.name} onChange={(e) => updateHotel(i, { name: e.target.value })} /></Field>
                <Field label="Location"><Input value={h.location} onChange={(e) => updateHotel(i, { location: e.target.value })} placeholder="Srinagar" /></Field>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <Field label="Stars">
                  <select value={h.starRating} onChange={(e) => updateHotel(i, { starRating: Number(e.target.value) })} className="h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm">
                    <option value={0}>Not rated</option>{[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n} star</option>)}
                  </select>
                </Field>
                <Field label="Nights"><Input type="number" min={0} value={h.nights} onChange={(e) => updateHotel(i, { nights: Number(e.target.value) })} /></Field>
                <Field label="Room type"><Input value={h.roomType} onChange={(e) => updateHotel(i, { roomType: e.target.value })} placeholder="Deluxe Double" /></Field>
              </div>
              <ImageField label="Hotel photo" value={h.image} onChange={(v) => updateHotel(i, { image: v })} />
            </CardContent></Card>
          ))}
          <Button type="button" variant="outline" onClick={() => set('hotels', [...form.hotels, { ...emptyHotel }])}><Plus className="h-4 w-4 mr-1" /> Add hotel</Button>
        </TabsContent>

        <TabsContent value="inex" className="space-y-4">
          <Card className="border-0"><CardContent className="p-6 space-y-4">
            <p className="text-sm text-gray-500">One item per line.</p>
            <div className="grid md:grid-cols-2 gap-4">
              <Field label="Inclusions"><Textarea rows={10} value={form.inclusions} onChange={(e) => set('inclusions', e.target.value)} /></Field>
              <Field label="Exclusions"><Textarea rows={10} value={form.exclusions} onChange={(e) => set('exclusions', e.target.value)} /></Field>
            </div>
          </CardContent></Card>
          <Card className="border-0"><CardContent className="p-6 space-y-4">
            <div>
              <h3 className="font-semibold">Scenic sites / tourist spots</h3>
              <p className="text-sm text-gray-500">Photo grid with names — 3, 6 or 9 look best.</p>
            </div>
            <div className="grid md:grid-cols-2 gap-4">
              {form.sights.map((s, i) => (
                <div key={i} className="rounded-lg border p-3 space-y-2 dark:border-gray-700">
                  <div className="flex gap-2">
                    <Input value={s.name} onChange={(e) => updateSight(i, { name: e.target.value })} placeholder="e.g. Dal Lake" />
                    <Button type="button" variant="ghost" size="icon" className="text-red-600" onClick={() => set('sights', form.sights.filter((_, j) => j !== i))} aria-label="Remove"><Trash2 className="h-4 w-4" /></Button>
                  </div>
                  <ImageField value={s.image} onChange={(v) => updateSight(i, { image: v })} />
                </div>
              ))}
            </div>
            <Button type="button" variant="outline" onClick={() => set('sights', [...form.sights, { name: '', image: '' }])}><Plus className="h-4 w-4 mr-1" /> Add site</Button>
          </CardContent></Card>
        </TabsContent>

        <TabsContent value="policies" className="space-y-4">
          <Card className="border-0"><CardContent className="p-6 space-y-3">
            <h3 className="font-semibold">Pages in this PDF</h3>
            <div className="grid md:grid-cols-2 gap-2">
              {(Object.keys(SECTION_LABELS) as (keyof QuotationSections)[]).map((k) => (
                <label key={k} className="flex items-center gap-2 text-sm">
                  <input type="checkbox" checked={form.sections[k]} onChange={(e) => set('sections', { ...form.sections, [k]: e.target.checked })} />
                  {SECTION_LABELS[k]}
                </label>
              ))}
            </div>
          </CardContent></Card>
          <Card className="border-0"><CardContent className="p-6 space-y-4">
            <div>
              <h3 className="font-semibold">Policies for this quotation</h3>
              <p className="text-sm text-gray-500">Leave a box empty to use your standard text from Settings → PDF Brochure. One point per line.</p>
            </div>
            {([
              ['paymentPolicy', 'Payment policy'],
              ['cancellationPolicy', 'Cancellation policy'],
              ['terms', 'Terms & conditions'],
              ['guidelines', 'Guidelines'],
            ] as const).map(([key, label]) => (
              <Field key={key} label={label}>
                <Textarea rows={5} value={form[key]} onChange={(e) => set(key, e.target.value)} placeholder={b[key].length ? `Using default:\n${b[key].slice(0, 3).join('\n')}${b[key].length > 3 ? '\n…' : ''}` : 'No default set in Settings'} />
                {!form[key] && b[key].length > 0 && (
                  <button type="button" className="text-xs text-blue-600 mt-1 hover:underline" onClick={() => set(key, b[key].join('\n'))}>Copy the default here to edit it for this guest</button>
                )}
              </Field>
            ))}
          </CardContent></Card>
        </TabsContent>

        <TabsContent value="preview">
          <p className="text-sm text-gray-500 mb-3">Live preview of the PDF (scaled down). Unsaved changes are included.</p>
          <div className="overflow-auto rounded-xl bg-slate-200 py-6" style={{ maxHeight: '80vh' }}>
            <div style={{ zoom: 0.6 }}>
              <QuotationDocument quotation={preview} settings={settings} />
            </div>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
