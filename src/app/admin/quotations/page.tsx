'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Copy, CopyPlus, Download, Edit, ExternalLink, FileText, Loader2, Plus, Search, Trash2 } from 'lucide-react';
import { downloadQuotationPdf } from '@/lib/downloadPdf';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import IconAction from '@/components/admin/IconAction';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { formatINR } from '@/lib/tours';
import quotationService, { quotationLink } from '@/services/quotationService';
import type { Quotation, QuotationStatus } from '@/types';

const STATUS_STYLES: Record<QuotationStatus, string> = {
  draft: 'bg-gray-100 text-gray-700',
  sent: 'bg-blue-100 text-blue-700',
  confirmed: 'bg-emerald-100 text-emerald-700',
  cancelled: 'bg-red-100 text-red-700',
};

export default function AdminQuotationsPage() {
  const [quotations, setQuotations] = useState<Quotation[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<QuotationStatus | 'all'>('all');
  const [downloading, setDownloading] = useState<string | null>(null);

  const load = async () => {
    try {
      setQuotations((await quotationService.getAll({ status, search: search.trim() || undefined })).data);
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
  }, [search, status]);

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

  return (
    <div>
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-8">
        <div>
          <h1 className="text-3xl font-bold mb-2">Quotations & PDF</h1>
          <p className="text-gray-500">Personalised tour plans for your customers — download as PDF or share a link</p>
        </div>
        <Link href="/admin/quotations/new">
          <Button><Plus className="h-4 w-4 mr-2" /> New Quotation</Button>
        </Link>
      </div>

      <div className="flex flex-col md:flex-row gap-3 mb-6">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" />
          <Input placeholder="Search by guest, phone, trip or number..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-10" />
        </div>
        <select value={status} onChange={(e) => setStatus(e.target.value as QuotationStatus | 'all')} className="h-9 rounded-md border border-input bg-transparent px-3 text-sm md:w-48">
          <option value="all">All statuses</option><option value="draft">Draft</option><option value="sent">Sent</option>
          <option value="confirmed">Confirmed</option><option value="cancelled">Cancelled</option>
        </select>
      </div>

      <Card className="border-0">
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 dark:bg-gray-800">
                <tr>
                  {['Quotation', 'Guest', 'Price', 'Status', 'Updated', 'Actions'].map((h) => (
                    <th key={h} className="text-left py-4 px-6 text-sm font-medium text-gray-500">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr><td colSpan={6} className="py-8 text-center"><Loader2 className="h-6 w-6 animate-spin mx-auto" /></td></tr>
                ) : quotations.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-gray-500">
                      <FileText className="h-10 w-10 mx-auto mb-3 text-gray-300" />
                      No quotations yet — create one, or use &ldquo;Create PDF&rdquo; on any tour.
                    </td>
                  </tr>
                ) : (
                  quotations.map((q) => (
                    <tr key={q._id} className="border-t dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-800">
                      <td className="py-4 px-6">
                        <div className="flex items-center gap-3">
                          {q.coverImage ? <img src={q.coverImage} alt="" className="w-12 h-12 rounded-lg object-cover" /> : <div className="w-12 h-12 rounded-lg bg-blue-50 flex items-center justify-center"><FileText className="h-5 w-5 text-blue-600" /></div>}
                          <div>
                            <p className="font-medium">{q.title} <span className="text-gray-400 font-normal">· {q.durationNights}N/{q.durationDays}D</span></p>
                            <p className="text-sm text-gray-500">{q.quoteNumber}</p>
                          </div>
                        </div>
                      </td>
                      <td className="py-4 px-6 text-sm">
                        <p className="font-medium">{q.guest.name || '—'}</p>
                        <p className="text-gray-500">{q.guest.phone}</p>
                      </td>
                      <td className="py-4 px-6 text-sm">
                        {q.price ? <><p className="font-medium">{formatINR(q.price)}</p><p className="text-xs text-gray-500">{q.priceLabel}</p></> : <span className="text-gray-400">On request</span>}
                      </td>
                      <td className="py-4 px-6"><Badge className={STATUS_STYLES[q.status]}>{q.status}</Badge></td>
                      <td className="py-4 px-6 text-sm text-gray-500">{new Date(q.updatedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</td>
                      <td className="py-4 px-6">
                        <div className="flex gap-1">
                          <IconAction label={downloading === q._id ? 'Preparing PDF…' : 'Download PDF'} disabled={downloading === q._id} onClick={() => download(q)}>
                            {downloading === q._id ? <Loader2 className="animate-spin" /> : <Download />}
                          </IconAction>
                          <IconAction label="View customer page" onClick={() => window.open(quotationLink(q.shareToken), '_blank')}><ExternalLink /></IconAction>
                          <IconAction label="Copy customer link" onClick={() => copyLink(q)}><Copy /></IconAction>
                          <IconAction label="Edit quotation" href={`/admin/quotations/${q._id}`}><Edit /></IconAction>
                          <IconAction label="Duplicate for another guest" onClick={() => duplicate(q)}><CopyPlus /></IconAction>
                          <IconAction label="Delete" danger onClick={() => remove(q)}><Trash2 /></IconAction>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
