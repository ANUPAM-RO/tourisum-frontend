'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowRight, Lock, User as UserIcon } from 'lucide-react';
import { toast } from 'sonner';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { useAuth } from '@/context/AuthContext';
import { homeFor } from '@/lib/permissions';
import FormField, { SubmitButton } from '@/components/account/FormField';

const loginSchema = z.object({
  // Clients may sign in with the username the super admin gave them.
  email: z.string().trim().min(1, 'Email or username is required'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

type LoginSchemaData = z.infer<typeof loginSchema>;

/** Sign-in form for everyone; sends the super admin and clients to the dashboard, visitors home. */
export default function LoginForm({ submitLabel = 'Sign in' }: { submitLabel?: string }) {
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const router = useRouter();

  const { register, handleSubmit, formState: { errors } } = useForm<LoginSchemaData>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  const onSubmit = async (data: LoginSchemaData) => {
    setLoading(true);
    try {
      await login(data.email, data.password);
      const stored = localStorage.getItem('user');
      const userData = stored ? JSON.parse(stored) : null;
      toast.success(userData?.name ? `Welcome back, ${userData.name.split(' ')[0]}!` : 'Login successful!');
      router.push(homeFor(userData));
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Login failed');
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5">
      <FormField
        label="Email or username"
        icon={UserIcon}
        type="text"
        autoComplete="username"
        autoCapitalize="none"
        placeholder="you@example.com or username"
        error={errors.email?.message}
        {...register('email')}
      />
      <FormField
        label="Password"
        icon={Lock}
        passwordToggle
        autoComplete="current-password"
        placeholder="Enter your password"
        error={errors.password?.message}
        {...register('password')}
      />
      <SubmitButton loading={loading} loadingLabel="Signing in..." className="w-full">
        {submitLabel}
        <ArrowRight className="h-4 w-4" />
      </SubmitButton>
    </form>
  );
}
