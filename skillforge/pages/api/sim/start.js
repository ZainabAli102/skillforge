import { getServerSupabase } from '../../lib/supabaseServer';
import { callClaude } from '../../lib/anthropic';
import { buildSimulationOpenerPrompt } from '../../lib/prompts';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const { moduleId, skillId, intentionLock, userId } = req.body;

    if (!moduleId || !skillId || !intentionLock || !userId) {
      return res.status(400).json({ 
        error: 'Missing required fields: moduleId, skillId, intentionLock, userId' 
      });
    }

    const supabase = getServerSupabase();

    // Fetch module and skill details
    const { data: module, error: modError } = await supabase
      .from('modules')
      .select('*')
      .eq('id', moduleId)
      .single();

    if (modError || !module) {
      return res.status(404).json({ error: 'Module not found', detail: modError?.message });
    }

    const { data: skill, error: skillError } = await supabase
      .from('skills')
      .select('*')
      .eq('id', skillId)
      .single();

    if (skillError || !skill) {
      return res.status(404).json({ error: 'Skill not found', detail: skillError?.message });
    }

    // Fetch user's weak behaviors
    const { data: profile } = await supabase
      .from('profiles')
      .select('weak_behaviors, current_level')
      .eq('id', userId)
      .single();

    const level = module.level;
    const behavioralAnchor = level === 1 
      ? skill.beginner_anchor 
      : level === 2 
      ? skill.intermediate_anchor 
      : skill.advanced_anchor;

    // Build the opener prompt
    const { systemPrompt, userMessage } = buildSimulationOpenerPrompt({
      track: module.track,
      level: module.level,
      moduleTitle: module.title,
      skillName: skill.name,
      behavioralAnchor,
      intentionLock,
      mena_context: skill.mena_context || module.localization_notes,
      weakBehaviors: profile?.weak_behaviors || [],
      targetDifficulty: Math.min(level + 1, 5),
    });

    // Call Claude
    const response = await callClaude({
      systemPrompt,
      messages: [{ role: 'user', content: userMessage }],
      maxTokens: 600,
    });

    // Parse JSON response
    let opener;
    try {
      // Strip any markdown fencing if present
      const cleaned = response.replace(/```json\s*|\s*```/g, '').trim();
      opener = JSON.parse(cleaned);
    } catch (e) {
      console.error('Failed to parse opener JSON:', response);
      return res.status(500).json({ 
        error: 'Failed to parse AI response', 
        raw: response 
      });
    }

    // Create practice session in DB
    const { data: session, error: sessionError } = await supabase
      .from('practice_sessions')
      .insert({
        user_id: userId,
        lesson_id: null, // We'll link to lesson later when we add lessons
        skill_id: skillId,
        session_type: 'practice',
        intention_lock: intentionLock,
        transcript: [
          {
            role: 'scene',
            content: opener.scene,
            character_name: opener.character_name,
            character_role: opener.character_role,
          },
          {
            role: 'ai',
            content: opener.opening_line,
          }
        ],
      })
      .select()
      .single();

    if (sessionError) {
      console.error('Session creation error:', sessionError);
      return res.status(500).json({ 
        error: 'Failed to create session', 
        detail: sessionError.message 
      });
    }

    return res.status(200).json({
      sessionId: session.id,
      scene: opener.scene,
      characterName: opener.character_name,
      characterRole: opener.character_role,
      characterContext: opener.character_context,
      openingLine: opener.opening_line,
      module: {
        title: module.title,
        track: module.track,
        level: module.level,
      },
      skill: {
        name: skill.name,
        behavioralAnchor,
      },
    });

  } catch (error) {
    console.error('Sim start error:', error);
    return res.status(500).json({ 
      error: 'Internal server error', 
      detail: error.message 
    });
  }
}
