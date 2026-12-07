/** File name from a Content-Disposition header, preferring the UTF-8 `filename*` form. */
function fileNameFrom(header: string | null, fallback: string) {
  if (!header) return fallback;
  const utf8 = /filename\*=UTF-8''([^;]+)/i.exec(header);
  if (utf8) return decodeURIComponent(utf8[1]);
  const plain = /filename="?([^";]+)"?/i.exec(header);
  return plain ? plain[1] : fallback;
}

/**
 * Downloads a quotation as a PDF file. The server renders it (a few seconds), so callers
 * should show a busy state while this runs. Throws with a readable message on failure.
 */
export async function downloadQuotationPdf(shareToken: string) {
  const res = await fetch(`/quotation/${shareToken}/pdf`);
  if (!res.ok) {
    const body = await res.json().catch(() => null);
    throw new Error(body?.message || 'Could not create the PDF. Please try again.');
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileNameFrom(res.headers.get('Content-Disposition'), `quotation-${shareToken}.pdf`);
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
