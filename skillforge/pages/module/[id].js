import { useEffect, useState } from 'react';
import { useRouter } from 'next/router';
import Link from 'next/link';
import AppShell from '../../components/AppShell';
import { supabase } from '../../lib/supabaseClient';

export default function ModuleDetail() {
  const router = useRouter();
  const { id } = router.query;
  
  const [user, setUser] = useState(null);
  const [module, setModule] = useState(null);
  const [skills, setSkills] = useState([]);
  const [selectedSkill, setSelectedSkill] = useState(null);
  const [intentionTrigger, setIntentionTrigger] = useState('');
  const [intentionAction, setIntentionAction] = useState('');
  const [loading, setLoading] = useState(true);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState('');
  const [pastSessions, setPastSessions] = useState([]);

  useEffect(() => {
    (async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        router.push('/login');
        return;
      }
      setUser(session.user);
    })();
  }, [router]);

  useEffect(() => {
    if (!id || !user) return;

    (async () => {
      // Fetch module
      const { data: moduleData, error: modError } = await supabase
        .from('modules')
        .select('*')
        .eq('id', id)
        .single();
      
      if (modError) {
        setError('Module not found');
        setLoading(false);
        return;
      }
      setModule(moduleData);

      // Fetch skills for this module
      const { data: skillsData } = await supabase
        .from('skills')
        .select('*')
        .eq('module_id', id)
        .order('order_index');
      
      setSkills(skillsData || []);
      if (skillsData && skillsData.length > 0) {
        setSelectedSkill(skillsData[0]);
      }

      // Fetch past sessions for this module's skills
      if (skillsData && skillsData.length > 0) {
        const skillIds = skillsData.map(s => s.id);
        const { data: sessionsData } = await supabase
          .from('practice_sessions')
          .select('*')
          .eq('user_id', user.id)
          .in('skill_id', skillIds)
          .not('completed_at', 'is', null)
          .order('completed_at', { ascending: false })
          .limit(5);
        setPastSessions(sessionsData || []);
      }

      setLoading(false);
    })();
  }, [id, user]);

  const getBehavioralAnchor = (skill, level) => {
    if (!skill) return '';
    return level === 1 
      ? skill.beginner_anchor 
      : level === 2 
      ? skill.intermediate_anchor 
      : skill.advanced_anchor;
  };

  const handleStartSim = async () => {
    if (!selectedSkill || !intentionTrigger.trim() || !intentionAction.trim()) {
      setError('Please select a skill and complete your intention.');
      return;
    }

    setStarting(true);
    setError('');

    const intentionLock = `When ${intentionTrigger.trim()}, I will ${intentionAction.trim()}`;

    try {
      const response = await fetch('/api/sim/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          moduleId: module.id,
          skillId: selectedSkill.id,
          intentionLock,
          userId: user.id,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Failed to start simulation');
      }

      // Navigate to sim page with the session ID
      router.push(`/sim/${data.sessionId}`);
    } catch (err) {
      setError(err.message);
      setStarting(false);
    }
  };

  if (loading) {
    return (
      <AppShell user={user}>
        <div className="text-center mt-4">Loading…</div>
      </AppShell>
    );
  }

  if (!module) {
    return (
      <AppShell user={user}>
        <div className="alert alert-error">Module not found.</div>
        <Link href="/dashboard" className="btn btn-secondary">← Back to dashboard</Link>
      </AppShell>
    );
  }

  const levelLabel = { 1: 'Beginner', 2: 'Intermediate', 3: 'Advanced' }[module.level];
  const currentAnchor = getBehavioralAnchor(selectedSkill, module.level);

  return (
    <AppShell user={user}>
      <Link href="/dashboard" className="btn btn-ghost mb-2">← Dashboard</Link>
      
      {/* Module header */}
      <div className="mb-4">
        <div className="flex gap-1 mb-1" style={{ alignItems: 'center' }}>
          <span className="badge badge-ink">{module.module_code}</span>
          <span className="badge badge-amber">{levelLabel}</span>
          <span className="text-small" style={{ color: 'var(--ink3)' }}>
            ⏱ {module.suggested_hours} hours
          </span>
        </div>
        <h1 className="heading-xl">{module.title}</h1>
        <p className="text-muted">{module.description}</p>
      </div>

      {/* Core outcomes */}
      {module.core_outcomes && (
        <div className="card mb-3">
          <div className="eyebrow" style={{ color: 'var(--ink3)' }}>What you'll practice</div>
          <p className="text-small" style={{ color: 'var(--ink2)', marginTop: '0.3rem' }}>
            {module.core_outcomes}
          </p>
        </div>
      )}

      {/* Skills selector */}
      {skills.length > 0 ? (
        <>
          <div className="mb-3">
            <div className="eyebrow" style={{ color: 'var(--ink2)' }}>Pick a skill to practice</div>
            <div className="flex gap-1 mt-1" style={{ flexWrap: 'wrap' }}>
              {skills.map(skill => (
                <button
                  key={skill.id}
                  onClick={() => setSelectedSkill(skill)}
                  className="btn"
                  style={{
                    background: selectedSkill?.id === skill.id ? 'var(--ink)' : 'transparent',
                    color: selectedSkill?.id === skill.id ? 'var(--bg)' : 'var(--ink2)',
                    border: `1.5px solid ${selectedSkill?.id === skill.id ? 'var(--ink)' : 'var(--border)'}`,
                    fontSize: '0.8rem',
                  }}
                >
                  {skill.name}
                </button>
              ))}
            </div>
          </div>

          {selectedSkill && (
            <div className="card-elevated mb-3">
              <div className="eyebrow">Target behavior at {levelLabel.toLowerCase()} level</div>
              <p style={{ fontSize: '0.95rem', color: 'var(--ink)', marginTop: '0.3rem', lineHeight: 1.6 }}>
                {currentAnchor}
              </p>
              {selectedSkill.mena_context && (
                <div className="mt-2" style={{ 
                  padding: '0.7rem 1rem', 
                  background: 'var(--amber-bg)', 
                  borderRadius: 8, 
                  fontSize: '0.8rem', 
                  color: 'var(--ink2)',
                }}>
                  <strong style={{ fontFamily: 'var(--mono)', fontSize: '0.65rem', color: 'var(--amber)', letterSpacing: '0.08em' }}>
                    MENA CONTEXT
                  </strong>
                  <div style={{ marginTop: '0.3rem' }}>{selectedSkill.mena_context}</div>
                </div>
              )}
            </div>
          )}

          {/* Intention lock */}
          <div className="card-elevated mb-3">
            <div className="eyebrow">Step 1 — Lock your intention</div>
            <h2 className="heading-lg">When <em>something</em> happens, I will <em>do this</em>.</h2>
            <p className="text-small mb-2" style={{ color: 'var(--ink3)' }}>
              Research shows committing to an if-then behavior triples your chance of doing it in real situations.
              Make it specific and concrete.
            </p>

            <div className="field">
              <label>When...</label>
              <input
                type="text"
                value={intentionTrigger}
                onChange={(e) => setIntentionTrigger(e.target.value)}
                placeholder="e.g., a prospect objects about budget"
              />
              <span className="field-hint">The trigger situation</span>
            </div>

            <div className="field">
              <label>I will...</label>
              <input
                type="text"
                value={intentionAction}
                onChange={(e) => setIntentionAction(e.target.value)}
                placeholder="e.g., ask whether it's a timing issue or a priority issue"
              />
              <span className="field-hint">The specific behavior you'll perform</span>
            </div>

            {intentionTrigger && intentionAction && (
              <div className="alert alert-info">
                <strong>Your commitment:</strong> When {intentionTrigger}, I will {intentionAction}.
              </div>
            )}

            {error && <div className="alert alert-error">{error}</div>}

            <button
              onClick={handleStartSim}
              disabled={starting || !intentionTrigger.trim() || !intentionAction.trim()}
              className="btn btn-primary mt-2"
              style={{ width: '100%', justifyContent: 'center' }}
            >
              {starting ? 'Starting simulation…' : 'Start simulation →'}
            </button>
          </div>

          {/* Past sessions */}
          {pastSessions.length > 0 && (
            <div className="mb-3">
              <div className="eyebrow">Recent attempts on this module</div>
              <div className="mt-1 flex flex-col gap-1">
                {pastSessions.map(s => (
                  <Link key={s.id} href={`/sim/${s.id}/evaluation`} className="card" style={{ padding: '0.8rem 1rem' }}>
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="text-mono text-small" style={{ color: 'var(--ink3)' }}>
                          {new Date(s.completed_at).toLocaleDateString()}
                        </div>
                        <div className="text-small" style={{ color: 'var(--ink2)' }}>
                          {s.coaching_summary?.slice(0, 100)}{s.coaching_summary?.length > 100 ? '…' : ''}
                        </div>
                      </div>
                      <div className="text-mono" style={{ 
                        fontSize: '1.1rem', 
                        fontWeight: 600,
                        color: s.overall_score >= 0.7 ? 'var(--green)' : s.overall_score >= 0.5 ? 'var(--amber)' : 'var(--red)'
                      }}>
                        {Math.round((s.overall_score || 0) * 100)}%
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </>
      ) : (
        <div className="alert alert-info">
          No skills have been added to this module yet. We seeded skills for the first 3 Sales modules (B1, B2, B3). 
          Try one of those to see the full flow.
        </div>
      )}
    </AppShell>
  );
}
