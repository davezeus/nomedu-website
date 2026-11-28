// POST { topic } -> { text } (markdown). Reads the key from ANTHROPIC_KEY (or ANTHROPIC_API_KEY) in Netlify environment variables.
const API_KEY = () => process.env.ANTHROPIC_KEY || process.env.ANTHROPIC_API_KEY;
const json = (status, body) => ({
  statusCode: status,
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
});

exports.handler = async (event) => {
  if (event.httpMethod !== 'POST') return json(405, { error: 'Method not allowed' });
  if (!API_KEY()) return json(500, { error: 'Server is not configured' });

  let topic = '';
  try { topic = String(JSON.parse(event.body || '{}').topic || '').trim(); } catch (e) {}
  if (!topic) return json(400, { error: 'Please enter a topic' });
  topic = topic.slice(0, 200);

  const system = `You are NOMEDU, a friendly AI tutor for complete beginners. Write ONE short lesson (about 250 words) in simple markdown on the learner's topic. Use exactly these sections:
## The big idea
1-2 plain sentences.
## See it
A simple visual using emoji and short labels or arrows (no images, no code blocks).
## Picture the situation
A short, relatable real-life scenario that uses the idea.
## Quick check
3 multiple-choice questions (A, B, C). Put the answers at the end as "Answers: 1-B, 2-A, 3-C".
Use short sentences, no jargon, and an encouraging tone. Do not claim certainty on health, legal or financial topics; suggest a qualified professional.`;

  try {
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-api-key': API_KEY(),
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: 'claude-haiku-5-5',
        max_tokens: 900,
        system,
        messages: [{ role: 'user', content: `Teach me: ${topic}` }],
      }),
    });
    if (!res.ok) return json(502, { error: `AI service error (${res.status})` });
    const data = await res.json();
    const text = (data.content || []).filter(b => b.type === 'text').map(b => b.text).join('\n');
    if (!text) return json(502, { error: 'Empty response' });
    return json(200, { text });
  } catch (e) {
    return json(502, { error: 'Could not reach the AI service' });
  }
};
