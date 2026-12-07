'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

/**
 * Icon-only action button with a tooltip that appears instantly on hover and on keyboard focus.
 * Pass `href` for navigation, otherwise `onClick`.
 */
export default function IconAction({
  label,
  onClick,
  href,
  danger,
  disabled,
  children,
}: {
  label: string;
  onClick?: () => void;
  href?: string;
  danger?: boolean;
  disabled?: boolean;
  children: ReactNode;
}) {
  const className = cn(
    'peer inline-flex h-8 w-8 items-center justify-center rounded-md transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 disabled:pointer-events-none disabled:opacity-40 [&_svg]:h-4 [&_svg]:w-4',
    danger ? 'text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40' : 'hover:bg-gray-100 dark:hover:bg-gray-700'
  );
  return (
    <span className="relative inline-flex">
      {href ? (
        <Link href={href} aria-label={label} className={className}>{children}</Link>
      ) : (
        <button type="button" onClick={onClick} disabled={disabled} aria-label={label} className={className}>{children}</button>
      )}
      <span
        role="tooltip"
        className="pointer-events-none absolute bottom-full left-1/2 z-20 mb-1.5 -translate-x-1/2 whitespace-nowrap rounded-md bg-gray-900 px-2 py-1 text-xs font-medium text-white opacity-0 shadow-lg transition-opacity duration-100 peer-hover:opacity-100 peer-focus-visible:opacity-100 dark:bg-gray-700"
      >
        {label}
      </span>
    </span>
  );
}
