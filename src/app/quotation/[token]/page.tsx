'use client';

import { useEffect, useRef, useState } from 'react';
import { useParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { Download, Loader2, MessageCircle } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import QuotationDocument from '@/components/quotation/QuotationDocument';
import quotationService from '@/services/quotationService';
import { agencyFrom, withDefaults } from '@/lib/siteSettings';
import { downloadQuotationPdf } from '@/lib/downloadPdf';

/** A4 width (210mm) in CSS pixels. */
const A4_PX = 794;

/**
 * Zoom factor that fits an A4 page into the element's width (never above 1),
 * kept up to date as the screen rotates or resizes.
 */
function useFitA4() {
  const ref = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(1);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => {
      const style = getComputedStyle(el);
      const available = el.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
      setZoom(Math.min(1, available / A4_PX));
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  });
  return { ref, zoom };
}

export default function SharedQuotationPage() {
  const { token } = useParams<{ token: string }>();
  const [preparing, setPreparing] = useState(false);
  const { ref: fitRef, zoom } = useFitA4();
  const { data, isLoading, isError } = useQuery({
    queryKey: ['shared-quotation', token],
    queryFn: async () => (await quotationService.getShared(token)).data,
    enabled: !!token,
  });

  const quotation = data?.quotation;
  const settings = withDefaults(data?.settings);
  const company = settings.brochure.companyName.trim() || settings.siteName;

  // The server's PDF uses the page title as its file name.
  useEffect(() => {
    if (!quotation) return;
    const who = quotation.guest.name ? ` - ${quotation.guest.name}` : '';
    document.title = `${quotation.title} ${quotation.durationNights}N-${quotation.durationDays}D${who} (${quotation.quoteNumber})`;
  }, [quotation]);

  const downloadPdf = async () => {
    setPreparing(true);
    try {
      await downloadQuotationPdf(token);
    } catch (error: any) {
      toast.error(error.message);
    } finally {
      setPreparing(false);
    }
  };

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
    <div className="qd-page-bg min-h-screen overflow-x-hidden bg-slate-200 text-gray-900 pb-10 sm:pb-16">
      <div className="qd-toolbar qd-no-print">
        <div className="mx-auto flex max-w-[210mm] flex-col gap-2 px-3 py-2.5 sm:flex-row sm:items-center sm:justify-between sm:gap-3 sm:px-4 sm:py-3">
          <div className="min-w-0">
            <p className="font-semibold truncate">{quotation.title} · {quotation.durationNights}N / {quotation.durationDays}D</p>
            <p className="text-xs text-gray-500 truncate">{company} · Quotation {quotation.quoteNumber}</p>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:flex sm:shrink-0">
            <Button variant="outline" onClick={() => window.open(agency.whatsAppLink(enquiry), '_blank')}>
              <MessageCircle className="h-4 w-4 mr-1.5 sm:mr-2" />
              <span className="sm:hidden">WhatsApp</span>
              <span className="hidden sm:inline">Ask on WhatsApp</span>
            </Button>
            <Button onClick={downloadPdf} disabled={preparing}>
              {preparing ? <Loader2 className="h-4 w-4 mr-1.5 sm:mr-2 animate-spin" /> : <Download className="h-4 w-4 mr-1.5 sm:mr-2" />}
              {preparing ? 'Preparing PDF…' : 'Download PDF'}
            </Button>
          </div>
        </div>
      </div>
      <div ref={fitRef} className="px-2 pt-3 sm:px-4 sm:pt-8">
        {/* Scaled down to the screen width on phones; the PDF is always full A4 size. */}
        <div className="qd-zoom" style={{ zoom }}>
          <QuotationDocument quotation={quotation} settings={settings} />
        </div>
      </div>
    </div>
  );
}
