import type { CSSProperties, ReactNode } from 'react';
import {
  BadgeCheck,
  BedDouble,
  CalendarDays,
  CarFront,
  CheckCircle2,
  Clock,
  CreditCard,
  Globe,
  Headphones,
  Landmark,
  Mail,
  MapPin,
  Moon,
  Phone,
  ShieldCheck,
  Star,
  User,
  Users,
  UtensilsCrossed,
  XCircle,
} from 'lucide-react';
import { formatINR } from '@/lib/tours';
import type { Quotation, SiteSettings } from '@/types';
import './quotation.css';

/** "5N / 6D" */
export const nightsDays = (q: Pick<Quotation, 'durationDays' | 'durationNights'>) =>
  `${q.durationNights}N / ${q.durationDays}D`;

const pad2 = (n: number) => String(n).padStart(2, '0');
const nonEmpty = (items: string[] | undefined) => (items ?? []).map((s) => s.trim()).filter(Boolean);

/** A hotel's map link, only if it is a plain http(s) URL, so a typo or script URL never becomes a link. */
const safeMapLink = (url: string | undefined) => {
  const u = url?.trim();
  if (!u) return undefined;
  try {
    const parsed = new URL(u);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:' ? parsed.href : undefined;
  } catch {
    return undefined;
  }
};

/** Several lines become bullets; a single paragraph stays a paragraph. */
function RichText({ text }: { text: string }) {
  const lines = text.split('\n').map((l) => l.replace(/^\s*[-•*➢]\s*/, '').trim()).filter(Boolean);
  if (lines.length === 0) return null;
  if (lines.length === 1) return <p>{lines[0]}</p>;
  return (
    <ul className="qd-list">
      {lines.map((l, i) => <li key={i}>{l}</li>)}
    </ul>
  );
}

function Img({ src, className, alt = '' }: { src: string; className?: string; alt?: string }) {
  // Plain eager <img>: lazy images would be missing from the printed PDF.
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt={alt} className={className} loading="eager" decoding="sync" />;
}

function SectionTitle({ eyebrow, title }: { eyebrow: string; title: string }) {
  return (
    <div className="qd-title">
      <div className="qd-eyebrow">{eyebrow}</div>
      <h2 className="qd-h2">{title}</h2>
      <div className="qd-bar" />
    </div>
  );
}

/** Content that flows over as many A4 pages as needed, with a running header and footer on each. */
function FlowPages({ head, foot, children }: { head: ReactNode; foot: ReactNode; children: ReactNode }) {
  return (
    <table className="qd-flow">
      <thead><tr><td><div className="qd-runhead">{head}</div></td></tr></thead>
      <tfoot><tr><td><div className="qd-runfoot">{foot}</div></td></tr></tfoot>
      <tbody><tr><td><div className="qd-flow-body">{children}</div></td></tr></tbody>
    </table>
  );
}

function Stars({ n }: { n: number }) {
  if (!n) return null;
  return (
    <div className="qd-stars" aria-label={`${n} star`}>
      {Array.from({ length: n }, (_, i) => <Star key={i} />)}
    </div>
  );
}

