// ============================================
// APP.JS — Main Application Controller
// ============================================

import { isLoggedIn, getCurrentUser, login, signup, logout } from './auth.js';
import { initChat } from './chat.js';
import { hasApiKey, setApiKey, getUserApiKey, isUsingDefaultKey, clearUserApiKey } from './gemini.js';

// ---- Page Elements ----
const loginPage = document.getElementById('login-page');
const chatPage = document.getElementById('chat-page');

// ---- Initialize ----
document.addEventListener('DOMContentLoaded', () => {
  if (isLoggedIn()) {
    showChatPage();
  } else {
    showLoginPage();
  }
});

// ============================================
// LOGIN / SIGNUP
// ============================================

let isSignupMode = false;

function showLoginPage() {
  loginPage.classList.remove('hidden');
  chatPage.classList.add('hidden');
  setupLoginForm();
}

function setupLoginForm() {
  const form = document.getElementById('auth-form');
  const nameGroup = document.getElementById('name-group');
  const toggleBtn = document.getElementById('auth-toggle');
  const submitBtn = document.getElementById('auth-submit');
  const titleEl = document.getElementById('auth-title');
  const subtitleEl = document.getElementById('auth-subtitle');

  // Reset to login mode
  isSignupMode = false;
  updateAuthUI();

  // Toggle login/signup
  toggleBtn.addEventListener('click', (e) => {
    e.preventDefault();
    isSignupMode = !isSignupMode;
    updateAuthUI();
    clearErrors();
  });

  // Handle submit
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    clearErrors();

    const email = document.getElementById('email-input').value;
    const password = document.getElementById('password-input').value;

    if (isSignupMode) {
      const name = document.getElementById('name-input').value;
      const result = signup(name, email, password);
      if (result.success) {
        showChatPage();
      } else {
        showError(result.error);
      }
    } else {
      const result = login(email, password);
      if (result.success) {
        showChatPage();
      } else {
        showError(result.error);
      }
    }
  });

  function updateAuthUI() {
    nameGroup.classList.toggle('hidden', !isSignupMode);
    submitBtn.textContent = isSignupMode ? 'Create Account' : 'Sign In';
    titleEl.textContent = isSignupMode ? 'Create Account' : 'Welcome Back';
    subtitleEl.textContent = isSignupMode
      ? 'Sign up to start generating master prompts'
      : 'Sign in to your Prompt Master account';
    toggleBtn.innerHTML = isSignupMode
      ? 'Already have an account? <span>Sign In</span>'
      : "Don't have an account? <span>Sign Up</span>";
  }

  function showError(msg) {
    const errEl = document.getElementById('auth-error');
    errEl.textContent = msg;
    errEl.classList.add('visible');
  }

  function clearErrors() {
    const errEl = document.getElementById('auth-error');
    errEl.textContent = '';
    errEl.classList.remove('visible');
  }
}

// ============================================
// CHAT PAGE
// ============================================

function showChatPage() {
  loginPage.classList.add('page-exit');

  setTimeout(() => {
    loginPage.classList.add('hidden');
    loginPage.classList.remove('page-exit');
    chatPage.classList.remove('hidden');

    // Update user info
    const user = getCurrentUser();
    const userNameEl = document.getElementById('user-name');
    if (userNameEl && user) {
      userNameEl.textContent = user.name;
    }

    // Initialize chat
    initChat();

    // Setup topbar buttons
    setupTopbar();

    // No need to prompt for API key — default key is embedded
  }, 300);
}

function setupTopbar() {
  // API key button
  document.getElementById('api-key-btn')?.addEventListener('click', showApiKeyModal);

  // New chat button
  document.getElementById('new-chat-btn')?.addEventListener('click', () => {
    const chatArea = document.getElementById('chat-area');
    const welcome = document.getElementById('welcome-screen');
    // Clear messages
    chatArea.innerHTML = '';
    chatArea.appendChild(welcome);
    welcome.classList.remove('hidden');
  });

  // Logout button
  document.getElementById('logout-btn')?.addEventListener('click', () => {
    logout();
    chatPage.classList.add('hidden');
    showLoginPage();
  });
}

// ============================================
// API KEY MODAL
// ============================================

function showApiKeyModal() {
  // Remove existing modal if any
  document.getElementById('api-key-modal')?.remove();

  const usingDefault = isUsingDefaultKey();
  const userKey = getUserApiKey();

  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  overlay.id = 'api-key-modal';

  const modal = document.createElement('div');
  modal.className = 'modal';

  const statusHtml = usingDefault
    ? `<div style="padding:8px 14px;background:rgba(16,185,129,0.1);border:1px solid rgba(16,185,129,0.25);border-radius:8px;font-size:13px;color:#10b981;margin-bottom:16px;">✅ Currently using the <strong>free built-in API key</strong>. No setup needed!</div>`
    : `<div style="padding:8px 14px;background:rgba(139,92,246,0.1);border:1px solid rgba(139,92,246,0.25);border-radius:8px;font-size:13px;color:#8b5cf6;margin-bottom:16px;">🔑 Using your <strong>custom API key</strong></div>`;

  modal.innerHTML = `
    <div class="modal__title">🔑 API Key Settings</div>
    <div class="modal__desc">
      The app comes with a free built-in key. You can also use your own key for unlimited access.<br>
      Get a free key at <a href="https://aistudio.google.com/apikey" target="_blank">Google AI Studio</a>.
    </div>
    ${statusHtml}
    <div class="form-group">
      <label for="api-key-input">Your Custom API Key (optional)</label>
      <input type="password" class="form-input" id="api-key-input" 
             placeholder="Paste your own key here..." value="${userKey}">
    </div>
    <div class="modal__actions">
      ${!usingDefault ? '<button class="btn btn--secondary" id="modal-reset" style="font-size:12px;">Use Free Key</button>' : ''}
      <button class="btn btn--secondary" id="modal-cancel">Cancel</button>
      <button class="btn btn--primary" id="modal-save" style="box-shadow:none;">Save Key</button>
    </div>
  `;

  overlay.appendChild(modal);
  document.body.appendChild(overlay);

  // Close on overlay click
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) overlay.remove();
  });

  // Cancel
  document.getElementById('modal-cancel').addEventListener('click', () => overlay.remove());

  // Reset to default
  document.getElementById('modal-reset')?.addEventListener('click', () => {
    clearUserApiKey();
    overlay.remove();
    showToast('Switched back to free built-in key!', 'success');
  });

  // Save
  document.getElementById('modal-save').addEventListener('click', () => {
    const key = document.getElementById('api-key-input').value.trim();
    if (key) {
      setApiKey(key);
      overlay.remove();
      showToast('Custom API key saved!', 'success');
    } else {
      showToast('Please enter a valid API key', 'error');
    }
  });

  // Focus input
  setTimeout(() => document.getElementById('api-key-input')?.focus(), 100);
}

// Make it globally accessible for chat module
window.showApiKeyModal = showApiKeyModal;

// ============================================
// TOAST
// ============================================

function showToast(msg, type = 'success') {
  // Remove existing
  document.querySelector('.toast')?.remove();

  const toast = document.createElement('div');
  toast.className = `toast toast--${type}`;
  toast.textContent = msg;
  document.body.appendChild(toast);

  requestAnimationFrame(() => {
    toast.classList.add('show');
  });

  setTimeout(() => {
    toast.classList.remove('show');
    setTimeout(() => toast.remove(), 300);
  }, 2500);
}
