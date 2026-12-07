import { existsSync } from 'fs';
import type { NextRequest } from 'next/server';
import puppeteer, { type Browser } from 'puppeteer-core';

// GET /quotation/<token>/pdf — the quotation page rendered to an A4 PDF file by headless Chrome,
// so "Download PDF" saves a real file instead of opening the browser's print window.

export const runtime = 'nodejs';
export const maxDuration = 60;

/** Installed browsers used when running on a PC or server; serverless hosts use @sparticuz/chromium. */
const LOCAL_BROWSERS = [
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  '/usr/bin/google-chrome',
  '/usr/bin/google-chrome-stable',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
];

async function launchBrowser(): Promise<Browser> {
  const local = process.env.CHROME_PATH || LOCAL_BROWSERS.find((p) => existsSync(p));
  if (local) {
    return puppeteer.launch({ executablePath: local, headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'] });
  }
  const chromium = (await import('@sparticuz/chromium')).default;
  return puppeteer.launch({ executablePath: await chromium.executablePath(), args: chromium.args, headless: true });
}

/**
 * Where the headless browser opens the quotation page. Taken from configuration, never from the
 * request's Host header, so a forged header cannot point the server's browser at another site.
 */
function siteOrigin() {
  if (process.env.PDF_SITE_URL) return process.env.PDF_SITE_URL.replace(/\/+$/, '');
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  if (process.env.VERCEL_URL) return `https://${process.env.VERCEL_URL}`;
  return `http://localhost:${process.env.PORT || 3000}`;
}

/** "Kashmir 5N-6D - Mr. Anupam (Q-DEMO)" → a filename every OS accepts. */
const safeFileName = (title: string) =>
  (title.replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 120) || 'quotation') + '.pdf';

export async function GET(_req: NextRequest, ctx: RouteContext<'/quotation/[token]/pdf'>) {
  const { token } = await ctx.params;
  if (!/^[A-Za-z0-9_-]{1,64}$/.test(token)) {
    return Response.json({ success: false, message: 'Invalid quotation link' }, { status: 400 });
  }

  let browser: Browser | null = null;
  try {
    browser = await launchBrowser();
    const page = await browser.newPage();
    await page.setViewport({ width: 1200, height: 1600 });
    // Not "networkidle": the waits below cover what the PDF needs, and idle can take many seconds.
    await page.goto(`${siteOrigin()}/quotation/${token}`, { waitUntil: 'domcontentloaded', timeout: 45000 });

    // The page loads the quotation in the browser; wait until it has rendered (or reported it missing).
    await page.waitForFunction(
      () => document.querySelector('.qd-root') || document.body.innerText.includes('Quotation not found'),
      { timeout: 30000 }
    );
    if (!(await page.$('.qd-root'))) {
      return Response.json({ success: false, message: 'Quotation not found' }, { status: 404 });
    }
    // Every photo and web font must be in before printing.
    await page.evaluate(async () => {
      await Promise.all(
        Array.from(document.images)
          .filter((img) => !img.complete)
          .map((img) => new Promise((done) => { img.onload = img.onerror = done; }))
      );
      await document.fonts.ready;
    });

    const pdf = await page.pdf({ printBackground: true, preferCSSPageSize: true });
    const fileName = safeFileName(await page.title());
    return new Response(Buffer.from(pdf), {
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="${fileName.replace(/[^\x20-\x7e]/g, '_')}"; filename*=UTF-8''${encodeURIComponent(fileName)}`,
        'Cache-Control': 'no-store',
      },
    });
  } catch (error) {
    console.error('Quotation PDF failed:', error);
    return Response.json({ success: false, message: 'Could not create the PDF. Please try again.' }, { status: 500 });
  } finally {
    await browser?.close();
  }
}
