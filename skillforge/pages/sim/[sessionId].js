import { useEffect, useState, useRef } from 'react';
import { useRouter } from 'next/router';
import AppShell from '../../components/AppShell';
import { supabase } from '../../lib/supabaseClient';

export default function SimRun() {
  const router = useRouter();
  const { sessionId } = router.query;

  const [user, setUser] = useState(null);
  const [session, setSession] = useState(null);
  const [transcript, setTranscript] = useState([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [loading, setLoading] = useState(true);
  const [aiTyping, setAiTyping] = useState(false);
  const [shouldEnd, setShouldEnd] = useState(false);
  const [evaluating, setEvaluating] = useState(false);
  const [error, setError] = useState('');
  
  const [turnCount, setTurnCount] = useState(0);
  const maxTurns = 5;

  const bottomRef = useRef(null);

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
      // Fetch session with skill and module details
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

      // If session is already completed, go to evaluation
      if (data.completed_at) {
        router.push(`/sim/${sessionId}/evaluation`);
        return;
      }

      setSession(data);
      setTranscript(data.transcript || []);
      
      // Count AI turns (excluding scene)
      const aiTurns = (data.transcript || []).filter(t => t.role === 'ai').length;
      setTurnCount(aiTurns);
      
      setLoading(false);
    })();
  }, [sessionId, user, router]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [transcript, aiTyping]);

  const handleSend = async () => {
    if (!input.trim() || sending) return;

    const userMsg = input.trim();
    setInput('');
    setSending(true);
    setError('');

    // Optimistic update
    const updatedTranscript = [...transcript, { role: 'user', content: userMsg }];
    setTranscript(updatedTranscript);
    setAiTyping(true);

    try {
      const response = await fetch('/api/sim/turn', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionId,
          learnerMessage: userMsg,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Failed to continue simulation');
      }

      setAiTyping(false);
      setTranscript([
        ...updatedTranscript,
        { role: 'ai', content: data.aiResponse }
      ]);
      setTurnCount(data.turnNumber);

      if (data.shouldEnd) {
        setShouldEnd(true);
      }
    } catch (err) {
      setError(err.message);
      setAiTyping(false);
    } finally {
      setSending(false);
    }
  };

  const handleEndAndEvaluate = async () => {
    setEvaluating(true);
    setError('');

    try {
      const response = await fetch('/api/sim/evaluate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Failed to evaluate simulation');
      }

      router.push(`/sim/${sessionId}/evaluation`);
    } catch (err) {
      setError(err.message);
      setEvaluating(false);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  if (loading) {
    return (
      <AppShell user={user}>
        <div className="text-center mt-4">Loading simulation…</div>
      </AppShell>
    );
  }

  if (error && !session) {
    return (
      <AppShell user={user}>
        <div className="alert alert-error">{error}</div>
      </AppShell>
    );
  }

  const module = session?.skills?.modules;
  const skill = session?.skills;

  return (
    <AppShell user={user}>
      <div className="sim-container">
        <div className="sim-header">
          <div className="sim-header-label">
            Simulation · {skill?.name}
          </div>
          <h2>{module?.title}</h2>
          <div className="sim-header-meta">
            Turn {turnCount} of {maxTurns} · Your intention: "{session?.intention_lock}"
          </div>
        </div>

        <div className="sim-body">
          {transcript.map((msg, idx) => {
            if (msg.role === 'scene') {
              return (
                <div key={idx} className="msg msg-scene">
                  <div className="msg-scene-meta">
                    SCENE · {msg.character_name}, {msg.character_role}
                  </div>
                  {msg.content}
                </div>
              );
            }
            if (msg.role === 'ai') {
              return (
                <div key={idx} className="msg msg-ai">
                  <div className="msg-role">Character</div>
                  {msg.content}
                </div>
              );
            }
            return (
              <div key={idx} className="msg msg-user">
                <div className="msg-role">You</div>
                {msg.content}
              </div>
            );
          })}

          {aiTyping && (
            <div className="typing">
              <span></span>
              <span></span>
              <span></span>
            </div>
          )}

          <div ref={bottomRef} />
        </div>

        {error && <div className="alert alert-error">{error}</div>}

        {shouldEnd ? (
          <div className="sim-input" style={{ flexDirection: 'column', alignItems: 'stretch' }}>
            <div className="alert alert-info" style={{ margin: 0, marginBottom: '0.8rem' }}>
              <strong>Simulation complete.</strong> Ready to see how you did?
            </div>
            <button
              onClick={handleEndAndEvaluate}
              disabled={evaluating}
              className="btn btn-primary"
              style={{ width: '100%', justifyContent: 'center' }}
            >
              {evaluating ? 'Evaluating your performance…' : 'Get my coaching feedback →'}
            </button>
          </div>
        ) : (
          <div className="sim-input">
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Your response... (Enter to send, Shift+Enter for new line)"
              disabled={sending}
            />
            <button
              onClick={handleSend}
              disabled={sending || !input.trim()}
              className="btn btn-primary"
            >
              {sending ? '…' : 'Send'}
            </button>
          </div>
        )}

        {!shouldEnd && (
          <div className="text-center mt-2">
            <button
              onClick={handleEndAndEvaluate}
              disabled={evaluating || transcript.filter(t => t.role === 'user').length === 0}
              className="btn btn-ghost"
            >
              End early and evaluate →
            </button>
          </div>
        )}
      </div>
    </AppShell>
  );
}
