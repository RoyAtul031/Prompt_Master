// ============================================
// GEMINI API CLIENT
// ============================================

import { SYSTEM_PROMPT } from './prompt-engine.js';

const GEMINI_MODEL = 'gemini-2.5-flash';

/**
 * Get the user's custom API key from localStorage
 */
export function getUserApiKey() {
  return localStorage.getItem('pm_gemini_key') || '';
}

/**
 * Set a custom user API key
 */
export function setApiKey(key) {
  localStorage.setItem('pm_gemini_key', key.trim());
}

/**
 * Check if we have any usable key (default or user's own)
 */
export function hasApiKey() {
  return true; // Always true — default key is on the server
}

/**
 * Check if currently using the default (server-side) key
 */
export function isUsingDefaultKey() {
  return !getUserApiKey();
}

/**
 * Clear the user's custom key (revert to default server key)
 */
export function clearUserApiKey() {
  localStorage.removeItem('pm_gemini_key');
}

/**
 * Generate master prompts from raw user input
 *
 * Two paths:
 * 1. Default key → call /api/generate (serverless proxy, key hidden)
 * 2. User's own key → call Gemini API directly from browser
 */
export async function generateMasterPrompt(userInput) {
  const userKey = getUserApiKey();
  const fullPrompt = `${SYSTEM_PROMPT}\n\n---\n\nUSER INPUT:\n${userInput}`;

  if (userKey) {
    // User has their own key — call Gemini directly
    return await callGeminiDirect(fullPrompt, userKey);
  } else {
    // Use server-side proxy (default key hidden in env)
    return await callServerProxy(fullPrompt);
  }
}

/**
 * Call Gemini API directly (user's own key)
 */
async function callGeminiDirect(prompt, apiKey) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${apiKey}`;

  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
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
    const errorMsg = errorData?.error?.message || 'Unknown error';

    if (response.status === 400 && errorMsg.includes('API key')) {
      throw new Error('API_KEY_INVALID');
    }
    if (response.status === 429) {
      throw new Error('RATE_LIMITED');
    }
    throw new Error(`API_ERROR: ${response.status} — ${errorMsg}`);
  }

  const data = await response.json();
  return extractText(data);
}

/**
 * Call the serverless proxy (/api/generate) — default key stays hidden
 */
async function callServerProxy(prompt) {
  const response = await fetch('/api/generate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ prompt }),
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.error || 'DEFAULT_KEY_FAILED');
  }

  if (!data.text || !data.text.trim()) {
    throw new Error('EMPTY_RESPONSE: The AI returned blank content. Try again.');
  }

  return data.text;
}

/**
 * Extract text from Gemini API response
 */
function extractText(data) {
  const candidate = data?.candidates?.[0];
  if (!candidate) {
    throw new Error('NO_RESPONSE: The AI returned an empty response. Try again.');
  }

  if (candidate.finishReason === 'SAFETY') {
    throw new Error('BLOCKED: The response was blocked by safety filters. Try rephrasing your prompt.');
  }

  const text = candidate.content?.parts?.map(p => p.text).join('') || '';
  if (!text.trim()) {
    throw new Error('EMPTY_RESPONSE: The AI returned blank content. Try again.');
  }

  return text;
}
