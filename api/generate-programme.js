const SUPABASE_URL = 'https://cpikfbsyigrsibjtzgsj.supabase.co';
const SUPABASE_KEY = 'sb_publishable_FluCDaRfWlQxO5gd2GtknA_RKOtqpxf';

async function consumeAiUse(req, kind) {
  const token = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  if (!token) return { allowed: false, reason: 'login_required' };
  try {
    const r = await fetch(`${SUPABASE_URL}/rest/v1/rpc/consume_ai_use`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: SUPABASE_KEY, Authorization: `Bearer ${token}` },
      body: JSON.stringify({ p_kind: kind })
    });
    if (!r.ok) return { allowed: false, reason: 'auth_failed' };
    return await r.json();
  } catch (e) {
    return { allowed: false, reason: 'auth_failed' };
  }
}
async function refundAiUse(req, kind) {
  try {
    const u = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
      headers: { apikey: SUPABASE_KEY, Authorization: req.headers.authorization }
    });
    const { id } = await u.json();
    const r = await fetch(`${SUPABASE_URL}/rest/v1/rpc/refund_ai_use`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: process.env.SUPABASE_SECRET_KEY },
      body: JSON.stringify({ p_user: id, p_kind: kind })
    });
    if (!r.ok) console.error('Refund failed:', await r.text());
  } catch (e) {
    console.error('Refund failed:', e);
  }
}
export default async function handler(req, res) {
  // CORS headers on every response
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  // Handle preflight
  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  let used = null;
  try {
    const body = req.body;
    const type = body.type || 'generate';

    // ── CHAT MODE ──────────────────────────────────────────────────────────────
    if (type === 'chat') {
      const { systemPrompt, messages } = body;

const use = await consumeAiUse(req, 'chat');
if (!use.allowed) f{
  const status = (use.reason === 'login_required' || use.reason === 'auth_failed') ? 401 : 403;
  return res.status(status).json({ error: use.reason });
}
used = 'chat'; 

      const response = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': process.env.ANTHROPIC_API_KEY,
          'anthropic-version': '2023-06-01'
        },
        body: JSON.stringify({
        model: 'claude-sonnet-5-6',
output_config: { effort: 'low' },
          max_tokens: 16000,
          system: systemPrompt,
          messages: messages
        })
      });

      const data = await response.json();
       if (!data.content) throw new Error('Anthropic error: ' + JSON.stringify(data));
      const replyText = data.content
        .filter(block => block.type === 'text')
        .map(block => block.text)
        .join('');

      return res.status(200).json({ coachReply: replyText });
    }

    // ── GENERATE MODE (original) ───────────────────────────────────────────────
    const { quizAnswers } = body;

