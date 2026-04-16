import { useEffect, useState } from 'react';
import { useRouter } from 'next/router';
import Link from 'next/link';
import AppShell from '../components/AppShell';
import { supabase } from '../lib/supabaseClient';

const TRACKS = [
  { id: 'sales', label: 'Sales', desc: 'Prospecting, discovery, negotiation, account growth' },
  { id: 'customer_service', label: 'Customer Service', desc: 'Resolution, de-escalation, service recovery' },
  { id: 'executive_assistant', label: 'Executive Assistant', desc: 'Gatekeeping, briefings, governance support' },
];

export default function Dashboard() {
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [selectedTrack, setSelectedTrack] = useState('sales');
  const [modules, setModules] = useState([]);
  const [progress, setProgress] = useState({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        router.push('/login');
        return;
      }
      setUser(session.user);

      // Fetch profile
      const { data: profileData } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', session.user.id)
        .single();
      setProfile(profileData);

      if (profileData?.assigned_track) {
        setSelectedTrack(profileData.assigned_track);
      }

      setLoading(false);
    })();
  }, [router]);

  useEffect(() => {
    if (!user || !selectedTrack) return;

    (async () => {
      // Fetch modules for selected track
      const { data: modulesData } = await supabase
        .from('modules')
        .select('*')
        .eq('track', selectedTrack)
        .order('order_index');
      setModules(modulesData || []);

      // Fetch user progress
      const { data: progressData } = await supabase
        .from('user_progress')
        .select('*')
        .eq('user_id', user.id);
      
      const progressMap = {};
      (progressData || []).forEach(p => {
        progressMap[p.module_id] = p;
      });
      setProgress(progressMap);
    })();
  }, [user, selectedTrack]);

  if (loading) {
    return (
      <AppShell user={user}>
        <div className="text-center mt-4">Loading…</div>
      </AppShell>
    );
  }

  const modulesByLevel = modules.reduce((acc, m) => {
    if (!acc[m.level]) acc[m.level] = [];
    acc[m.level].push(m);
    return acc;
  }, {});

  const levelLabel = {
    1: 'Beginner',
    2: 'Intermediate',
    3: 'Advanced'
  };

  return (
    <AppShell user={user}>
      <div className="mb-4">
        <div className="eyebrow">Your learning dashboard</div>
        <h1 className="heading-xl">
          {profile?.full_name ? `Hi ${profile.full_name.split(' ')[0]},` : 'Welcome'}
        </h1>
        <p className="text-muted">Pick a track, then a module to start practicing.</p>
      </div>

      {/* Track selector */}
      <div className="mb-4">
        <div className="flex gap-1" style={{ flexWrap: 'wrap' }}>
          {TRACKS.map(track => (
            <button
              key={track.id}
              onClick={() => setSelectedTrack(track.id)}
              className="btn"
              style={{
                background: selectedTrack === track.id ? 'var(--ink)' : 'transparent',
                color: selectedTrack === track.id ? 'var(--bg)' : 'var(--ink2)',
                border: `1.5px solid ${selectedTrack === track.id ? 'var(--ink)' : 'var(--border)'}`,
              }}
            >
              {track.label}
            </button>
          ))}
        </div>
        <p className="text-small mt-1" style={{ color: 'var(--ink3)' }}>
          {TRACKS.find(t => t.id === selectedTrack)?.desc}
        </p>
      </div>

      {/* Modules by level */}
      {[1, 2, 3].map(level => (
        modulesByLevel[level] && modulesByLevel[level].length > 0 && (
          <div key={level} className="mb-4">
            <div className="flex items-center gap-2 mb-2">
              <span className="badge badge-ink">{levelLabel[level]}</span>
              <span className="text-small" style={{ color: 'var(--ink3)' }}>
                {modulesByLevel[level].length} modules
              </span>
            </div>
            <div className="module-grid">
              {modulesByLevel[level].map(m => {
                const p = progress[m.id];
                return (
                  <Link 
                    href={`/module/${m.id}`}
                    key={m.id}
                    className="module-card"
                  >
                    <div className="code">{m.module_code}</div>
                    <h3>{m.title}</h3>
                    <p>{m.description}</p>
                    <div className="meta">
                      <span>⏱ {m.suggested_hours}h</span>
                      {p && (
                        <span style={{ 
                          color: p.status === 'completed' ? 'var(--green)' : 'var(--amber)',
                          fontWeight: 600
                        }}>
                          {p.status === 'completed' ? '✓ Completed' : `${Math.round((p.best_score || 0) * 100)}%`}
                        </span>
                      )}
                    </div>
                  </Link>
                );
              })}
            </div>
          </div>
        )
      ))}
    </AppShell>
  );
}
