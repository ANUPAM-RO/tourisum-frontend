'use client';

import React from 'react';
import Link from 'next/link';
import AuthShell from '@/components/account/AuthShell';
import LoginForm from '@/components/account/LoginForm';
import { useSiteSettings } from '@/lib/hooks';

export default function LoginPage() {
  const { siteName } = useSiteSettings().settings;

  return (
    <AuthShell
      image="https://images.unsplash.com/photo-1477587458883-47145ed94245"
      imageCaption="Hawa Mahal, Jaipur"
      tagline={<>Your next <em className="italic text-orange-300">journey</em> starts here</>}
      taglineSub="Sign in to pick up where you left off — your saved places and trip ideas are waiting."
      title="Welcome back"
      subtitle="Sign in to your account to continue exploring."
      footer={
        <>
          New to {siteName}?{' '}
          <Link href="/auth/register" className="font-semibold text-orange-600 transition-colors hover:text-rose-600 dark:text-orange-400">
            Create an account
          </Link>
          <span className="mx-2 text-gray-300">·</span>
          <Link href="/client/login" className="font-semibold text-gray-600 transition-colors hover:text-blue-600 dark:text-gray-300">
            Client portal
          </Link>
        </>
      }
    >
      <LoginForm />
    </AuthShell>
  );
}
