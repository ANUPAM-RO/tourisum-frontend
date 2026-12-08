'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight, CheckCircle2, Clock, Compass, FileText, FolderOpen, History, ImageIcon, Loader2, MapPin, Palette, Plus, XCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/context/AuthContext';
import dashboardService from '@/services/dashboardService';
import { formatINR } from '@/lib/tours';
import { cn } from '@/lib/utils';
import type { ActivityEntry, QuotationDashboard, QuotationStatus } from '@/types';

const STATUS_STYLE: Record<QuotationStatus, string> = {
  draft: 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-200',
  sent: 'bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300',
  confirmed: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300',
  cancelled: 'bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300',
};
/** Dashboard wording: a sent quotation is pending the guest's answer. */
const STATUS_LABEL: Record<QuotationStatus, string> = { draft: 'Draft', sent: 'Pending', confirmed: 'Approved', cancelled: 'Rejected' };

export const timeAgo = (iso: string) => {
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  if (s < 7 * 86400) return `${Math.floor(s / 86400)} d ago`;
  return new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
};

function Stat({ icon: Icon, label, value, hint, tone, href }: { icon: React.ElementType; label: string; value: React.ReactNode; hint?: string; tone: string; href?: string }) {
  const body = (
    <div className="flex h-full items-center gap-4 rounded-2xl border border-gray-200/80 bg-white p-4 shadow-sm transition hover:shadow-md dark:border-gray-700 dark:bg-gray-800">
      <span className={cn('flex h-11 w-11 shrink-0 items-center justify-center rounded-xl', tone)}><Icon className="h-5 w-5" /></span>
      <div className="min-w-0">
        <p className="text-sm text-gray-500">{label}</p>
        <p className="text-2xl font-bold text-gray-900 dark:text-white">{value}</p>
        {hint && <p className="truncate text-xs text-gray-400">{hint}</p>}
      </div>
    </div>
  );
  return href ? <Link href={href}>{body}</Link> : body;
}

export function ActivityList({ items, showClient }: { items: ActivityEntry[]; showClient?: boolean }) {
  if (!items.length) return <p className="py-8 text-center text-sm text-gray-500">No activity yet.</p>;
  return (
    <ol className="relative space-y-4 border-l border-gray-200 pl-5 dark:border-gray-700">
      {items.map((a) => (
        <li key={a._id} className="relative">
          <span className="absolute -left-[26px] top-1 h-3 w-3 rounded-full border-2 border-white bg-blue-500 dark:border-gray-800" />
          <p className="text-sm font-medium text-gray-900 dark:text-gray-100">{a.action}</p>
          {a.details && <p className="truncate text-xs text-gray-500">{a.details}</p>}
          <p className="text-[11px] text-gray-400">
            {timeAgo(a.createdAt)}
            {a.user && ` · by ${a.user.role === 'admin' ? 'Admin' : a.user.name}`}
            {showClient && a.client && typeof a.client === 'object' && ` · ${a.client.companyName || a.client.name}`}
          </p>
        </li>
      ))}
    </ol>
  );
}

/**
 * Quotation dashboard for one client (their own figures), or for the super admin across all
 * clients. Every figure comes from the server, computed for the signed-in account.
 */
