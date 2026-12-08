'use client';

import React from 'react';
import Link from 'next/link';
import AuthShell from '@/components/account/AuthShell';
import LoginForm from '@/components/account/LoginForm';

/** Sign-in for client businesses registered by the super admin. */
export default function ClientLoginPage() {
  return (
    <AuthShell
      image="https://images.unsplash.com/photo-1524492412937-b28074a5d7da"
      imageCaption="Your quotations, your brand"
      tagline={<>Your <em className="italic text-orange-300">client</em> dashboard</>}
      taglineSub="Create beautiful tour quotations with your own logo, send them on WhatsApp and download them as PDF."
      title="Client portal"
      subtitle="Sign in with the email or username your account manager gave you."
      footer={
        <>
          No account yet? Ask your account manager to register your company.
          <span className="mx-2 text-gray-300">·</span>
          <Link href="/auth/login" className="font-semibold text-gray-600 transition-colors hover:text-blue-600 dark:text-gray-300">Customer sign-in</Link>
        </>
      }
    >
      <LoginForm submitLabel="Sign in to dashboard" />
    </AuthShell>
  );
}
