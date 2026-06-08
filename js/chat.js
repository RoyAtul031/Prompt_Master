// ============================================
// CHAT MODULE — Chat Interface Logic
// ============================================

import { generateMasterPrompt, hasApiKey } from './gemini.js';
import { parsePromptResponse, generatePromptTitle } from './prompt-engine.js';
import { downloadAsMarkdown, downloadAsPDF } from './export.js';

let chatArea;
let welcomeScreen;
let inputField;
let sendBtn;
let currentPrompts = null;
let currentTitle = '';

/**
 * Initialize chat module
 */
export function initChat() {
  chatArea = document.getElementById('chat-area');
  welcomeScreen = document.getElementById('welcome-screen');
  inputField = document.getElementById('prompt-input');
  sendBtn = document.getElementById('send-btn');

  // Send button click
  sendBtn.addEventListener('click', handleSend);

  // Enter to send, Shift+Enter for newline
  inputField.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  });

  // Auto-resize textarea
  inputField.addEventListener('input', () => {
    inputField.style.height = 'auto';
    inputField.style.height = Math.min(inputField.scrollHeight, 200) + 'px';
  });

  // Hint chips
  document.querySelectorAll('.welcome__hint').forEach(hint => {
    hint.addEventListener('click', () => {
      inputField.value = hint.textContent;
      inputField.focus();
      inputField.dispatchEvent(new Event('input'));
    });
  });
}

/**
 * Handle send
 */
async function handleSend() {
  const text = inputField.value.trim();
  if (!text) return;

  // Check API key
  if (!hasApiKey()) {
    window.showApiKeyModal?.();
    return;
  }

  // Hide welcome, show chat
  if (welcomeScreen) {
    welcomeScreen.classList.add('hidden');
  }

  // Add user message
  addMessage('user', text);

  // Clear input
  inputField.value = '';
  inputField.style.height = 'auto';
  sendBtn.disabled = true;

  // Show typing indicator
  const typingEl = addTypingIndicator();

  try {
    // Call Gemini API
    const rawResponse = await generateMasterPrompt(text);

    // Parse into 3 prompts
    const prompts = parsePromptResponse(rawResponse);
    currentPrompts = prompts;
    currentTitle = generatePromptTitle(text);

    // Remove typing indicator
    typingEl.remove();

    // Add AI response message
    addMessage('ai', '✨ Your master prompt has been compiled! Here are your three optimized prompts:');

    // Render prompt result cards
    renderPromptResults(prompts, currentTitle);

  } catch (err) {
    typingEl.remove();
    handleError(err);
  }

  sendBtn.disabled = false;
}

/**
 * Add a message bubble to the chat
 */
function addMessage(role, text) {
  const msg = document.createElement('div');
  msg.className = `message message--${role}`;

  const avatar = document.createElement('div');
  avatar.className = 'message__avatar';
  avatar.textContent = role === 'user' ? '👤' : '⚡';

  const content = document.createElement('div');
  content.className = 'message__content';
  content.textContent = text;

  msg.appendChild(avatar);
  msg.appendChild(content);
  chatArea.appendChild(msg);
  scrollToBottom();
}

/**
 * Add typing indicator
 */
function addTypingIndicator() {
  const msg = document.createElement('div');
  msg.className = 'message message--ai';
  msg.id = 'typing-msg';

  const avatar = document.createElement('div');
  avatar.className = 'message__avatar';
  avatar.textContent = '⚡';

  const content = document.createElement('div');
  content.className = 'message__content';

  const dots = document.createElement('div');
  dots.className = 'typing-indicator';
  dots.innerHTML = '<span></span><span></span><span></span>';

  content.appendChild(dots);
  msg.appendChild(avatar);
  msg.appendChild(content);
  chatArea.appendChild(msg);
  scrollToBottom();

  return msg;
}

/**
 * Render the three prompt result cards
 */