export default function QuotationDashboardView({ embedded = false }: { embedded?: boolean }) {
  const { user, isAdmin, canEditWebsite } = useAuth();
  const [data, setData] = useState<QuotationDashboard | null>(null);

  useEffect(() => {
    dashboardService.quotations().then((r) => setData(r.data)).catch(() => toast.error('Failed to load the dashboard'));
  }, []);

  const q = data?.quotations;
  const firstName = user?.name?.split(' ')[0] ?? '';

  return (
    <div className="space-y-6">
      {!embedded && (
        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-blue-600 to-indigo-600 p-6 text-white shadow-sm">
          <FileText className="pointer-events-none absolute -right-6 -top-6 h-36 w-36 text-white/10" />
          <div className="relative flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div className="flex items-center gap-4">
              {user?.logo && <img src={user.logo} alt="" className="h-14 w-14 rounded-xl bg-white object-contain p-1.5" />}
              <div>
                <p className="text-sm text-blue-100">{user?.companyName}</p>
                <h1 className="text-2xl font-bold md:text-3xl">Welcome back{firstName ? `, ${firstName}` : ''}!</h1>
                <p className="mt-1 text-blue-100">Here is how your quotations are doing.</p>
              </div>
            </div>
            <Link href="/admin/quotations/new">
              <Button className="h-10 rounded-xl bg-white px-4 font-semibold text-blue-700 shadow-sm hover:bg-blue-50"><Plus className="h-4 w-4 mr-1.5" />New quotation</Button>
            </Link>
          </div>
        </div>
      )}

      {embedded && <h2 className="text-xl font-bold">Quotations — all clients</h2>}

      {!data ? (
        <div className="flex justify-center py-16"><Loader2 className="h-8 w-8 animate-spin text-blue-600" /></div>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
            <Stat icon={FileText} label="Total quotations" value={q!.total} hint={`${q!.draft} draft${q!.draft === 1 ? '' : 's'}`} tone="bg-blue-50 text-blue-600 dark:bg-blue-950/50" href="/admin/quotations" />
            <Stat icon={Clock} label="Pending" value={q!.pending} hint="Sent, awaiting the guest" tone="bg-amber-50 text-amber-600 dark:bg-amber-950/50" href="/admin/quotations" />
            <Stat icon={CheckCircle2} label="Approved" value={q!.approved} hint={q!.confirmedValue ? `${formatINR(q!.confirmedValue)} booked` : 'Confirmed'} tone="bg-emerald-50 text-emerald-600 dark:bg-emerald-950/50" href="/admin/quotations" />
            <Stat icon={XCircle} label="Rejected" value={q!.rejected} hint="Cancelled" tone="bg-rose-50 text-rose-600 dark:bg-rose-950/50" href="/admin/quotations" />
            <Stat icon={ImageIcon} label="Uploaded images" value={data.images} hint={`${data.documents} document${data.documents === 1 ? '' : 's'}`} tone="bg-violet-50 text-violet-600 dark:bg-violet-950/50" href="/admin/files" />
          </div>

          <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
            <section className="rounded-2xl border border-gray-200/80 bg-white shadow-sm dark:border-gray-700 dark:bg-gray-800">
              <header className="flex items-center justify-between border-b border-gray-100 px-5 py-4 dark:border-gray-700">
                <h3 className="font-semibold">Recent quotations</h3>
                <Link href="/admin/quotations" className="flex items-center gap-1 text-sm font-medium text-blue-600 hover:underline">View all<ArrowRight className="h-4 w-4" /></Link>
              </header>
              {data.recentQuotations.length === 0 ? (
                <div className="flex flex-col items-center gap-3 py-12 text-center">
                  <FileText className="h-10 w-10 text-gray-300" />
                  <p className="text-sm text-gray-500">No quotations yet.</p>
                  <Link href="/admin/quotations/new"><Button className="rounded-xl bg-blue-600 text-white hover:bg-blue-700"><Plus className="h-4 w-4 mr-1.5" />Create your first quotation</Button></Link>
                </div>
              ) : (
                <ul className="divide-y divide-gray-100 dark:divide-gray-700">
                  {data.recentQuotations.map((r) => (
                    <li key={r._id}>
                      <Link href={`/admin/quotations/${r._id}`} className="flex items-center gap-4 px-5 py-3 transition hover:bg-blue-50/40 dark:hover:bg-gray-700/40">
                        {r.coverImage
                          ? <img src={r.coverImage} alt="" className="h-12 w-16 shrink-0 rounded-lg object-cover" />
                          : <span className="flex h-12 w-16 shrink-0 items-center justify-center rounded-lg bg-blue-50 dark:bg-blue-950/50"><FileText className="h-5 w-5 text-blue-600" /></span>}
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-semibold text-gray-900 dark:text-white">{r.title}</span>
                          <span className="block truncate text-xs text-gray-500">
                            <span className="font-mono">{r.quoteNumber}</span> · {r.guest?.name || 'No guest'} · {r.durationNights}N/{r.durationDays}D
                            {isAdmin && r.owner && ` · ${r.owner.companyName || r.owner.name}`}
                          </span>
                        </span>
                        <span className="hidden shrink-0 text-right sm:block">
                          <span className="block text-sm font-semibold">{r.price ? formatINR(r.price) : 'On request'}</span>
                          <span className="block text-[11px] text-gray-400">{timeAgo(r.updatedAt)}</span>
                        </span>
                        <span className={cn('shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold', STATUS_STYLE[r.status])}>{STATUS_LABEL[r.status]}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="rounded-2xl border border-gray-200/80 bg-white shadow-sm dark:border-gray-700 dark:bg-gray-800">
              <header className="flex items-center justify-between border-b border-gray-100 px-5 py-4 dark:border-gray-700">
                <h3 className="flex items-center gap-2 font-semibold"><History className="h-4 w-4 text-blue-600" />Recent activity</h3>
                <Link href="/admin/activity" className="text-sm font-medium text-blue-600 hover:underline">All</Link>
              </header>
              <div className="max-h-[26rem] overflow-y-auto px-6 py-5">
                <ActivityList items={data.recentActivity} showClient={isAdmin} />
              </div>
            </section>
          </div>

          {!embedded && (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {[
                { href: '/admin/quotations/new', icon: Plus, title: 'New quotation', text: 'Start from a tour or from scratch' },
                { href: '/admin/files', icon: FolderOpen, title: 'Images & files', text: 'Your photo library and documents' },
                { href: '/admin/brand', icon: Palette, title: 'My brand', text: 'Logo, colours and bank details on your PDFs' },
                ...(canEditWebsite
                  ? [{ href: '/admin/tours', icon: Compass, title: 'Website', text: 'Tours, places and other website content' }]
                  : [{ href: '/admin/activity', icon: MapPin, title: 'Activity', text: 'Everything done on your account' }]),
              ].map((a) => (
                <Link key={a.href} href={a.href} className="group flex items-start gap-3 rounded-2xl border border-gray-200/80 bg-white p-4 shadow-sm transition hover:border-blue-200 hover:shadow-md dark:border-gray-700 dark:bg-gray-800">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600 transition group-hover:bg-blue-600 group-hover:text-white dark:bg-blue-950/50"><a.icon className="h-5 w-5" /></span>
                  <span>
                    <span className="block font-semibold">{a.title}</span>
                    <span className="block text-sm text-gray-500">{a.text}</span>
                  </span>
                </Link>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
