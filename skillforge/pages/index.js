import { useEffect } from 'react';
import { useRouter } from 'next/router';
import Link from 'next/link';
import AppShell from '../components/AppShell';
import { supabase } from '../lib/supabaseClient';

export default function Home() {
  const router = useRouter();

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session) {
        router.push('/dashboard');
      }
    });
  }, [router]);

  return (
    <AppShell user={null}>
      <div style={{ maxWidth: 640, margin: '3rem auto', textAlign: 'center' }}>
        <div className="eyebrow">Behavior Change Engine</div>
        <h1 className="heading-xl">
          Don't just learn skills.<br />
          <em>Practice them until they stick.</em>
        </h1>
        <p className="text-muted mb-4" style={{ fontSize: '1.05rem' }}>
          A training platform built around high-fidelity AI simulations, 
          spaced retrieval, and evidenced behavioral progression.
          <br />
          <span style={{ fontSize: '0.9rem' }}>MENA-focused. Sales, Customer Service, Executive Assistants.</span>
        </p>
        <div className="flex gap-2 items-center" style={{ justifyContent: 'center' }}>
          <Link href="/login" className="btn btn-primary">Get started →</Link>
        </div>
      </div>
    </AppShell>
  );
}
