'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  CheckCircle2, Copy, CopyPlus, Download, Edit, ExternalLink, FileText, LayoutGrid, List, Loader2, Plus, Search, Send, Trash2, Users, X,
} from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import IconAction from '@/components/admin/IconAction';
import { useAuth } from '@/context/AuthContext';
import clientService from '@/services/clientService';
import { downloadQuotationPdf } from '@/lib/downloadPdf';
import { formatINR } from '@/lib/tours';
import { cn } from '@/lib/utils';
import quotationService, { quotationLink } from '@/services/quotationService';
import type { Client, Quotation, QuotationStatus } from '@/types';

/** The owning client's name, as the super admin's lists show it. */
const ownerLabel = (o: Quotation['owner']) => (o && typeof o === 'object' ? o.companyName || o.name : 'Admin');

/** Same colours as the status badge in the quotation editor. */
const STATUS_STYLE: Record<QuotationStatus, string> = {
  draft: 'bg-gray-100 text-gray-700 border-gray-200 dark:bg-gray-800 dark:text-gray-200 dark:border-gray-700',
  sent: 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/50 dark:text-blue-300 dark:border-blue-900',
  confirmed: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-900',
  cancelled: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-900',
};
const STATUSES: QuotationStatus[] = ['draft', 'sent', 'confirmed', 'cancelled'];
const statusName = (s: QuotationStatus) => s.charAt(0).toUpperCase() + s.slice(1);

type View = 'grid' | 'list';

const shortDate = (iso: string) => new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

/** Status shown as a coloured pill that can be changed in place. */
function StatusSelect({ value, onChange, className }: { value: QuotationStatus; onChange: (s: QuotationStatus) => void; className?: string }) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value as QuotationStatus)}
      onClick={(e) => e.stopPropagation()}
      className={cn('h-7 cursor-pointer rounded-full border px-2.5 text-xs font-semibold outline-none', STATUS_STYLE[value], className)}
      aria-label="Status"
    >
      {STATUSES.map((s) => <option key={s} value={s}>{statusName(s)}</option>)}
    </select>
  );
}

function StatCard({ icon: Icon, label, value, sub, tone }: { icon: React.ElementType; label: string; value: React.ReactNode; sub?: string; tone: string }) {
  return (
    <div className="flex items-center gap-4 rounded-2xl border border-gray-200/80 bg-white p-4 shadow-sm dark:border-gray-700 dark:bg-gray-800">
      <span className={cn('flex h-11 w-11 shrink-0 items-center justify-center rounded-xl', tone)}><Icon className="h-5 w-5" /></span>
      <div className="min-w-0">
        <p className="text-sm text-gray-500">{label}</p>
        <p className="truncate text-2xl font-bold text-gray-900 dark:text-white">{value}</p>
        {sub && <p className="truncate text-xs text-gray-400">{sub}</p>}
      </div>
    </div>
  );
}

