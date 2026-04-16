import { getServerSupabase } from '../../lib/supabaseServer';
import { callClaude } from '../../lib/anthropic';
import { buildEvaluationPrompt } from '../../lib/prompts';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const { sessionId } = req.body;

    if (!sessionId) {
      return res.status(400).json({ error: 'Missing sessionId' });
    }

    const supabase = getServerSupabase();

    // Fetch session with related skill and module
    const { data: session, error: sessionError } = await supabase
      .from('practice_sessions')
      .select(`
        *,
        skills (
          *,
          modules (*)
        )
      `)
      .eq('id', sessionId)
      .single();

    if (sessionError || !session) {
      return res.status(404).json({ 
        error: 'Session not found', 
        detail: sessionError?.message 
      });
    }

    const skill = session.skills;
    const module = skill.modules;
    const level = module.level;
    const behavioralAnchor = level === 1 
      ? skill.beginner_anchor 
      : level === 2 
      ? skill.intermediate_anchor 
      : skill.advanced_anchor;

    // Filter out scene-setter for evaluation
    const evaluationTranscript = (session.transcript || []).filter(t => t.role !== 'scene');

    // Build evaluation prompt
    const { systemPrompt, userMessage } = buildEvaluationPrompt({
      track: module.track,
      level: module.level,
      moduleTitle: module.title,
      skillName: skill.name,
      behavioralAnchor,
      intentionLock: session.intention_lock,
      transcript: evaluationTranscript,
    });

    // Call Claude for evaluation
    const response = await callClaude({
      systemPrompt,
      messages: [{ role: 'user', content: userMessage }],
      maxTokens: 1500,
    });

    // Parse JSON response
    let evaluation;
    try {
      const cleaned = response.replace(/```json\s*|\s*```/g, '').trim();
      evaluation = JSON.parse(cleaned);
    } catch (e) {
      console.error('Failed to parse evaluation JSON:', response);
      return res.status(500).json({ 
        error: 'Failed to parse AI evaluation', 
        raw: response 
      });
    }

    // Calculate retest due date
    const retestDays = evaluation.spaced_retest_in_days || 3;
    const nextDueAt = new Date();
    nextDueAt.setDate(nextDueAt.getDate() + retestDays);

    // Update the session with scores
    const { error: updateError } = await supabase
      .from('practice_sessions')
      .update({
        behavioral_scores: { dimensions: evaluation.dimensions },
        overall_score: evaluation.overall_score,
        weakest_behavior: evaluation.weakest_behavior,
        coaching_summary: evaluation.coaching_summary,
        ready_for_next: evaluation.ready_for_next,
        spaced_retest_scheduled_at: nextDueAt.toISOString(),
        spaced_retest_interval: retestDays,
        completed_at: new Date().toISOString(),
      })
      .eq('id', sessionId);

    if (updateError) {
      console.error('Session score update error:', updateError);
    }

    // Add to retest queue
    const { error: retestError } = await supabase
      .from('retest_queue')
      .insert({
        user_id: session.user_id,
        skill_id: session.skill_id,
        behavior_target: evaluation.weakest_behavior,
        last_score: evaluation.overall_score,
        interval_days: retestDays,
        next_due_at: nextDueAt.toISOString(),
        status: 'pending',
      });

    if (retestError) {
      console.error('Retest queue error:', retestError);
    }

    // Update user's weak_behaviors array on profile
    if (evaluation.overall_score < 0.7 && evaluation.weakest_behavior) {
      const { data: profile } = await supabase
        .from('profiles')
        .select('weak_behaviors')
        .eq('id', session.user_id)
        .single();
      
      const existing = profile?.weak_behaviors || [];
      const updated = [...new Set([...existing, evaluation.weakest_behavior])].slice(-10); // Keep last 10
      
      await supabase
        .from('profiles')
        .update({ weak_behaviors: updated })
        .eq('id', session.user_id);
    }

    // Update or create user_progress record
    const { data: existingProgress } = await supabase
      .from('user_progress')
      .select('*')
      .eq('user_id', session.user_id)
      .eq('module_id', module.id)
      .maybeSingle();

    if (existingProgress) {
      await supabase
        .from('user_progress')
        .update({
          best_score: Math.max(existingProgress.best_score || 0, evaluation.overall_score),
          attempts: (existingProgress.attempts || 0) + 1,
          status: evaluation.ready_for_next ? 'completed' : 'active',
          completed_at: evaluation.ready_for_next ? new Date().toISOString() : existingProgress.completed_at,
        })
        .eq('id', existingProgress.id);
    } else {
      await supabase
        .from('user_progress')
        .insert({
          user_id: session.user_id,
          module_id: module.id,
          status: evaluation.ready_for_next ? 'completed' : 'active',
          best_score: evaluation.overall_score,
          attempts: 1,
          unlocked_at: new Date().toISOString(),
          completed_at: evaluation.ready_for_next ? new Date().toISOString() : null,
        });
    }

    return res.status(200).json({
      evaluation,
      retestScheduledFor: nextDueAt.toISOString(),
    });

  } catch (error) {
    console.error('Sim evaluate error:', error);
    return res.status(500).json({ 
      error: 'Internal server error', 
      detail: error.message 
    });
  }
}
