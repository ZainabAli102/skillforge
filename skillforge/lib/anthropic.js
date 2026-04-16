import Anthropic from '@anthropic-ai/sdk';

let client = null;

export function getAnthropicClient() {
  if (!client) {
    const apiKey = process.env.ANTHROPIC_API_KEY;
    if (!apiKey) {
      throw new Error('Missing ANTHROPIC_API_KEY environment variable');
    }
    client = new Anthropic({ apiKey });
  }
  return client;
}

export async function callClaude({ systemPrompt, messages, maxTokens = 2000 }) {
  const anthropic = getAnthropicClient();
  
  const response = await anthropic.messages.create({
    model: 'claude-sonnet-4-6',
    max_tokens: maxTokens,
    system: systemPrompt,
    messages: messages,
  });
  
  return response.content[0].text;
}
