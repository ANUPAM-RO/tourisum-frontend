import type { User } from '@/types';

/**
 * Who may open an admin-panel page. The backend checks the same rules on every request;
 * this only decides what the menu shows and where the browser is sent.
 *  - all: the super admin and every client
 *  - website: the super admin and clients with full website access (a client sees only their own tours and places)
 *  - admin: the super admin only
 *  - client: clients only
 */
export type Audience = 'all' | 'website' | 'admin' | 'client';

export const isSuperAdmin = (u: User | null | undefined) => u?.role === 'admin';
export const isClientUser = (u: User | null | undefined) => u?.role === 'client';
/** Anyone who works in the dashboard. */
export const isStaffUser = (u: User | null | undefined) => isSuperAdmin(u) || isClientUser(u);
/** May manage website content (tours, places, hotels…). */
export const canEditWebsite = (u: User | null | undefined) => isSuperAdmin(u) || (isClientUser(u) && u?.access === 'full');

export function allowed(u: User | null | undefined, audience: Audience) {
  switch (audience) {
    case 'all': return isStaffUser(u);
    case 'website': return canEditWebsite(u);
    case 'admin': return isSuperAdmin(u);
    case 'client': return isClientUser(u);
  }
}

/** Which audience each admin-panel section belongs to; the longest matching prefix wins. */
export const PAGE_AUDIENCE: [string, Audience][] = [
  ['/admin/quotations', 'all'],
  ['/admin/files', 'all'],
  ['/admin/activity', 'all'],
  ['/admin/brand', 'client'],
  ['/admin/clients', 'admin'],
  ['/admin/users', 'admin'],
  ['/admin/settings', 'admin'],
  ['/admin/bookings', 'admin'],
  ['/admin/uploads', 'admin'],
  ['/admin/states', 'admin'],
  ['/admin/cities', 'admin'],
  ['/admin/places', 'website'],
  ['/admin/tours', 'website'],
  ['/admin/reviews', 'admin'],
  ['/admin/hotels', 'admin'],
  ['/admin/restaurants', 'admin'],
];

export function canOpen(u: User | null | undefined, pathname: string) {
  if (pathname === '/admin' || pathname === '/admin/') return isStaffUser(u);
  const match = PAGE_AUDIENCE.filter(([p]) => pathname === p || pathname.startsWith(`${p}/`)).sort((a, b) => b[0].length - a[0].length)[0];
  // Pages not listed are the super admin's.
  return allowed(u, match ? match[1] : 'admin');
}

/** Where to go after signing in. */
export const homeFor = (u: User | null | undefined) => (isStaffUser(u) ? '/admin' : '/');
