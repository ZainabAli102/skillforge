import { getServerSupabase } from '../../lib/supabaseServer';
import { callClaude } from '../../lib/anthropic';
import { buildSimulationTurnPrompt } from '../../lib/prompts';

const MAX_TURNS = 5;

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const { sessionId, learnerMessage } = req.body;

    if (!sessionId || !learnerMessage) {
      return res.status(400).json({ 
        error: 'Missing required fields: sessionId, learnerMessage' 
      });
    }

    const supabase = getServerSupabase();

    // Fetch session with skill and module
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

    // Current transcript
    const transcript = session.transcript || [];
    
    // Count AI turns so far (excluding scene setter)
    const aiTurns = transcript.filter(t => t.role === 'ai').length;
    const turnNumber = aiTurns + 1; // This will be the AI's next turn number
    
    // Add learner message to transcript
    const updatedTranscript = [
      ...transcript,
      { role: 'user', content: learnerMessage }
    ];

    // Extract character context from scene turn
    const sceneTurn = transcript.find(t => t.role === 'scene');
    const characterContext = sceneTurn 
      ? `You are ${sceneTurn.character_name}, ${sceneTurn.character_role}. Situation: ${sceneTurn.content}`
      : 'Continue as your established character.';

    // Build turn prompt - filter out scene from the conversation context
    const conversationTurns = updatedTranscript.filter(t => t.role !== 'scene');
    
    const { systemPrompt, messages } = buildSimulationTurnPrompt({
      track: module.track,
      level: module.level,
      moduleTitle: module.title,
      skillName: skill.name,
      behavioralAnchor,
      intentionLock: session.intention_lock,
      characterContext,
      transcript: conversationTurns,
      turnNumber,
      maxTurns: MAX_TURNS,
    });

    // Call Claude
    const aiResponse = await callClaude({
      systemPrompt,
      messages,
      maxTokens: 400,
    });

    // Add AI response to transcript
    const finalTranscript = [
      ...updatedTranscript,
      { role: 'ai', content: aiResponse.trim() }
    ];

    // Determine if simulation should end
    const newAiTurns = aiTurns + 1;
    const shouldEnd = newAiTurns >= MAX_TURNS;

    // Update session
    const { error: updateError } = await supabase
      .from('practice_sessions')
      .update({
        transcript: finalTranscript,
      })
      .eq('id', sessionId);

    if (updateError) {
      console.error('Session update error:', updateError);
    }

    return res.status(200).json({
      aiResponse: aiResponse.trim(),
      turnNumber: newAiTurns,
      maxTurns: MAX_TURNS,
      shouldEnd,
    });

  } catch (error) {
    console.error('Sim turn error:', error);
    return res.status(500).json({ 
      error: 'Internal server error', 
      detail: error.message 
    });
  }
}