export default function AdminQuotationsPage() {
  const [quotations, setQuotations] = useState<Quotation[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<QuotationStatus | 'all'>('all');
  const [view, setView] = useState<View>('grid');
  const [downloading, setDownloading] = useState<string | null>(null);
  const { isAdmin } = useAuth();
  const [client, setClient] = useState('');
  const [clients, setClients] = useState<Client[]>([]);
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');

  // ?client=<id> (from the Clients page) opens one client's quotations.
  useEffect(() => {
    const fromUrl = new URLSearchParams(window.location.search).get('client');
    if (fromUrl) setClient(fromUrl);
    if (isAdmin) clientService.getAll().then((r) => setClients(r.data)).catch(() => {});
  }, [isAdmin]);

  // Remember grid / list between visits.
  useEffect(() => {
    const saved = localStorage.getItem('quotations-view');
    if (saved === 'grid' || saved === 'list') setView(saved);
  }, []);
  const changeView = (v: View) => { setView(v); localStorage.setItem('quotations-view', v); };

  /** Loads every status for the search, so the counts stay right; the status filter is applied here. */
  const load = async () => {
    try {
      setQuotations((await quotationService.getAll({ search: search.trim() || undefined, client: isAdmin ? client : undefined, from, to })).data);
    } catch {
      toast.error('Failed to load quotations');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const t = setTimeout(load, 250);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search, client, from, to]);

  const counts = useMemo(() => {
    const c: Record<QuotationStatus | 'all', number> = { all: quotations.length, draft: 0, sent: 0, confirmed: 0, cancelled: 0 };
    quotations.forEach((q) => { c[q.status] += 1; });
    return c;
  }, [quotations]);
  const confirmedValue = useMemo(
    () => quotations.filter((q) => q.status === 'confirmed').reduce((sum, q) => sum + (q.totalPrice || q.price || 0), 0),
    [quotations]
  );
  const shown = status === 'all' ? quotations : quotations.filter((q) => q.status === status);

  const changeStatus = async (q: Quotation, next: QuotationStatus) => {
    const before = q.status;
    setQuotations((list) => list.map((x) => (x._id === q._id ? { ...x, status: next } : x)));
    try {
      await quotationService.update(q._id, { status: next });
      toast.success(`${q.quoteNumber} marked ${statusName(next).toLowerCase()}`);
    } catch {
      setQuotations((list) => list.map((x) => (x._id === q._id ? { ...x, status: before } : x)));
      toast.error('Failed to change status');
    }
  };

  const duplicate = async (q: Quotation) => {
    try {
      const res = await quotationService.duplicate(q._id);
      toast.success(`Copied as ${res.data.quoteNumber}`);
      load();
    } catch {
      toast.error('Failed to duplicate');
    }
  };

  const remove = async (q: Quotation) => {
    if (!confirm(`Delete quotation ${q.quoteNumber}? The customer link will stop working.`)) return;
    try {
      await quotationService.delete(q._id);
      toast.success('Quotation deleted');
      load();
    } catch {
      toast.error('Failed to delete');
    }
  };

  const download = async (q: Quotation) => {
    setDownloading(q._id);
    try {
      await downloadQuotationPdf(q.shareToken);
    } catch (error: any) {
      toast.error(error.message);
    } finally {
      setDownloading(null);
    }
  };

  const copyLink = async (q: Quotation) => {
    await navigator.clipboard.writeText(quotationLink(q.shareToken));
    toast.success('Customer link copied');
  };

  const actions = (q: Quotation) => (
    <div className="flex gap-0.5">
      <IconAction label={downloading === q._id ? 'Preparing PDF…' : 'Download PDF'} disabled={downloading === q._id} onClick={() => download(q)}>
        {downloading === q._id ? <Loader2 className="animate-spin" /> : <Download />}
      </IconAction>
      <IconAction label="View customer page" onClick={() => window.open(quotationLink(q.shareToken), '_blank')}><ExternalLink /></IconAction>
      <IconAction label="Copy customer link" onClick={() => copyLink(q)}><Copy /></IconAction>
      <IconAction label="Duplicate for another guest" onClick={() => duplicate(q)}><CopyPlus /></IconAction>
      <IconAction label="Delete" danger onClick={() => remove(q)}><Trash2 /></IconAction>
    </div>
  );

  const price = (q: Quotation) => (q.price
    ? <><span className="font-semibold text-gray-900 dark:text-white">{formatINR(q.price)}</span> <span className="text-xs text-gray-500">{q.priceLabel}</span></>
    : <span className="text-sm text-gray-400">On request</span>);

  return (
    <div className="space-y-6">
      {/* ---------- header ---------- */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-blue-600 to-indigo-600 p-6 text-white shadow-sm">
        <FileText className="pointer-events-none absolute -right-6 -top-6 h-36 w-36 text-white/10" />
        <div className="relative flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <h1 className="text-2xl font-bold md:text-3xl">Quotations & PDF</h1>
            <p className="mt-1 text-blue-100">Personalised tour plans for your customers — download as PDF or share a link.</p>
          </div>
          <Link href="/admin/quotations/new">
            <Button className="h-10 rounded-xl bg-white px-4 font-semibold text-blue-700 shadow-sm hover:bg-blue-50"><Plus className="h-4 w-4 mr-1.5" />New quotation</Button>
          </Link>
        </div>
      </div>

      {/* ---------- stats ---------- */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon={FileText} label="All quotations" value={counts.all} tone="bg-blue-50 text-blue-600 dark:bg-blue-950/50" />
        <StatCard icon={Edit} label="Drafts" value={counts.draft} sub="Not sent yet" tone="bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-300" />
        <StatCard icon={Send} label="Sent" value={counts.sent} sub="Waiting for the guest" tone="bg-indigo-50 text-indigo-600 dark:bg-indigo-950/50" />
        <StatCard icon={CheckCircle2} label="Confirmed" value={counts.confirmed} sub={confirmedValue ? `${formatINR(confirmedValue)} booked` : undefined} tone="bg-emerald-50 text-emerald-600 dark:bg-emerald-950/50" />
      </div>

      {/* ---------- toolbar ---------- */}
      <div className="flex flex-col gap-3 rounded-2xl border border-gray-200/80 bg-white p-3 shadow-sm lg:flex-row lg:flex-wrap lg:items-center dark:border-gray-700 dark:bg-gray-800">
        <div className="relative min-w-[16rem] flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
          <Input placeholder="Search by guest, phone, trip or quote number…" value={search} onChange={(e) => setSearch(e.target.value)} className="h-10 rounded-xl bg-white pl-9 pr-9 dark:bg-gray-900" />
          {search && (
            <button type="button" onClick={() => setSearch('')} className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1 text-gray-400 hover:text-gray-700" aria-label="Clear search"><X className="h-4 w-4" /></button>
          )}
        </div>
        {isAdmin && (
          <select value={client} onChange={(e) => setClient(e.target.value)} className="h-10 rounded-xl border border-input bg-white px-3 text-sm lg:w-48 dark:bg-gray-900" aria-label="Client">
            <option value="">All clients</option>
            <option value="own">My own (admin)</option>
            {clients.map((c) => <option key={c._id} value={c._id}>{c.companyName}</option>)}
          </select>
        )}
        <div className="flex items-center gap-1.5" title="Created between">
          <Input type="date" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} className="h-10 w-[9.5rem] rounded-xl bg-white text-sm dark:bg-gray-900" aria-label="From date" />
          <span className="text-gray-400">–</span>
          <Input type="date" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} className="h-10 w-[9.5rem] rounded-xl bg-white text-sm dark:bg-gray-900" aria-label="To date" />
          {(from || to) && <button type="button" onClick={() => { setFrom(''); setTo(''); }} className="rounded-md p-1 text-gray-400 hover:text-gray-700" aria-label="Clear dates"><X className="h-4 w-4" /></button>}
        </div>
        <div className="flex flex-wrap gap-1 rounded-xl bg-gray-100 p-1 dark:bg-gray-900">
          {(['all', ...STATUSES] as const).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setStatus(s)}
              className={cn('inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition',
                status === s ? 'bg-white text-gray-900 shadow-sm dark:bg-gray-700 dark:text-white' : 'text-gray-500 hover:text-gray-800 dark:hover:text-gray-200')}
            >
              {s === 'all' ? 'All' : statusName(s)}
              <span className={cn('rounded-full px-1.5 text-[11px]', status === s ? 'bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300' : 'bg-gray-200 text-gray-500 dark:bg-gray-800')}>{counts[s]}</span>
            </button>
          ))}
        </div>
        <div className="flex gap-1 rounded-xl bg-gray-100 p-1 dark:bg-gray-900">
          {([['grid', LayoutGrid, 'Card view'], ['list', List, 'List view']] as const).map(([v, Icon, label]) => (
            <button
              key={v} type="button" onClick={() => changeView(v)} aria-label={label} title={label}
              className={cn('rounded-lg p-2 transition', view === v ? 'bg-white text-blue-600 shadow-sm dark:bg-gray-700' : 'text-gray-500 hover:text-gray-800')}
            >
              <Icon className="h-4 w-4" />
            </button>
          ))}
        </div>
      </div>

      {/* ---------- content ---------- */}
      {loading ? (
        <div className="flex justify-center py-20"><Loader2 className="h-8 w-8 animate-spin text-blue-600" /></div>
      ) : shown.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-2xl border-2 border-dashed border-gray-200 bg-white py-16 text-center dark:border-gray-700 dark:bg-gray-800">
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-50 text-blue-600 dark:bg-blue-950/50"><FileText className="h-7 w-7" /></span>
          {search || status !== 'all' || client || from || to ? (
            <>
              <p className="font-semibold">No quotations match</p>
              <p className="text-sm text-gray-500">Try another search or status.</p>
              <Button variant="outline" className="rounded-xl" onClick={() => { setSearch(''); setStatus('all'); setClient(''); setFrom(''); setTo(''); }}>Clear filters</Button>
            </>
          ) : (
            <>
              <p className="font-semibold">No quotations yet</p>
              <p className="max-w-sm text-sm text-gray-500">Create one from scratch, or use &ldquo;Create PDF&rdquo; on any tour to start with its itinerary and photos.</p>
              <Link href="/admin/quotations/new"><Button className="rounded-xl bg-blue-600 text-white hover:bg-blue-700"><Plus className="h-4 w-4 mr-1.5" />New quotation</Button></Link>
            </>
          )}
        </div>
      ) : view === 'grid' ? (
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {shown.map((q) => (
            <div key={q._id} className="group flex flex-col overflow-hidden rounded-2xl border border-gray-200/80 bg-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-md dark:border-gray-700 dark:bg-gray-800">
              <Link href={`/admin/quotations/${q._id}`} className="relative block aspect-[16/9] overflow-hidden bg-gradient-to-br from-blue-100 to-indigo-100 dark:from-blue-950 dark:to-indigo-950">
                {q.coverImage
                  ? <img src={q.coverImage} alt="" className="h-full w-full object-cover transition duration-500 group-hover:scale-105" />
                  : <span className="flex h-full items-center justify-center"><FileText className="h-10 w-10 text-blue-300" /></span>}
                <span className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-transparent" />
                <span className="absolute left-3 top-3 rounded-md bg-black/40 px-2 py-0.5 font-mono text-xs text-white backdrop-blur">{q.quoteNumber}</span>
                <span className="absolute right-3 top-3 rounded-full bg-white/90 px-2 py-0.5 text-xs font-semibold text-gray-800">{q.durationNights}N / {q.durationDays}D</span>
                {isAdmin && <span className="absolute left-3 top-10 max-w-[70%] truncate rounded-md bg-blue-600/90 px-2 py-0.5 text-[11px] font-semibold text-white">{ownerLabel(q.owner)}</span>}
                <span className="absolute bottom-3 left-3 right-3">
                  <span className="block truncate text-lg font-bold text-white drop-shadow">{q.title}</span>
                  {q.route && <span className="block truncate text-xs text-white/80">{q.route}</span>}
                </span>
              </Link>
              <div className="flex flex-1 flex-col gap-3 p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="flex items-center gap-1.5 truncate text-sm font-medium"><Users className="h-3.5 w-3.5 shrink-0 text-gray-400" />{q.guest.name || <span className="text-gray-400">No guest name</span>}</p>
                    {q.guest.phone && <p className="truncate pl-5 text-xs text-gray-500">{q.guest.phone}</p>}
                  </div>
                  <StatusSelect value={q.status} onChange={(s) => changeStatus(q, s)} />
                </div>
                <div className="flex items-baseline justify-between gap-2">
                  <p className="truncate">{price(q)}</p>
                  <p className="shrink-0 text-xs text-gray-400">{shortDate(q.updatedAt)}</p>
                </div>
                <div className="mt-auto flex items-center justify-between border-t border-gray-100 pt-3 dark:border-gray-700">
                  {actions(q)}
                  <Link href={`/admin/quotations/${q._id}`}>
                    <Button size="sm" className="h-8 rounded-lg bg-blue-600 text-white hover:bg-blue-700"><Edit className="h-3.5 w-3.5 mr-1" />Edit</Button>
                  </Link>
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-gray-200/80 bg-white shadow-sm dark:border-gray-700 dark:bg-gray-800">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="border-b border-gray-100 bg-gray-50/80 dark:border-gray-700 dark:bg-gray-900/40">
                <tr>
                  {['Quotation', ...(isAdmin ? ['Client'] : []), 'Guest', 'Price', 'Status', 'Updated', ''].map((h) => (
                    <th key={h} className="px-5 py-3 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                {shown.map((q) => (
                  <tr key={q._id} className="transition hover:bg-blue-50/40 dark:hover:bg-gray-700/40">
                    <td className="px-5 py-3">
                      <Link href={`/admin/quotations/${q._id}`} className="flex items-center gap-3">
                        {q.coverImage
                          ? <img src={q.coverImage} alt="" className="h-12 w-16 rounded-lg object-cover" />
                          : <span className="flex h-12 w-16 items-center justify-center rounded-lg bg-blue-50 dark:bg-blue-950/50"><FileText className="h-5 w-5 text-blue-600" /></span>}
                        <span className="min-w-0">
                          <span className="block truncate font-semibold text-gray-900 hover:text-blue-600 dark:text-white">{q.title}</span>
                          <span className="block text-xs text-gray-500"><span className="font-mono">{q.quoteNumber}</span> · {q.durationNights}N/{q.durationDays}D</span>
                        </span>
                      </Link>
                    </td>
                    {isAdmin && <td className="px-5 py-3 text-sm font-medium text-blue-700 dark:text-blue-300">{ownerLabel(q.owner)}</td>}
                    <td className="px-5 py-3 text-sm">
                      <p className="font-medium">{q.guest.name || '—'}</p>
                      <p className="text-xs text-gray-500">{q.guest.phone}</p>
                    </td>
                    <td className="px-5 py-3 text-sm">{price(q)}</td>
                    <td className="px-5 py-3"><StatusSelect value={q.status} onChange={(s) => changeStatus(q, s)} /></td>
                    <td className="px-5 py-3 text-sm text-gray-500">{shortDate(q.updatedAt)}</td>
                    <td className="px-5 py-3">
                      <div className="flex items-center justify-end gap-1">
                        {actions(q)}
                        <IconAction label="Edit quotation" href={`/admin/quotations/${q._id}`}><Edit /></IconAction>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
