import { useEffect, useState } from 'react';
import { useRouter } from 'next/router';
import Link from 'next/link';
import AppShell from '../../../components/AppShell';
import { supabase } from '../../../lib/supabaseClient';

export default function Evaluation() {
  const router = useRouter();
  const { sessionId } = router.query;

  const [user, setUser] = useState(null);
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showTranscript, setShowTranscript] = useState(false);

  useEffect(() => {
    (async () => {
      const { data: { session: authSession } } = await supabase.auth.getSession();
      if (!authSession) {
        router.push('/login');
        return;
      }
      setUser(authSession.user);
    })();
  }, [router]);

  useEffect(() => {
    if (!sessionId || !user) return;

    (async () => {
      const { data, error: err } = await supabase
        .from('practice_sessions')
        .select('*, skills(*, modules(*))')
        .eq('id', sessionId)
        .single();

      if (err || !data) {
        setError('Session not found');
        setLoading(false);
        return;
      }

      if (!data.completed_at) {
        router.push(`/sim/${sessionId}`);
        return;
      }

      setSession(data);
      setLoading(false);
    })();
  }, [sessionId, user, router]);

  if (loading) {
    return (
      <AppShell user={user}>
        <div className="text-center mt-4">Loading your coaching report…</div>
      </AppShell>
    );
  }

  if (error || !session) {
    return (
      <AppShell user={user}>
        <div className="alert alert-error">{error || 'Session not found'}</div>
      </AppShell>
    );
  }

  const module = session.skills?.modules;
  const skill = session.skills;
  const dimensions = session.behavioral_scores?.dimensions || [];
  const overallScore = session.overall_score || 0;
  const scorePercent = Math.round(overallScore * 100);
  
  const scoreClass = overallScore >= 0.8 ? 'good' : overallScore >= 0.6 ? 'ok' : 'poor';
  const scoreLabel = overallScore >= 0.8 
    ? 'Strong performance' 
    : overallScore >= 0.7 
    ? 'Solid — ready to progress' 
    : overallScore >= 0.5 
    ? 'Getting there — one more attempt recommended' 
    : 'Needs work — retry with focus';

  const retestDate = session.spaced_retest_scheduled_at 
    ? new Date(session.spaced_retest_scheduled_at)
    : null;

  return (
    <AppShell user={user}>
      <Link href={`/module/${module?.id}`} className="btn btn-ghost mb-2">← Back to module</Link>

      {/* Score hero */}
      <div className="card-elevated mb-3" style={{ textAlign: 'center', padding: '2.5rem 2rem' }}>
        <div className="eyebrow">Your behavioral score</div>
        <div style={{ 
          fontFamily: 'var(--serif)', 
          fontSize: '4rem', 
          fontWeight: 400, 
          lineHeight: 1, 
          color: overallScore >= 0.7 ? 'var(--green)' : overallScore >= 0.5 ? 'var(--amber)' : 'var(--red)',
          margin: '0.5rem 0' 
        }}>
          {scorePercent}%
        </div>
        <div style={{ fontSize: '1rem', color: 'var(--ink2)', marginBottom: '0.5rem' }}>
          {scoreLabel}
        </div>
        {session.ready_for_next && (
          <span className="badge badge-green" style={{ fontSize: '0.7rem', padding: '0.3rem 0.7rem' }}>
            ✓ Ready for next module
          </span>
        )}
      </div>

      {/* Coaching summary */}
      {session.coaching_summary && (
        <div className="card mb-3" style={{ background: 'var(--amber-bg)', borderColor: '#e0d4b0' }}>
          <div className="eyebrow" style={{ color: 'var(--amber)' }}>Coaching summary</div>
          <p style={{ fontSize: '0.95rem', color: 'var(--ink)', marginTop: '0.4rem', lineHeight: 1.65 }}>
            {session.coaching_summary}
          </p>
        </div>
      )}

      {/* Dimension breakdown */}
      {dimensions.length > 0 && (
        <div className="mb-3">
          <div className="eyebrow">Behavioral breakdown</div>
          <h2 className="heading-lg mb-2">How you performed on each dimension</h2>
          
          {dimensions.map((d, idx) => {
            const dScorePercent = Math.round((d.score || 0) * 100);
            const dClass = d.score >= 0.8 ? 'good' : d.score >= 0.6 ? 'ok' : 'poor';
            
            return (
              <div key={idx} className="dimension-card">
                <div className="flex items-center justify-between mb-1">
                  <h4>{d.name}</h4>
                  <span className="text-mono text-small" style={{ 
                    fontWeight: 600,
                    color: d.score >= 0.7 ? 'var(--green)' : d.score >= 0.5 ? 'var(--amber)' : 'var(--red)'
                  }}>
                    {dScorePercent}%
                  </span>
                </div>
                <div className="score-bar">
                  <div className="score-bar-track">
                    <div 
                      className={`score-bar-fill ${dClass}`}
                      style={{ width: `${dScorePercent}%` }}
                    />
                  </div>
                </div>
                {d.evidence && (
                  <div className="evidence">
                    <strong style={{ fontStyle: 'normal', color: 'var(--ink3)' }}>Evidence:</strong> {d.evidence}
                  </div>
                )}
                {d.coaching && (
                  <div className="coaching">
                    💡 {d.coaching}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Spaced retest */}
      {session.weakest_behavior && retestDate && (
        <div className="card mb-3" style={{ background: 'var(--blue-bg)', borderColor: '#c8d8e8' }}>
          <div className="eyebrow" style={{ color: 'var(--blue)' }}>Spaced re-test scheduled</div>
          <h3 className="heading-md mt-1">
            We'll bring back <em style={{ color: 'var(--blue)', fontStyle: 'italic' }}>"{session.weakest_behavior}"</em> in {session.spaced_retest_interval} days
          </h3>
          <p className="text-small" style={{ color: 'var(--ink2)', marginTop: '0.4rem' }}>
            Behavior change requires retrieval, not just repetition. We'll test this exact skill again on{' '}
            <strong>{retestDate.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}</strong>,
            but in a <strong>completely different scenario</strong>. If you nail it, the interval expands.
            If you don't, we'll shorten it.
          </p>
        </div>
      )}

      {/* Action buttons */}
      <div className="flex gap-2 mb-3" style={{ flexWrap: 'wrap' }}>
        <Link href={`/module/${module?.id}`} className="btn btn-primary">
          Practice again →
        </Link>
        <Link href="/dashboard" className="btn btn-secondary">
          Back to dashboard
        </Link>
        <button 
          onClick={() => setShowTranscript(!showTranscript)} 
          className="btn btn-ghost"
        >
          {showTranscript ? 'Hide' : 'Show'} transcript
        </button>
      </div>

      {/* Transcript */}
      {showTranscript && session.transcript && (
        <div className="card mb-3">
          <div className="eyebrow">Full transcript</div>
          <div className="mt-2 flex flex-col gap-1">
            {session.transcript.map((msg, idx) => {
              if (msg.role === 'scene') {
                return (
                  <div key={idx} style={{ 
                    padding: '0.8rem 1rem',
                    background: 'var(--surface2)',
                    borderRadius: 8,
                    fontSize: '0.8rem',
                    color: 'var(--ink3)',
                    fontStyle: 'italic',
                  }}>
                    <strong style={{ fontStyle: 'normal' }}>Scene ({msg.character_name}, {msg.character_role}):</strong> {msg.content}
                  </div>
                );
              }
              return (
                <div key={idx} style={{
                  padding: '0.7rem 1rem',
                  background: msg.role === 'user' ? 'var(--surface2)' : 'var(--bg)',
                  border: msg.role === 'user' ? 'none' : '1px solid var(--border)',
                  borderRadius: 8,
                  fontSize: '0.85rem',
                }}>
                  <div className="text-mono" style={{ 
                    fontSize: '0.65rem',
                    color: 'var(--ink3)',
                    marginBottom: '0.3rem',
                    letterSpacing: '0.08em',
                    fontWeight: 600,
                  }}>
                    {msg.role === 'user' ? 'YOU' : 'CHARACTER'}
                  </div>
                  {msg.content}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </AppShell>
  );
}
