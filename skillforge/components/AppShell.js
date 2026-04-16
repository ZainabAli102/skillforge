import Link from 'next/link';
import { useRouter } from 'next/router';
import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabaseClient';

export default function AppShell({ children, user }) {
  const router = useRouter();

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    router.push('/login');
  };

  return (
    <div className="app-shell">
      <div className="topbar">
        <Link href={user ? '/dashboard' : '/'} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <span className="brand">
            ⚡ <span className="brand-accent">SKILLFORGE</span>
          </span>
        </Link>
        {user ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
            <span className="user-chip">{user.email}</span>
            <button onClick={handleSignOut} className="btn btn-ghost">Sign out</button>
          </div>
        ) : (
          <Link href="/login" className="btn btn-ghost">Sign in</Link>
        )}
      </div>
      <div className="main">{children}</div>
    </div>
  );
}