const use = await consumeAiUse(req, 'generate');
if (!use.allowed) {
  const status = (use.reason === 'login_required' || use.reason === 'auth_failed') ? 401 : 403;
  return res.status(status).json({ error: use.reason });
}
used = 'generate';
    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': process.env.ANTHROPIC_API_KEY,
        'anthropic-version': '2023-06-01'
      },
      body: JSON.stringify({
              model: 'claude-sonnet-5-6',
output_config: { effort: 'low' },
        max_tokens: 16000,
        messages: [
          {
            role: 'user',
            content: `You are a professional fitness coach. Based on the following quiz answers, generate a personalised workout programme. Return ONLY a JSON object with no markdown or extra text.
Quiz answers:
- Primary goal: ${quizAnswers['primary-goal'] || 'not specified'}
- Experience level: ${quizAnswers['experience-level'] || 'not specified'}
- Days per week available to train: ${quizAnswers['days-per-week'] || 'not specified'}
- Session duration: ${quizAnswers['session-duration'] || 'not specified'}
- Equipment available: ${quizAnswers['equipment'] || 'not specified'}${quizAnswers['equipment-other'] ? ` (specifically: ${quizAnswers['equipment-other']} — ONLY use exercises that can be done with this equipment, nothing else)` : ''}
- Does outside activity outside gym: ${quizAnswers['outside-activity'] || 'No'}
- Hours of outside activity per week: ${quizAnswers['activity-hours'] || 'none'}
- Sports played (these affect fatigue and volume, do NOT treat as injuries): ${Object.keys(quizAnswers.checkboxes || {}).filter(k => k.startsWith('sport')).join(', ') || 'none'}${quizAnswers['sport-other-text'] ? ` (specifically: ${quizAnswers['sport-other-text']})` : ''}
- Current fatigue level: ${quizAnswers['fatigue-level'] || 'not specified'}
- Academic busyness: ${quizAnswers['academic-busy'] || 'not specified'}
- Has injuries: ${quizAnswers['injured'] || 'No'}
- INJURIES (avoid exercises that stress these areas): ${Object.keys(quizAnswers.checkboxes || {}).filter(k => k.startsWith('injury')).join(', ') || 'none'}
- Additional injury details (strictly avoid any exercises mentioned here): ${quizAnswers['injury-other-text'] || 'none'}
- MUSCLE GROUPS TO PRIORITISE (do slightly MORE volume for these muscles and train them earlier in the session, not avoid them): ${Object.keys(quizAnswers.checkboxes || {}).filter(k => k.startsWith('muscle')).join(', ') || 'none'}
- Exercises to avoid: ${quizAnswers['avoid-exercises'] || 'none'}
Important rules:
- INJURIES mean avoid or modify exercises for that body part
- MUSCLE GROUPS TO PRIORITISE mean do slightly MORE volume for those muscles (and train them earlier in the session), not avoid them
- If a specific exercise is listed in avoid-exercises, never include it
Return this exact JSON structure:
{
  "planTitle": "Programme name",
  "planSubtitle": "Short description",
  "weeks": 8,
  "sessionsPerWeek": 3,
  "sessionDuration": 45,
  "coachNote": "Personalised note to the user",
  "workouts": [
    {
      "week": 1,
      "day": "Monday",
      "sessionTitle": "Session name",
      "blocks": [
        {
          "type": "warmup",
          "label": "Warm-up",
          "collapsible": true,
          "exercises": [
            { "name": "Exercise name", "detail": "2 min" }
          ]
        },
        {
          "type": "main",
          "label": "Main",
          "collapsible": false,
          "exercises": [
            { "name": "Exercise name", "sets": 3, "reps": "8-10", "rest": "60s", "notes": "Form tip", "equipmentNote": "Lifting straps recommended" }
          ]
        },
        {
          "type": "cooldown",
          "label": "Cooldown",
          "collapsible": true,
          "exercises": [
            { "name": "Stretch name", "detail": "1 min" }
          ]
        }
      ]
    }
  ]
}
Structure rules:
- Generate Week 1 ONLY (every workout has "week": 1). The app repeats Week 1 for all weeks, so "weeks" is just the total programme length.
- Include ONLY training days, exactly as many as sessionsPerWeek. Do NOT include rest days.
- Every training day has a warmup block first and a cooldown block last, both with "collapsible": true.
- Warm-up and cooldown exercises use "detail" in whole minutes (e.g. "2 min", "1 min") and no sets/reps. Keep their total realistic for the session length.
- Valid block types: warmup, main, plyometric, resistance, cooldown.
- For general strength, muscle or fitness sessions use one "main" block (collapsible false). For athletic performance sessions use a "plyometric" block then a "resistance" block instead of "main" (both collapsible false).
- Optional per-exercise fields: "tag" (e.g. "Tier 2" on plyometric exercises, "RPE 7" on resistance exercises) and "equipmentNote" (only when relevant, e.g. "Lifting straps recommended").
- Exercises in main, plyometric and resistance blocks always have name, sets, reps, rest and notes.`
          }
        ]
      })
    });

    const data = await response.json();
       if (!data.content) throw new Error('Anthropic error: ' + JSON.stringify(data));
    
   const text = data.content.find(b => b.type === 'text').text;
    const clean = text.replace(/```json|```/g, '').trim();
    const programme = JSON.parse(clean);
    return res.status(200).json(programme);

  } catch (error) {
    console.error('Error:', error);
            if (used) await refundAiUse(req, used);
    return res.status(500).json({ error: 'Failed to generate programme' });
  }
}
