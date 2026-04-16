import { useState } from 'react';
import { useRouter } from 'next/router';
import AppShell from '../components/AppShell';
import { supabase } from '../lib/supabaseClient';

export default function Login() {
  const router = useRouter();
  const [mode, setMode] = useState('signin'); // 'signin' | 'signup'
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      if (mode === 'signup') {
        const { data, error: signUpError } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: { full_name: fullName },
          },
        });
        if (signUpError) throw signUpError;
        
        // Sign in immediately after signup (since email confirm is off)
        if (data.session) {
          router.push('/dashboard');
        } else {
          // Try to sign in manually
          const { error: signInError } = await supabase.auth.signInWithPassword({
            email, password,
          });
          if (signInError) throw signInError;
          router.push('/dashboard');
        }
      } else {
        const { error: signInError } = await supabase.auth.signInWithPassword({
          email, password,
        });
        if (signInError) throw signInError;
        router.push('/dashboard');
      }
    } catch (err) {
      setError(err.message || 'Authentication failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AppShell user={null}>
      <div className="auth-container">
        <div className="eyebrow">
          {mode === 'signin' ? 'Welcome back' : 'Create account'}
        </div>
        <h1 className="heading-xl">
          {mode === 'signin' ? 'Sign in' : 'Get started'}
        </h1>

        <form onSubmit={handleSubmit} className="mt-3">
          {mode === 'signup' && (
            <div className="field">
              <label>Full name</label>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                required
                placeholder="Your name"
              />
            </div>
          )}
          <div className="field">
            <label>Email</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              placeholder="you@company.com"
            />
          </div>
          <div className="field">
            <label>Password</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={6}
              placeholder="At least 6 characters"
            />
          </div>

          {error && <div className="alert alert-error">{error}</div>}

          <button type="submit" className="btn btn-primary" disabled={loading} style={{ width: '100%', justifyContent: 'center', marginTop: '1rem' }}>
            {loading ? 'Please wait…' : mode === 'signin' ? 'Sign in' : 'Create account'}
          </button>
        </form>

        <div className="mt-3 text-center text-small">
          {mode === 'signin' ? (
            <>
              Don't have an account?{' '}
              <button onClick={() => setMode('signup')} style={{ color: 'var(--red)', fontWeight: 600 }}>
                Sign up
              </button>
            </>
          ) : (
            <>
              Already have an account?{' '}
              <button onClick={() => setMode('signin')} style={{ color: 'var(--red)', fontWeight: 600 }}>
                Sign in
              </button>
            </>
          )}
        </div>
      </div>
    </AppShell>
  );
}
