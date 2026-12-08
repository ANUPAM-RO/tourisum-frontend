'use client';

import React, { useEffect, useState } from 'react';
import { History, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/context/AuthContext';
import { ActivityList } from '@/components/dashboard/QuotationDashboardView';
import dashboardService from '@/services/dashboardService';
import clientService from '@/services/clientService';
import type { ActivityEntry, Client } from '@/types';

/** Activity history: a client's own, or for the super admin every client's (filterable). */
export default function ActivityPage() {
  const { isAdmin } = useAuth();
  const [items, setItems] = useState<ActivityEntry[]>([]);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [client, setClient] = useState('');
  const [clients, setClients] = useState<Client[]>([]);

  useEffect(() => {
    if (isAdmin) clientService.getAll().then((r) => setClients(r.data)).catch(() => {});
  }, [isAdmin]);

  useEffect(() => {
    setLoading(true);
    dashboardService.activity({ page, client: isAdmin ? client || undefined : undefined })
      .then((r) => {
        setItems((prev) => (page === 1 ? r.data : [...prev, ...r.data]));
        setPages(r.pagination.pages);
      })
      .catch(() => toast.error('Could not load activity'))
      .finally(() => setLoading(false));
  }, [page, client, isAdmin]);

  return (
    <div className="space-y-6">
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-blue-600 to-indigo-600 p-6 text-white shadow-sm">
        <History className="pointer-events-none absolute -right-6 -top-6 h-36 w-36 text-white/10" />
        <div className="relative flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <h1 className="text-2xl font-bold md:text-3xl">Activity</h1>
            <p className="mt-1 text-blue-100">{isAdmin ? 'What your clients have been doing.' : 'Everything done on your account, newest first.'}</p>
          </div>
          {isAdmin && (
            <select value={client} onChange={(e) => { setClient(e.target.value); setPage(1); }} className="h-10 rounded-xl border-0 bg-white px-3 text-sm text-gray-900 md:w-64" aria-label="Client">
              <option value="">All clients</option>
              {clients.map((c) => <option key={c._id} value={c._id}>{c.companyName}</option>)}
            </select>
          )}
        </div>
      </div>

      <div className="rounded-2xl border border-gray-200/80 bg-white px-8 py-6 shadow-sm dark:border-gray-700 dark:bg-gray-800">
        {loading && page === 1 ? <div className="flex justify-center py-12"><Loader2 className="h-7 w-7 animate-spin text-blue-600" /></div> : <ActivityList items={items} showClient={isAdmin} />}
        {page < pages && (
          <div className="mt-6 flex justify-center">
            <Button variant="outline" className="rounded-xl" disabled={loading} onClick={() => setPage((p) => p + 1)}>
              {loading && <Loader2 className="h-4 w-4 mr-1.5 animate-spin" />}Load more
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
