'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import {
  LayoutDashboard,
  MapPin,
  Building2,
  Hotel,
  UtensilsCrossed,
  Users,
  FileText,
  Image,
  Settings,
  Menu,
  X,
  ChevronLeft,
  ChevronRight,
  LogOut,
  Home,
  Loader2,
  Compass,
  CalendarCheck,
  Star,
  FileDown,
  Briefcase,
  FolderOpen,
  History,
  Palette,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/context/AuthContext';
import { SHOW_STAYS } from '@/lib/features';
import { allowed, canOpen, type Audience } from '@/lib/permissions';

/** The menu; each entry shows only to the accounts its audience allows (see lib/permissions). */
const sidebarLinks: { href: string; label: string; icon: React.ElementType; audience: Audience; group?: string }[] = [
  { href: '/admin', label: 'Dashboard', icon: LayoutDashboard, audience: 'all' },
  { href: '/admin/quotations', label: 'Quotations & PDF', icon: FileDown, audience: 'all', group: 'Quotations' },
  { href: '/admin/files', label: 'Images & Files', icon: FolderOpen, audience: 'all', group: 'Quotations' },
  { href: '/admin/activity', label: 'Activity', icon: History, audience: 'all', group: 'Quotations' },
  { href: '/admin/brand', label: 'My Brand', icon: Palette, audience: 'client', group: 'Quotations' },
  { href: '/admin/states', label: 'States', icon: MapPin, audience: 'admin', group: 'Website' },
  { href: '/admin/cities', label: 'Cities', icon: Building2, audience: 'admin', group: 'Website' },
  { href: '/admin/places', label: 'Places', icon: MapPin, audience: 'website', group: 'Website' },
  { href: '/admin/tours', label: 'Tours', icon: Compass, audience: 'website', group: 'Website' },
  { href: '/admin/reviews', label: 'Reviews', icon: Star, audience: 'admin', group: 'Website' },
  ...(SHOW_STAYS
    ? [
        { href: '/admin/hotels', label: 'Hotels', icon: Hotel, audience: 'admin' as Audience, group: 'Website' },
        { href: '/admin/restaurants', label: 'Restaurants', icon: UtensilsCrossed, audience: 'admin' as Audience, group: 'Website' },
      ]
    : []),
  { href: '/admin/clients', label: 'Clients', icon: Briefcase, audience: 'admin', group: 'Administration' },
  { href: '/admin/bookings', label: 'Bookings', icon: CalendarCheck, audience: 'admin', group: 'Administration' },
  { href: '/admin/users', label: 'Users', icon: Users, audience: 'admin', group: 'Administration' },
  { href: '/admin/uploads', label: 'Gallery', icon: Image, audience: 'admin', group: 'Administration' },
  { href: '/admin/settings', label: 'Settings', icon: Settings, audience: 'admin', group: 'Administration' },
];

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileOpen, setMobileOpen] = useState(false);
  const pathname = usePathname();
  const router = useRouter();
  const { user, isAuthenticated, isStaff, isClient, loading, logout } = useAuth();
  const links = sidebarLinks.filter((l) => allowed(user, l.audience));
  const mayOpen = canOpen(user, pathname);

  useEffect(() => {
    if (loading) return;
    if (!isAuthenticated || !isStaff) router.push('/auth/login');
    // A page this account may not open (e.g. website pages for a quotation-only client): back to its dashboard.
    else if (!mayOpen) router.replace('/admin');
  }, [isAuthenticated, isStaff, mayOpen, loading, router]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
      </div>
    );
  }

  if (!isAuthenticated || !isStaff || !mayOpen) {
    return null;
  }

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      {/* Mobile Overlay */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setMobileOpen(false)}
            className="fixed inset-0 bg-black/50 z-40 md:hidden"
          />
        )}
      </AnimatePresence>

      {/* Sidebar */}
      <aside
        className={`fixed top-0 left-0 h-full bg-white dark:bg-gray-800 shadow-xl z-50 transition-all duration-300 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        } md:translate-x-0 ${sidebarOpen ? 'w-64' : 'w-20'}`}
      >
        <div className={`flex items-center h-16 border-b dark:border-gray-700 ${sidebarOpen ? 'px-6' : 'px-4 justify-center'}`}>
          <Link href="/admin" className="flex min-w-0 items-center gap-2">
            {isClient && user?.logo
              ? <img src={user.logo} alt="" className="h-8 w-8 flex-shrink-0 rounded-lg object-contain" />
              : <MapPin className="h-8 w-8 text-blue-600 flex-shrink-0" />}
            {sidebarOpen && (
              <span className="min-w-0">
                <span className="block truncate text-lg font-bold leading-tight">{isClient ? user?.companyName || 'My Dashboard' : 'Admin Panel'}</span>
                <span className="block truncate text-[11px] font-medium text-gray-500">
                  {isClient ? (user?.access === 'full' ? 'Website + Quotations' : 'Quotation dashboard') : 'Super admin'}
                </span>
              </span>
            )}
          </Link>
          <button
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className="hidden md:flex ml-auto p-1 rounded hover:bg-gray-100 dark:hover:bg-gray-700"
          >
            {sidebarOpen ? <ChevronLeft className="h-5 w-5" /> : <ChevronRight className="h-5 w-5" />}
          </button>
          <button
            onClick={() => setMobileOpen(false)}
            className="md:hidden ml-auto p-1"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="p-4 space-y-1 overflow-y-auto h-[calc(100%-8rem)]">
          {links.map((link, i) => {
            const isActive = link.href === '/admin' ? pathname === link.href : pathname.startsWith(link.href);
            const heading = link.group && link.group !== links[i - 1]?.group ? link.group : null;
            return (
              <React.Fragment key={link.href}>
              {heading && sidebarOpen && <p className="px-4 pb-1 pt-4 text-[11px] font-semibold uppercase tracking-wider text-gray-400">{heading}</p>}
              {heading && !sidebarOpen && <div className="mx-3 my-2 border-t dark:border-gray-700" />}
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setMobileOpen(false)}
                className={`flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${
                  isActive
                    ? 'bg-blue-50 dark:bg-blue-900/30 text-blue-600'
                    : 'text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700'
                } ${!sidebarOpen ? 'justify-center' : ''}`}
              >
                <link.icon className="h-5 w-5 flex-shrink-0" />
                {sidebarOpen && <span className="font-medium whitespace-nowrap">{link.label}</span>}
              </Link>
              </React.Fragment>
            );
          })}
        </nav>

        <div className={`absolute bottom-0 left-0 right-0 border-t dark:border-gray-700 p-4 ${!sidebarOpen ? 'flex justify-center' : ''}`}>
          <div className={`flex items-center gap-3 ${!sidebarOpen ? 'flex-col' : ''}`}>
            <div className="w-10 h-10 rounded-full bg-blue-600 flex items-center justify-center text-white font-semibold flex-shrink-0">
              {user?.name?.charAt(0).toUpperCase() || 'A'}
            </div>
            {sidebarOpen && (
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium truncate">{user?.name}</p>
                <p className="text-xs text-gray-500 truncate">{user?.email}</p>
              </div>
            )}
            {sidebarOpen && (
              <button onClick={() => { logout(); router.push(isClient ? '/client/login' : '/auth/login'); }} className="p-2 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg">
                <LogOut className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className={`transition-all duration-300 ${sidebarOpen ? 'md:ml-64' : 'md:ml-20'}`}>
        {/* Top Bar */}
        <header className="sticky top-0 z-30 bg-white dark:bg-gray-800 border-b dark:border-gray-700 h-16 flex items-center px-4 md:px-6">
          <button
            onClick={() => setMobileOpen(true)}
            className="md:hidden p-2 mr-4 rounded hover:bg-gray-100 dark:hover:bg-gray-700"
          >
            <Menu className="h-5 w-5" />
          </button>
          <Link href="/" className="flex items-center gap-2 text-gray-600 dark:text-gray-300 hover:text-blue-600">
            <Home className="h-4 w-4" />
            <span className="text-sm">View Site</span>
          </Link>
        </header>

        {/* Page Content */}
        <main className="p-4 md:p-6">{children}</main>
      </div>
    </div>
  );
}
