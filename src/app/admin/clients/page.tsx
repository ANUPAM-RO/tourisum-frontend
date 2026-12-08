'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Briefcase, CheckCircle2, Copy, Edit, FileText, Globe, History, ImageIcon, KeyRound, Loader2, Plus, Search, ShieldCheck, Trash2, UserCheck, Wand2, X,
} from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import IconAction from '@/components/admin/IconAction';
import { ImageField } from '@/components/admin/ImageField';
import { ActivityList, timeAgo } from '@/components/dashboard/QuotationDashboardView';
import clientService from '@/services/clientService';
import dashboardService from '@/services/dashboardService';
import { cn } from '@/lib/utils';
import type { ActivityEntry, Client, ClientAccess, ClientInput, ClientStatus } from '@/types';

const STATUS_STYLE: Record<ClientStatus, string> = {
  active: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-900',
  inactive: 'bg-gray-100 text-gray-600 border-gray-200 dark:bg-gray-800 dark:text-gray-300 dark:border-gray-700',
  suspended: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-900',
};
const ACCESS_LABEL: Record<ClientAccess, string> = { quotation: 'Quotation only', full: 'Full website + quotation' };

const emptyInput: ClientInput = {
  companyName: '', name: '', email: '', phone: '', username: '', password: '', logo: '', address: '', status: 'active', access: 'quotation',
};

const inputCls = 'h-10 rounded-xl bg-white dark:bg-gray-900';

/** A random password that is easy to read out: no 0/O or 1/l. */
function makePassword() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
  const bytes = crypto.getRandomValues(new Uint32Array(12));
  return Array.from(bytes, (n) => chars[n % chars.length]).join('');
}

function Field({ label, hint, children, className }: { label: string; hint?: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={className}>
      <label className="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-200">{label}</label>
      {children}
      {hint && <p className="mt-1 text-xs text-gray-500">{hint}</p>}
    </div>
  );
}

function PasswordInput({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder?: string }) {
  return (
    <div className="flex gap-2">
      <Input className={cn(inputCls, 'font-mono')} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder ?? 'At least 8 characters'} autoComplete="new-password" />
      <Button type="button" variant="outline" className="h-10 shrink-0 rounded-xl" onClick={() => onChange(makePassword())} title="Generate a strong password"><Wand2 className="h-4 w-4 mr-1" />Generate</Button>
      {value && (
        <Button type="button" variant="ghost" className="h-10 shrink-0 rounded-xl" onClick={() => { navigator.clipboard.writeText(value); toast.success('Password copied'); }} title="Copy"><Copy className="h-4 w-4" /></Button>
      )}
    </div>
  );
}

