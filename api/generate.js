// ============================================
// Vercel Serverless Function — Gemini Proxy
// Keeps the API key hidden on the server side
// ============================================

const GEMINI_MODEL = 'gemini-2.5-flash';

export default async function handler(req, res) {
  // Only allow POST
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  // Get API key from Vercel environment variable
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: 'Server API key not configured' });
  }

  try {
    const { prompt } = req.body;

    if (!prompt || typeof prompt !== 'string') {
      return res.status(400).json({ error: 'Missing or invalid prompt' });
    }

    // Call Gemini API
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${apiKey}`;

    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [
          {
            role: 'user',
            parts: [{ text: prompt }]
          }
        ],
        generationConfig: {
          temperature: 0.7,
          topP: 0.95,
          topK: 40,
          maxOutputTokens: 8192,
        },
        safetySettings: [
          { category: 'HARM_CATEGORY_HARASSMENT', threshold: 'BLOCK_NONE' },
          { category: 'HARM_CATEGORY_HATE_SPEECH', threshold: 'BLOCK_NONE' },
          { category: 'HARM_CATEGORY_SEXUALLY_EXPLICIT', threshold: 'BLOCK_NONE' },
          { category: 'HARM_CATEGORY_DANGEROUS_CONTENT', threshold: 'BLOCK_NONE' },
        ]
      }),
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));

      if (response.status === 429) {
        return res.status(429).json({ error: 'DEFAULT_KEY_RATE_LIMITED' });
      }

      return res.status(response.status).json({
        error: 'DEFAULT_KEY_FAILED',
        detail: errorData?.error?.message || 'Gemini API error'
      });
    }

    const data = await response.json();
    const candidate = data?.candidates?.[0];

    if (!candidate) {
      return res.status(502).json({ error: 'NO_RESPONSE' });
    }

    if (candidate.finishReason === 'SAFETY') {
      return res.status(400).json({ error: 'BLOCKED' });
    }

    const text = candidate.content?.parts?.map(p => p.text).join('') || '';

    return res.status(200).json({ text });

  } catch (err) {
    console.error('Gemini proxy error:', err);
    return res.status(500).json({ error: 'DEFAULT_KEY_FAILED', detail: err.message });
  }
}