function renderPromptResults(prompts, title) {
  const container = document.createElement('div');
  container.className = 'message message--ai';
  container.style.maxWidth = '100%';

  const resultCard = document.createElement('div');
  resultCard.className = 'prompt-result';

  // Tabs
  const tabs = document.createElement('div');
  tabs.className = 'prompt-tabs';

  const tabData = [
    { key: 'plan', label: '⚙️ PROMPT 1 — Plan', badge: 'plan' },
    { key: 'build', label: '🔨 PROMPT 2 — Build', badge: 'build' },
    { key: 'optimize', label: '🔍 PROMPT 3 — Optimize', badge: 'optimize' },
  ];

  tabData.forEach((t, i) => {
    const tab = document.createElement('button');
    tab.className = `prompt-tab${i === 0 ? ' active' : ''}`;
    tab.dataset.tab = t.key;
    tab.textContent = t.label;
    tab.addEventListener('click', () => switchTab(resultCard, t.key));
    tabs.appendChild(tab);
  });

  resultCard.appendChild(tabs);

  // Content panels
  const sections = [
    { key: 'plan', content: prompts.plan, badge: 'plan' },
    { key: 'build', content: prompts.build, badge: 'build' },
    { key: 'optimize', content: prompts.optimize, badge: 'optimize' },
  ];

  sections.forEach((s, i) => {
    const panel = document.createElement('div');
    panel.className = 'prompt-result__body';
    panel.dataset.panel = s.key;
    if (i !== 0) panel.classList.add('hidden');

    // Header with copy button
    const header = document.createElement('div');
    header.className = 'prompt-result__header';

    const titleEl = document.createElement('div');
    titleEl.className = 'prompt-result__title';

    const badge = document.createElement('span');
    badge.className = `prompt-result__badge prompt-result__badge--${s.badge}`;
    badge.textContent = s.key.toUpperCase();
    titleEl.appendChild(badge);

    const label = document.createElement('span');
    label.textContent = s.key === 'plan' ? 'Planning & Architecture' : s.key === 'build' ? 'Implementation' : 'Review & Optimization';
    titleEl.appendChild(label);

    const actions = document.createElement('div');
    actions.className = 'prompt-result__actions';

    const copyBtn = document.createElement('button');
    copyBtn.className = 'prompt-result__btn prompt-result__btn--copy';
    copyBtn.innerHTML = '📋 Copy';
    copyBtn.addEventListener('click', () => {
      navigator.clipboard.writeText(s.content).then(() => {
        copyBtn.innerHTML = '✅ Copied';
        copyBtn.classList.add('copied');
        setTimeout(() => {
          copyBtn.innerHTML = '📋 Copy';
          copyBtn.classList.remove('copied');
        }, 2000);
      });
    });

    actions.appendChild(copyBtn);
    header.appendChild(titleEl);
    header.appendChild(actions);
    panel.appendChild(header);

    // Text content
    const textEl = document.createElement('pre');
    textEl.className = 'prompt-result__text';
    textEl.textContent = s.content;
    panel.appendChild(textEl);

    resultCard.appendChild(panel);
  });

  // Download bar
  const downloadBar = document.createElement('div');
  downloadBar.className = 'download-bar';

  const label = document.createElement('span');
  label.className = 'download-bar__label';
  label.textContent = 'Download all prompts:';

  const btns = document.createElement('div');
  btns.className = 'download-bar__btns';

  const mdBtn = document.createElement('button');
  mdBtn.className = 'download-btn download-btn--md';
  mdBtn.innerHTML = '📄 .MD File';
  mdBtn.addEventListener('click', () => downloadAsMarkdown(prompts, title));

  const pdfBtn = document.createElement('button');
  pdfBtn.className = 'download-btn download-btn--pdf';
  pdfBtn.innerHTML = '📕 .PDF File';
  pdfBtn.addEventListener('click', () => downloadAsPDF(prompts, title));

  btns.appendChild(mdBtn);
  btns.appendChild(pdfBtn);
  downloadBar.appendChild(label);
  downloadBar.appendChild(btns);
  resultCard.appendChild(downloadBar);

  container.appendChild(resultCard);
  chatArea.appendChild(container);
  scrollToBottom();
}

/**
 * Switch between prompt tabs
 */
function switchTab(card, tabKey) {
  // Update tab buttons
  card.querySelectorAll('.prompt-tab').forEach(t => {
    t.classList.toggle('active', t.dataset.tab === tabKey);
  });

  // Update panels
  card.querySelectorAll('.prompt-result__body').forEach(p => {
    p.classList.toggle('hidden', p.dataset.panel !== tabKey);
  });
}

/**
 * Handle API errors
 */
function handleError(err) {
  const msg = err.message || 'Unknown error';

  if (msg === 'API_KEY_MISSING') {
    window.showApiKeyModal?.();
    return;
  }

  let userMsg = '❌ ';

  if (msg === 'DEFAULT_KEY_FAILED' || msg === 'DEFAULT_KEY_RATE_LIMITED') {
    userMsg += msg === 'DEFAULT_KEY_RATE_LIMITED'
      ? 'The free API key has hit its rate limit. Please enter your own Gemini API key to continue generating prompts.'
      : 'The free API key is temporarily unavailable. Please enter your own Gemini API key to continue.';
    addMessage('ai', userMsg);
    // Auto-show the API key modal after a short delay
    setTimeout(() => window.showApiKeyModal?.(), 800);
    return;
  }

  if (msg === 'API_KEY_INVALID') {
    userMsg += 'Your API key is invalid. Please update it in settings.';
    addMessage('ai', userMsg);
    setTimeout(() => window.showApiKeyModal?.(), 800);
    return;
  } else if (msg === 'RATE_LIMITED') {
    userMsg += 'Rate limited. Please wait a moment and try again.';
  } else if (msg.startsWith('BLOCKED')) {
    userMsg += 'The response was blocked by safety filters. Try rephrasing your prompt.';
  } else {
    userMsg += `Something went wrong: ${msg}`;
  }

  addMessage('ai', userMsg);
}

/**
 * Scroll chat to bottom
 */
function scrollToBottom() {
  requestAnimationFrame(() => {
    chatArea.scrollTop = chatArea.scrollHeight;
  });
}