/** Register or edit a client. */
function ClientForm({ client, onClose, onSaved }: { client: Client | null; onClose: () => void; onSaved: () => void }) {
  const [form, setForm] = useState<ClientInput>(() => (client ? {
    companyName: client.companyName, name: client.name, email: client.email, phone: client.phone, username: client.username,
    logo: client.logo, address: client.address, status: client.status, access: client.access,
  } : { ...emptyInput, password: makePassword() }));
  const [saving, setSaving] = useState(false);
  const set = <K extends keyof ClientInput>(k: K, v: ClientInput[K]) => setForm((f) => ({ ...f, [k]: v }));

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (client) {
        await clientService.update(client._id, form);
        toast.success(`${form.companyName} updated`);
      } else {
        await clientService.create(form);
        await navigator.clipboard.writeText(`Login: ${window.location.origin}/client/login\nUsername: ${form.username || form.email}\nPassword: ${form.password}`).catch(() => {});
        toast.success(`${form.companyName} registered — login details copied to the clipboard`);
      }
      onSaved();
      onClose();
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Could not save the client');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={save} className="space-y-5">
      <div className="grid gap-4 md:grid-cols-2">
        <Field label="Client / company name *"><Input className={inputCls} value={form.companyName} onChange={(e) => set('companyName', e.target.value)} placeholder="Himalayan Holidays" required /></Field>
        <Field label="Contact person *"><Input className={inputCls} value={form.name} onChange={(e) => set('name', e.target.value)} placeholder="Rahul Sharma" required /></Field>
        <Field label="Email address *"><Input className={inputCls} type="email" value={form.email} onChange={(e) => set('email', e.target.value)} required /></Field>
        <Field label="Phone number"><Input className={inputCls} type="tel" value={form.phone} onChange={(e) => set('phone', e.target.value)} placeholder="98765 43210" /></Field>
        <Field label="Username" hint="Optional — they can sign in with this or their email. Letters, numbers, . _ -">
          <Input className={inputCls} value={form.username} onChange={(e) => set('username', e.target.value.toLowerCase().replace(/\s/g, ''))} placeholder="himalayan" autoComplete="off" />
        </Field>
        {!client && <Field label="Password *" hint="Copied with the login details when you save."><PasswordInput value={form.password ?? ''} onChange={(v) => set('password', v)} /></Field>}
      </div>

      <Field label="Access type *">
        <div className="grid gap-3 md:grid-cols-2">
          {([
            ['quotation', FileText, 'Quotation only', 'Their own quotations, images, documents and branding. No website modules.'],
            ['full', Globe, 'Full website + quotation', 'Everything above, plus the website modules: tours, places, hotels and more.'],
          ] as const).map(([value, Icon, title, text]) => (
            <label key={value} className={cn('flex cursor-pointer gap-3 rounded-xl border-2 p-4 transition', form.access === value ? 'border-blue-600 bg-blue-50/60 dark:bg-blue-950/30' : 'border-gray-200 hover:border-gray-300 dark:border-gray-700')}>
              <input type="radio" name="access" className="sr-only" checked={form.access === value} onChange={() => set('access', value)} />
              <span className={cn('flex h-10 w-10 shrink-0 items-center justify-center rounded-xl', form.access === value ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-500 dark:bg-gray-800')}><Icon className="h-5 w-5" /></span>
              <span>
                <span className="block font-semibold">{title}</span>
                <span className="block text-sm text-gray-500">{text}</span>
              </span>
            </label>
          ))}
        </div>
      </Field>

      <div className="grid gap-4 md:grid-cols-2">
        <ImageField label="Company logo" value={form.logo} onChange={(v) => set('logo', v)} aspect="h-20 w-20" />
        <Field label="Company address"><Textarea rows={3} className="rounded-xl bg-white dark:bg-gray-900" value={form.address} onChange={(e) => set('address', e.target.value)} /></Field>
      </div>

      <Field label="Account status">
        <div className="flex flex-wrap gap-2">
          {(['active', 'inactive', 'suspended'] as const).map((s) => (
            <button key={s} type="button" onClick={() => set('status', s)} className={cn('rounded-full border px-4 py-1.5 text-sm font-semibold capitalize transition', form.status === s ? STATUS_STYLE[s] + ' ring-2 ring-offset-1 ring-blue-500/40' : 'border-gray-200 text-gray-500 dark:border-gray-700')}>
              {s}
            </button>
          ))}
        </div>
      </Field>

      <div className="flex justify-end gap-2 border-t pt-4 dark:border-gray-700">
        <Button type="button" variant="outline" className="h-10 rounded-xl" onClick={onClose}>Cancel</Button>
        <Button type="submit" className="h-10 rounded-xl bg-blue-600 px-5 text-white hover:bg-blue-700" disabled={saving}>
          {saving && <Loader2 className="h-4 w-4 mr-1.5 animate-spin" />}{client ? 'Save changes' : 'Register client'}
        </Button>
      </div>
    </form>
  );
}

function ResetPassword({ client, onClose }: { client: Client; onClose: () => void }) {
  const [password, setPassword] = useState(makePassword());
  const [saving, setSaving] = useState(false);
  const save = async () => {
    setSaving(true);
    try {
      await clientService.resetPassword(client._id, password);
      await navigator.clipboard.writeText(password).catch(() => {});
      toast.success('Password reset and copied — the client is signed out everywhere');
      onClose();
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Could not reset the password');
    } finally {
      setSaving(false);
    }
  };
  return (
    <div className="space-y-4">
      <PasswordInput value={password} onChange={setPassword} />
      <p className="text-sm text-gray-500">The client is signed out of every device and must use the new password.</p>
      <div className="flex justify-end gap-2">
        <Button variant="outline" className="h-10 rounded-xl" onClick={onClose}>Cancel</Button>
        <Button className="h-10 rounded-xl bg-blue-600 text-white hover:bg-blue-700" disabled={saving || password.length < 8} onClick={save}>
          {saving && <Loader2 className="h-4 w-4 mr-1.5 animate-spin" />}Reset password
        </Button>
      </div>
    </div>
  );
}

function ClientActivity({ client }: { client: Client }) {
  const [items, setItems] = useState<ActivityEntry[] | null>(null);
  useEffect(() => {
    dashboardService.activity({ client: client._id }).then((r) => setItems(r.data)).catch(() => toast.error('Could not load activity'));
  }, [client._id]);
  return (
    <div className="max-h-[60vh] overflow-y-auto px-1 py-2">
      {items ? <ActivityList items={items} /> : <div className="flex justify-center py-10"><Loader2 className="h-6 w-6 animate-spin text-blue-600" /></div>}
    </div>
  );
}

type Panel = { kind: 'form'; client: Client | null } | { kind: 'password'; client: Client } | { kind: 'activity'; client: Client } | null;

export default function AdminClientsPage() {
  const [clients, setClients] = useState<Client[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<ClientStatus | 'all'>('all');
  const [access, setAccess] = useState<ClientAccess | 'all'>('all');
  const [panel, setPanel] = useState<Panel>(null);

  const load = async () => {
    try {
      setClients((await clientService.getAll({ search: search.trim() || undefined })).data);
    } catch {
      toast.error('Failed to load clients');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const t = setTimeout(load, 250);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  const shown = useMemo(
    () => clients.filter((c) => (status === 'all' || c.status === status) && (access === 'all' || c.access === access)),
    [clients, status, access]
  );
  const totals = useMemo(() => ({
    all: clients.length,
    active: clients.filter((c) => c.status === 'active').length,
    quotation: clients.filter((c) => c.access === 'quotation').length,
    full: clients.filter((c) => c.access === 'full').length,
    quotes: clients.reduce((s, c) => s + (c.stats?.total ?? 0), 0),
  }), [clients]);

  const changeStatus = async (c: Client, next: ClientStatus) => {
    try {
      await clientService.setStatus(c._id, next);
      setClients((list) => list.map((x) => (x._id === c._id ? { ...x, status: next } : x)));
      toast.success(`${c.companyName} is now ${next}`);
    } catch {
      toast.error('Could not change the status');
    }
  };

  const remove = async (c: Client) => {
    const n = c.stats?.total ?? 0;
    if (!confirm(`Delete ${c.companyName}? This permanently removes the account, ${n} quotation${n === 1 ? '' : 's'}, and all their images, documents and activity. Customer links stop working.\n\nTo keep the data, set the account to "suspended" instead.`)) return;
    try {
      await clientService.delete(c._id);
      toast.success(`${c.companyName} deleted`);
      load();
    } catch {
      toast.error('Could not delete the client');
    }
  };

  return (
    <div className="space-y-6">
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-blue-600 to-indigo-600 p-6 text-white shadow-sm">
        <Briefcase className="pointer-events-none absolute -right-6 -top-6 h-36 w-36 text-white/10" />
        <div className="relative flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <h1 className="text-2xl font-bold md:text-3xl">Clients</h1>
            <p className="mt-1 text-blue-100">Register businesses, choose what they can use, and follow their quotations.</p>
          </div>
          <Button className="h-10 rounded-xl bg-white px-4 font-semibold text-blue-700 shadow-sm hover:bg-blue-50" onClick={() => setPanel({ kind: 'form', client: null })}>
            <Plus className="h-4 w-4 mr-1.5" />Register client
          </Button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { icon: Briefcase, label: 'Clients', value: totals.all, sub: `${totals.active} active`, tone: 'bg-blue-50 text-blue-600 dark:bg-blue-950/50' },
          { icon: FileText, label: 'Quotation only', value: totals.quotation, tone: 'bg-indigo-50 text-indigo-600 dark:bg-indigo-950/50' },
          { icon: Globe, label: 'Full website', value: totals.full, tone: 'bg-violet-50 text-violet-600 dark:bg-violet-950/50' },
          { icon: CheckCircle2, label: 'Client quotations', value: totals.quotes, tone: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/50' },
        ].map((s) => (
          <div key={s.label} className="flex items-center gap-4 rounded-2xl border border-gray-200/80 bg-white p-4 shadow-sm dark:border-gray-700 dark:bg-gray-800">
            <span className={cn('flex h-11 w-11 items-center justify-center rounded-xl', s.tone)}><s.icon className="h-5 w-5" /></span>
            <div>
              <p className="text-sm text-gray-500">{s.label}</p>
              <p className="text-2xl font-bold">{s.value}</p>
              {s.sub && <p className="text-xs text-gray-400">{s.sub}</p>}
            </div>
          </div>
        ))}
      </div>

      <div className="flex flex-col gap-3 rounded-2xl border border-gray-200/80 bg-white p-3 shadow-sm lg:flex-row lg:items-center dark:border-gray-700 dark:bg-gray-800">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
          <Input placeholder="Search company, contact, email, username or phone…" value={search} onChange={(e) => setSearch(e.target.value)} className="h-10 rounded-xl bg-white pl-9 pr-9 dark:bg-gray-900" />
          {search && <button type="button" onClick={() => setSearch('')} className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1 text-gray-400 hover:text-gray-700" aria-label="Clear search"><X className="h-4 w-4" /></button>}
        </div>
        <select value={status} onChange={(e) => setStatus(e.target.value as ClientStatus | 'all')} className="h-10 rounded-xl border border-input bg-white px-3 text-sm lg:w-44 dark:bg-gray-900" aria-label="Status">
          <option value="all">All statuses</option><option value="active">Active</option><option value="inactive">Inactive</option><option value="suspended">Suspended</option>
        </select>
        <select value={access} onChange={(e) => setAccess(e.target.value as ClientAccess | 'all')} className="h-10 rounded-xl border border-input bg-white px-3 text-sm lg:w-52 dark:bg-gray-900" aria-label="Access">
          <option value="all">All access types</option><option value="quotation">Quotation only</option><option value="full">Full website + quotation</option>
        </select>
      </div>

      {loading ? (
        <div className="flex justify-center py-20"><Loader2 className="h-8 w-8 animate-spin text-blue-600" /></div>
      ) : shown.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-2xl border-2 border-dashed border-gray-200 bg-white py-16 text-center dark:border-gray-700 dark:bg-gray-800">
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-50 text-blue-600 dark:bg-blue-950/50"><UserCheck className="h-7 w-7" /></span>
          <p className="font-semibold">{clients.length ? 'No clients match' : 'No clients yet'}</p>
          <p className="max-w-sm text-sm text-gray-500">{clients.length ? 'Try another search or filter.' : 'Register a business to give them their own quotation dashboard.'}</p>
          {!clients.length && <Button className="rounded-xl bg-blue-600 text-white hover:bg-blue-700" onClick={() => setPanel({ kind: 'form', client: null })}><Plus className="h-4 w-4 mr-1.5" />Register client</Button>}
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-gray-200/80 bg-white shadow-sm dark:border-gray-700 dark:bg-gray-800">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="border-b border-gray-100 bg-gray-50/80 dark:border-gray-700 dark:bg-gray-900/40">
                <tr>
                  {['Client', 'Login', 'Access', 'Status', 'Quotations', 'Files', 'Last active', ''].map((h) => (
                    <th key={h} className="whitespace-nowrap px-5 py-3 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                {shown.map((c) => (
                  <tr key={c._id} className="transition hover:bg-blue-50/40 dark:hover:bg-gray-700/40">
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-3">
                        {c.logo
                          ? <img src={c.logo} alt="" className="h-11 w-11 rounded-xl border object-contain p-1 dark:border-gray-700" />
                          : <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-600 text-lg font-bold text-white">{c.companyName.charAt(0).toUpperCase()}</span>}
                        <div className="min-w-0">
                          <p className="truncate font-semibold">{c.companyName}</p>
                          <p className="truncate text-xs text-gray-500">{c.name}{c.phone && ` · ${c.phone}`}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-3 text-sm">
                      <p className="truncate">{c.email}</p>
                      {c.username && <p className="font-mono text-xs text-gray-500">@{c.username}</p>}
                    </td>
                    <td className="px-5 py-3">
                      <span className={cn('inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold',
                        c.access === 'full' ? 'bg-violet-50 text-violet-700 dark:bg-violet-950/50 dark:text-violet-300' : 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300')}>
                        {c.access === 'full' ? <Globe className="h-3 w-3" /> : <FileText className="h-3 w-3" />}{ACCESS_LABEL[c.access]}
                      </span>
                      {c.access === 'full' && <p className="mt-1 whitespace-nowrap text-xs text-gray-500">{c.stats?.tours ?? 0} tours · {c.stats?.places ?? 0} places</p>}
                    </td>
                    <td className="px-5 py-3">
                      <select value={c.status} onChange={(e) => changeStatus(c, e.target.value as ClientStatus)} className={cn('h-7 cursor-pointer rounded-full border px-2.5 text-xs font-semibold capitalize outline-none', STATUS_STYLE[c.status])} aria-label="Status">
                        <option value="active">Active</option><option value="inactive">Inactive</option><option value="suspended">Suspended</option>
                      </select>
                    </td>
                    <td className="px-5 py-3 text-sm">
                      <Link href={`/admin/quotations?client=${c._id}`} className="group block" title="Open this client's quotations">
                        <span className="font-semibold group-hover:text-blue-600">{c.stats?.total ?? 0}</span>
                        <span className="ml-2 whitespace-nowrap text-xs text-gray-500">
                          <span className="text-amber-600">{c.stats?.sent ?? 0} pending</span> · <span className="text-emerald-600">{c.stats?.confirmed ?? 0} approved</span> · <span className="text-rose-600">{c.stats?.cancelled ?? 0} rejected</span>
                        </span>
                      </Link>
                    </td>
                    <td className="px-5 py-3 text-sm text-gray-500">
                      <Link href={`/admin/files?client=${c._id}`} className="inline-flex items-center gap-1 whitespace-nowrap hover:text-blue-600"><ImageIcon className="h-3.5 w-3.5" />{c.stats?.images ?? 0} · <FileText className="h-3.5 w-3.5" />{c.stats?.documents ?? 0}</Link>
                    </td>
                    <td className="whitespace-nowrap px-5 py-3 text-sm text-gray-500">{c.stats?.lastActivity ? timeAgo(c.stats.lastActivity) : 'Never'}</td>
                    <td className="px-5 py-3">
                      <div className="flex justify-end gap-0.5">
                        <IconAction label="Edit client" onClick={() => setPanel({ kind: 'form', client: c })}><Edit /></IconAction>
                        <IconAction label="Reset password" onClick={() => setPanel({ kind: 'password', client: c })}><KeyRound /></IconAction>
                        <IconAction label="Activity" onClick={() => setPanel({ kind: 'activity', client: c })}><History /></IconAction>
                        <IconAction label="Delete client" danger onClick={() => remove(c)}><Trash2 /></IconAction>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Dialog open={!!panel} onOpenChange={(o) => !o && setPanel(null)}>
        <DialogContent className={cn('gap-0 p-0', panel?.kind === 'form' ? 'max-w-[min(48rem,calc(100%-2rem))]' : 'max-w-[min(32rem,calc(100%-2rem))]')}>
          {panel && (
            <>
              <DialogHeader className="border-b px-6 py-4 dark:border-gray-700">
                <DialogTitle className="flex items-center gap-2 text-lg">
                  {panel.kind === 'form' && (panel.client ? <><Edit className="h-5 w-5 text-blue-600" />Edit {panel.client.companyName}</> : <><ShieldCheck className="h-5 w-5 text-blue-600" />Register a client</>)}
                  {panel.kind === 'password' && <><KeyRound className="h-5 w-5 text-blue-600" />Reset password — {panel.client.companyName}</>}
                  {panel.kind === 'activity' && <><History className="h-5 w-5 text-blue-600" />Activity — {panel.client.companyName}</>}
                </DialogTitle>
                {panel.kind === 'form' && !panel.client && <DialogDescription>They sign in at /client/login and see only their own data.</DialogDescription>}
              </DialogHeader>
              <div className="max-h-[78vh] overflow-y-auto px-6 py-5">
                {panel.kind === 'form' && <ClientForm client={panel.client} onClose={() => setPanel(null)} onSaved={load} />}
                {panel.kind === 'password' && <ResetPassword client={panel.client} onClose={() => setPanel(null)} />}
                {panel.kind === 'activity' && <ClientActivity client={panel.client} />}
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
