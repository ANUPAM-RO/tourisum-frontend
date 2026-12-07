'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { Download, FileDown, Loader2, MessageCircle, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import QuotationDocument from '@/components/quotation/QuotationDocument';
import quotationService from '@/services/quotationService';
import { agencyFrom, withDefaults } from '@/lib/siteSettings';

/** Resolves once every image on the page has loaded (or failed) and web fonts are ready. */
async function contentReady() {
  const images = Array.from(document.images).filter((img) => !img.complete);
  await Promise.all(images.map((img) => new Promise((done) => { img.onload = img.onerror = done; })));
  await document.fonts?.ready;
}

export default function SharedQuotationPage() {
  const { token } = useParams<{ token: string }>();
  const [preparing, setPreparing] = useState(false);
  // Shown when opened from the admin Download button, in case the browser blocks the automatic print dialog.
  const [readyPrompt, setReadyPrompt] = useState(false);
  const { data, isLoading, isError } = useQuery({
    queryKey: ['shared-quotation', token],
    queryFn: async () => (await quotationService.getShared(token)).data,
    enabled: !!token,
  });

  const quotation = data?.quotation;
  const settings = withDefaults(data?.settings);
  const company = settings.brochure.companyName.trim() || settings.siteName;

  // The browser uses the page title as the PDF file name.
  useEffect(() => {
    if (!quotation) return;
    const who = quotation.guest.name ? ` - ${quotation.guest.name}` : '';
    document.title = `${quotation.title} ${quotation.durationNights}N-${quotation.durationDays}D${who} (${quotation.quoteNumber})`;
  }, [quotation]);

  const downloadPdf = async () => {
    setPreparing(true);
    try {
      await contentReady();
    } finally {
      setPreparing(false);
    }
    window.print();
  };

  // Opened from the admin "Download PDF" button: print as soon as the images are in. Browsers may
  // ignore a print() that no click started, so a one-click "Save as PDF" prompt is shown as well.
  useEffect(() => {
    if (!quotation) return;
    if (new URLSearchParams(window.location.search).get('print') !== '1') return;
    setReadyPrompt(true);
    downloadPdf();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [quotation]);

  useEffect(() => {
    const done = () => setReadyPrompt(false);
    window.addEventListener('afterprint', done);
    return () => window.removeEventListener('afterprint', done);
  }, []);

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
      </div>
    );
  }

  if (isError || !quotation) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-2 p-6 text-center">
        <h1 className="text-2xl font-semibold">Quotation not found</h1>
        <p className="text-gray-500">This link may have expired. Please contact us for a fresh quotation.</p>
      </div>
    );
  }

  const agency = agencyFrom(settings);
  const enquiry = `Hello ${company}, I'm interested in quotation ${quotation.quoteNumber} (${quotation.title}, ${quotation.durationNights}N/${quotation.durationDays}D).`;

  return (
    <div className="qd-page-bg min-h-screen bg-slate-200 text-gray-900 pb-16">
      <div className="qd-toolbar qd-no-print">
        <div className="mx-auto flex max-w-[210mm] flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="min-w-0">
            <p className="font-semibold truncate">{quotation.title} · {quotation.durationNights}N / {quotation.durationDays}D</p>
            <p className="text-xs text-gray-500">{company} · Quotation {quotation.quoteNumber}</p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => window.open(agency.whatsAppLink(enquiry), '_blank')}>
              <MessageCircle className="h-4 w-4 mr-2" /> Ask on WhatsApp
            </Button>
            <Button onClick={downloadPdf} disabled={preparing}>
              {preparing ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Download className="h-4 w-4 mr-2" />}
              Download PDF
            </Button>
          </div>
        </div>
        <p className="mx-auto max-w-[210mm] px-4 pb-2 text-xs text-gray-500">
          Tip: in the print window choose <strong>Save as PDF</strong> as the destination, paper size <strong>A4</strong> and margins <strong>None</strong>.
        </p>
      </div>
      <div className="pt-8">
        <QuotationDocument quotation={quotation} settings={settings} />
      </div>

      {readyPrompt && (
        <div className="qd-no-print fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="relative w-full max-w-sm rounded-2xl bg-white p-6 text-center shadow-2xl">
            <button onClick={() => setReadyPrompt(false)} className="absolute right-3 top-3 rounded-md p-1 text-gray-400 hover:bg-gray-100" aria-label="Close">
              <X className="h-4 w-4" />
            </button>
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-blue-50">
              <FileDown className="h-6 w-6 text-blue-600" />
            </div>
            <h2 className="text-lg font-semibold">Your PDF is ready</h2>
            <p className="mt-1 text-sm text-gray-500">{quotation.title} · {quotation.quoteNumber}</p>
            <Button className="mt-5 w-full" size="lg" onClick={downloadPdf} disabled={preparing}>
              {preparing ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Download className="h-4 w-4 mr-2" />}
              Save as PDF
            </Button>
            <p className="mt-3 text-xs text-gray-500">
              In the print window choose <strong>Save as PDF</strong>, paper <strong>A4</strong>, margins <strong>None</strong>.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