export default function QuotationDocument({ quotation: q, settings }: { quotation: Quotation; settings: SiteSettings }) {
  const b = settings.brochure;
  const company = b.companyName.trim() || settings.siteName;
  const { phone, whatsapp, email, address } = settings.contact;
  const website = b.website.trim();
  const show = q.sections;

  const paymentPolicy = nonEmpty(q.paymentPolicy).length ? nonEmpty(q.paymentPolicy) : nonEmpty(b.paymentPolicy);
  const cancellationPolicy = nonEmpty(q.cancellationPolicy).length ? nonEmpty(q.cancellationPolicy) : nonEmpty(b.cancellationPolicy);
  const terms = nonEmpty(q.terms).length ? nonEmpty(q.terms) : nonEmpty(b.terms);
  const guidelines = nonEmpty(q.guidelines).length ? nonEmpty(q.guidelines) : nonEmpty(b.guidelines);
  const inclusions = nonEmpty(q.inclusions);
  const exclusions = nonEmpty(q.exclusions);
  const days = q.days.filter((d) => d.title.trim() || d.description.trim());
  const hotels = q.hotels.filter((h) => h.name.trim());
  const sights = q.sights.filter((s) => s.name.trim() || s.image);
  const bank = b.bank;
  const hasBank = !!(bank.accountNumber || bank.upiId || bank.qrImage);

  const style = { '--qd-primary': b.primaryColor || '#1e4d8c', '--qd-accent': b.accentColor || '#f59e0b' } as CSSProperties;
  const titleSize = q.title.length <= 8 ? '62pt' : q.title.length <= 14 ? '48pt' : q.title.length <= 22 ? '36pt' : '28pt';
  const travellers = [
    q.guest.adults ? `${q.guest.adults} Adult${q.guest.adults > 1 ? 's' : ''}` : '',
    q.guest.children ? `${q.guest.children} Child${q.guest.children > 1 ? 'ren' : ''}` : '',
  ].filter(Boolean).join(', ');
  const issued = new Date(q.updatedAt || Date.now()).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

  const runHead = (
    <>
      <strong>{company}</strong>
      <span>{q.title} · {nightsDays(q)}</span>
    </>
  );
  const runFoot = (
    <>
      <span>{[phone, email, website].filter(Boolean).join('  ·  ')}</span>
      <span>Quotation {q.quoteNumber}</span>
    </>
  );

  const info: { icon: typeof User; label: string; value: string }[] = [
    { icon: User, label: 'Guest name', value: q.guest.name },
    { icon: Clock, label: 'Duration', value: nightsDays(q) },
    { icon: Users, label: 'Travellers', value: travellers },
    { icon: BedDouble, label: 'Rooms', value: q.guest.rooms },
    { icon: UtensilsCrossed, label: 'Meal plan', value: q.guest.mealPlan },
    { icon: Star, label: 'Hotel category', value: q.hotelCategory },
    { icon: MapPin, label: 'Pick-up', value: q.guest.pickup },
    { icon: MapPin, label: 'Drop', value: q.guest.drop },
    { icon: CalendarDays, label: 'Travel date', value: q.guest.travelDate },
  ].filter((i) => i.value);

  const featureIcons = [BadgeCheck, Headphones, ShieldCheck, CreditCard, Star, CheckCircle2];
  // Background: the first thank-you photo, else the (large) cover. Collage: the other thank-you photos, else sight photos.
  const closingBg = b.thankYouImages[0] || q.coverImage;
  const collage = (b.thankYouImages.length > 1 ? b.thankYouImages.slice(1) : sights.map((s) => s.image).filter(Boolean)).slice(0, 3);

  return (
    <div className="qd-root" style={style}>
      {/* 1 — Cover */}
      <section className="qd-sheet">
        {q.coverImage ? <Img src={q.coverImage} className="qd-cover-img" /> : <div className="qd-cover-fallback" />}
        <div className="qd-cover-shade" />
        <div className="qd-cover-top">
          <div className="qd-brand">
            {b.logo && <Img src={b.logo} />}
            <div className="qd-brand-name">{company}</div>
          </div>
          <div className="qd-cover-meta">
            <strong>Tour Plan</strong>
            {q.quoteNumber}<br />{issued}
          </div>
        </div>
        <div className="qd-cover-center">
          {q.tagline && <div className="qd-cover-tagline">{q.tagline}</div>}
          <h1 className="qd-cover-title" style={{ fontSize: titleSize }}>{q.title}</h1>
          {q.route && <div className="qd-cover-route">{q.route}</div>}
        </div>
        <div className="qd-cover-bottom">
          {q.guest.name && <div className="qd-cover-for">Specially prepared for<strong>{q.guest.name}</strong></div>}
          <div className="qd-stats">
            <div className="qd-stat"><span>Duration</span><strong>{nightsDays(q)}</strong></div>
            <div className="qd-stat">
              <span>Package</span>
              <strong>{q.price ? formatINR(q.price) : 'On request'}</strong>
              {q.price ? <em>{q.priceLabel}</em> : null}
            </div>
            <div className="qd-stat"><span>Stay</span><strong>{q.hotelCategory || 'Handpicked'}</strong></div>
          </div>
          {b.coverServices.length > 0 && (
            <div className="qd-services">
              {b.coverServices.map((s) => <span key={s}><CheckCircle2 />{s}</span>)}
            </div>
          )}
          <div className="qd-cover-foot">
            {phone && <span><Phone />{phone}</span>}
            {email && <span><Mail />{email}</span>}
            {website && <span><Globe />{website}</span>}
          </div>
        </div>
      </section>

      {/* 2 — Destination intro */}
      {show.intro && (q.intro.text.trim() || q.intro.image) && (
        <section className="qd-sheet">
          <div className="qd-split">
            <div className="qd-split-img">
              {q.intro.image || q.coverImage ? <Img src={q.intro.image || q.coverImage} className="qd-fill" /> : <div className="qd-cover-fallback" />}
            </div>
            <div className="qd-split-text">
              <div className="qd-eyebrow">Discover the magic of</div>
              <div className="qd-big-title" style={{ fontSize: q.title.length <= 9 ? '40pt' : '28pt' }}>{q.title}</div>
              <div className="qd-bar" style={{ margin: '0 0 7mm' }} />
              {q.intro.title && <div className="qd-lead">{q.intro.title}</div>}
              <div className="qd-pre">{q.intro.text}</div>
            </div>
          </div>
        </section>
      )}

      {/* 3 — About the company */}
      {show.about && b.aboutText.trim() && (
        <section className="qd-sheet">
          <div className="qd-about-photo">
            {b.aboutImage || q.coverImage ? <Img src={b.aboutImage || q.coverImage} className="qd-fill" /> : <div className="qd-cover-fallback" />}
          </div>
          <div className="qd-about-band">
            <div className="qd-eyebrow">{company}</div>
            <h2 className="qd-h2">{b.aboutTitle || 'Travel With Us'}</h2>
            <div className="qd-bar" style={{ margin: '3.5mm 0 5mm' }} />
            {b.aboutText.split(/\n\s*\n/).map((p, i) => <p key={i} className="qd-pre">{p.trim()}</p>)}
          </div>
          {settings.highlights.length > 0 && (
            <div className="qd-features">
              {settings.highlights.slice(0, 6).map((h, i) => {
                const Icon = featureIcons[i % featureIcons.length];
                return <div key={h} className="qd-feature"><Icon />{h}</div>;
              })}
            </div>
          )}
        </section>
      )}

      {/* 4 — Tour details, then the day-wise itinerary from a new page */}
      <FlowPages head={runHead} foot={runFoot}>
        <div className="qd-section">
          <div className="qd-details-head">
            <SectionTitle eyebrow="Your personalised" title="Tour Details" />
            {q.guest.name && <div className="qd-details-for">Prepared for<strong>{q.guest.name}</strong></div>}
          </div>
          <div className="qd-info-grid">
            {info.map(({ icon: Icon, label, value }) => (
              <div key={label} className="qd-info"><Icon /><div><span>{label}</span><strong>{value}</strong></div></div>
            ))}
          </div>
          <div className="qd-details-row" style={q.vehicle.name ? undefined : { gridTemplateColumns: '1fr' }}>
            {q.vehicle.name && (
              <div className="qd-vehicle">
                {q.vehicle.image && (
                  <div className="qd-vehicle-img"><Img src={q.vehicle.image} className="qd-fill" /></div>
                )}
                <div className="qd-vehicle-body">
                  <span><CarFront style={{ display: 'inline', width: '3.5mm', height: '3.5mm', verticalAlign: '-0.6mm' }} /> Vehicle for the tour</span>
                  <strong>{q.vehicle.name}</strong>
                  {q.vehicle.description && <p>{q.vehicle.description}</p>}
                </div>
              </div>
            )}
            <div className="qd-price">
              <span>Package price</span>
              <div className="qd-price-amount">{q.price ? formatINR(q.price) : 'On request'}</div>
              {q.price ? <div className="qd-price-label">{q.priceLabel}</div> : null}
              {q.totalPrice ? (
                <div className="qd-price-total">Total package cost: <strong>{formatINR(q.totalPrice)}</strong></div>
              ) : null}
              {q.priceNote && <div className="qd-price-note qd-pre">{q.priceNote}</div>}
            </div>
          </div>
        </div>
      </FlowPages>

      {days.length > 0 && (
        <FlowPages head={runHead} foot={runFoot}>
          <div className="qd-section">
            <SectionTitle eyebrow="Day by day" title="Detailed Itinerary" />
            <div className="qd-days">
              {days.map((d, i) => {
                const imgs = d.images.filter(Boolean).slice(0, 3);
                const meals = nonEmpty(d.meals);
                return (
                  <div key={i} className="qd-day">
                    <div className="qd-day-badge"><span>Day</span><strong>{pad2(i + 1)}</strong></div>
                    <div className="qd-day-card">
                      <div className="qd-day-head"><h3 className="qd-day-title">{d.title}</h3></div>
                      {d.description.trim() && <div className="qd-day-text"><RichText text={d.description} /></div>}
                      {imgs.length > 0 && (
                        <div className={`qd-day-imgs n${imgs.length}`}>
                          {imgs.map((src, j) => <Img key={j} src={src} />)}
                        </div>
                      )}
                      {(d.stay || meals.length > 0) && (
                        <div className="qd-day-foot">
                          {d.stay && <span><Moon />Overnight: <strong>{d.stay}</strong></span>}
                          {meals.length > 0 && <span><UtensilsCrossed />Meals: <strong>{meals.join(', ')}</strong></span>}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </FlowPages>
      )}

      {/* 5 — Hotels, inclusions & exclusions, sights */}
      {((show.hotels && hotels.length > 0) || inclusions.length > 0 || exclusions.length > 0 || (show.sights && sights.length > 0)) && (
        <FlowPages head={runHead} foot={runFoot}>
          {show.hotels && hotels.length > 0 && (
            <div className="qd-section">
              <SectionTitle eyebrow="Where you'll stay" title="Your Hotels" />
              <div className="qd-hotels">
                {hotels.map((h, i) => (
                  <div key={i} className="qd-hotel">
                    {h.image && (
                      <div className="qd-hotel-img">
                        <Img src={h.image} className="qd-fill" />
                        {h.nights > 0 && <div className="qd-hotel-nights">{h.nights} Night{h.nights > 1 ? 's' : ''}</div>}
                      </div>
                    )}
                    <div className="qd-hotel-body">
                      {!h.image && h.nights > 0 && (
                        <div className="qd-hotel-nights" style={{ position: 'static', display: 'inline-block', marginBottom: '2mm' }}>{h.nights} Night{h.nights > 1 ? 's' : ''}</div>
                      )}
                      <strong>{h.name}</strong>
                      <Stars n={h.starRating} />
                      {h.location && <p><MapPin />{h.location}</p>}
                      {h.roomType && <p><BedDouble />{h.roomType}</p>}
                      {safeMapLink(h.googleMapLink) && (
                        <a className="qd-hotel-map" href={safeMapLink(h.googleMapLink)} target="_blank" rel="noopener noreferrer">
                          <MapPin />View on Google Maps
                        </a>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {(inclusions.length > 0 || exclusions.length > 0) && (
            <div className="qd-section" style={inclusions.length + exclusions.length <= 24 ? { breakInside: 'avoid' } : undefined}>
              <SectionTitle eyebrow="What's covered" title="Inclusions & Exclusions" />
              <div className="qd-inex" style={inclusions.length && exclusions.length ? undefined : { gridTemplateColumns: '1fr' }}>
                {inclusions.length > 0 && (
                  <div className="qd-inex-col in">
                    <div className="qd-inex-head"><CheckCircle2 />Inclusions</div>
                    <ul>{inclusions.map((x, i) => <li key={i}><CheckCircle2 />{x}</li>)}</ul>
                  </div>
                )}
                {exclusions.length > 0 && (
                  <div className="qd-inex-col ex">
                    <div className="qd-inex-head"><XCircle />Exclusions</div>
                    <ul>{exclusions.map((x, i) => <li key={i}><XCircle />{x}</li>)}</ul>
                  </div>
                )}
              </div>
            </div>
          )}

          {show.sights && sights.length > 0 && (
            <div className="qd-section">
              <SectionTitle eyebrow="Places you'll see" title={`Scenic Sites of ${q.title}`} />
              <div className="qd-sights">
                {sights.map((s, i) => (
                  <figure key={i} className="qd-sight" style={{ margin: 0 }}>
                    {s.image && <Img src={s.image} className="qd-fill" />}
                    {s.name && <figcaption>{s.name}</figcaption>}
                  </figure>
                ))}
              </div>
            </div>
          )}
        </FlowPages>
      )}

      {/* 6 — Policies, terms, guidelines, booking & bank */}
      {((show.policies && (paymentPolicy.length || cancellationPolicy.length)) || (show.terms && terms.length) || (show.guidelines && guidelines.length) || (show.bank && (hasBank || b.bookingText))) ? (
        <FlowPages head={runHead} foot={runFoot}>
          {show.policies && (paymentPolicy.length > 0 || cancellationPolicy.length > 0) && (
            <div className="qd-section">
              <SectionTitle eyebrow="Good to know" title="Payment & Cancellation" />
              <div className="qd-cards-2" style={paymentPolicy.length && cancellationPolicy.length ? undefined : { gridTemplateColumns: '1fr' }}>
                {paymentPolicy.length > 0 && (
                  <div className="qd-card">
                    <h3><CreditCard />Payment policy</h3>
                    <ul className="qd-list">{paymentPolicy.map((x, i) => <li key={i}>{x}</li>)}</ul>
                  </div>
                )}
                {cancellationPolicy.length > 0 && (
                  <div className="qd-card">
                    <h3><CalendarDays />Cancellation policy</h3>
                    <ul className="qd-list">{cancellationPolicy.map((x, i) => <li key={i}>{x}</li>)}</ul>
                  </div>
                )}
              </div>
            </div>
          )}

          {show.terms && terms.length > 0 && (
            <div className="qd-section">
              <SectionTitle eyebrow="Please read" title="Terms & Conditions" />
              <ul className="qd-list qd-numbered qd-small-list">{terms.map((x, i) => <li key={i}>{x}</li>)}</ul>
            </div>
          )}

          {show.guidelines && guidelines.length > 0 && (
            <div className="qd-section">
              <SectionTitle eyebrow="Before you travel" title="Guidelines" />
              <ul className="qd-list qd-small-list">{guidelines.map((x, i) => <li key={i}>{x}</li>)}</ul>
            </div>
          )}

          {show.bank && (hasBank || b.bookingText.trim()) && (
            <div className="qd-section qd-avoid">
              <SectionTitle eyebrow="Confirm your trip" title="Booking & Payment" />
              {b.bookingText.split(/\n\s*\n/).filter((p) => p.trim()).map((p, i) => (
                <p key={i} className="qd-pre" style={{ margin: '0 0 3mm' }}>{p.trim()}</p>
              ))}
              {hasBank && (
                <div className="qd-bank">
                  <div>
                    <h3 style={{ margin: '0 0 3mm', fontSize: '10pt', letterSpacing: '0.2em', textTransform: 'uppercase', color: 'var(--qd-primary)', display: 'flex', alignItems: 'center', gap: '2mm' }}>
                      <Landmark style={{ width: '4.5mm', height: '4.5mm', color: 'var(--qd-accent)' }} /> Bank account details
                    </h3>
                    <table>
                      <tbody>
                        {[
                          ['Account name', bank.accountName],
                          ['Account number', bank.accountNumber],
                          ['Account type', bank.accountType],
                          ['Bank', bank.bankName],
                          ['Branch', bank.branch],
                          ['IFSC code', bank.ifsc],
                          ['UPI ID', bank.upiId],
                        ].filter(([, v]) => v).map(([k, v]) => <tr key={k}><td>{k}</td><td>{v}</td></tr>)}
                      </tbody>
                    </table>
                  </div>
                  {bank.qrImage && (
                    <div className="qd-qr"><Img src={bank.qrImage} />Scan to pay</div>
                  )}
                </div>
              )}
            </div>
          )}
        </FlowPages>
      ) : null}

      {/* 7 — Thank you & contact */}
      <section className="qd-sheet">
        {closingBg ? <Img src={closingBg} className="qd-cover-img" /> : <div className="qd-cover-fallback" />}
        <div className="qd-close-shade" />
        <div className="qd-close">
          <div className="qd-brand">
            {b.logo && <Img src={b.logo} />}
            <div className="qd-brand-name">{company}</div>
          </div>
          <div className="qd-thanks" style={{ marginTop: '18mm' }}>Thank <em>You</em></div>
          {b.thankYouText && <p className="qd-pre">{b.thankYouText}</p>}
          {collage.length > 0 && (
            <div className="qd-collage">
              {collage.map((src, i) => <Img key={i} src={src} />)}
            </div>
          )}
          <div className="qd-contact-card">
            <h3>Talk to us</h3>
            {phone && <div className="qd-contact-line"><Phone /><div><small>Phone</small>{phone}</div></div>}
            {(whatsapp || phone) && <div className="qd-contact-line"><Phone /><div><small>WhatsApp</small>{whatsapp || phone}</div></div>}
            {email && <div className="qd-contact-line"><Mail /><div><small>Email</small>{email}</div></div>}
            {website && <div className="qd-contact-line"><Globe /><div><small>Website</small>{website}</div></div>}
            {address && <div className="qd-contact-line"><MapPin /><div><small>Office</small>{address}</div></div>}
            {b.registrationNo && <div className="qd-contact-line"><BadgeCheck /><div><small>Registration no.</small>{b.registrationNo}</div></div>}
          </div>
        </div>
      </section>
    </div>
  );
}
