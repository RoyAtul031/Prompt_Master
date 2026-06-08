// ============================================
// AUTH MODULE — Client-side login/signup
// ============================================

/**
 * Check if user is logged in
 */
export function isLoggedIn() {
  return !!localStorage.getItem('pm_user');
}

/**
 * Get current user
 */
export function getCurrentUser() {
  const data = localStorage.getItem('pm_user');
  return data ? JSON.parse(data) : null;
}

/**
 * Get all registered users
 */
function getUsers() {
  const data = localStorage.getItem('pm_users');
  return data ? JSON.parse(data) : {};
}

function saveUsers(users) {
  localStorage.setItem('pm_users', JSON.stringify(users));
}

/**
 * Sign up a new user
 * Returns { success, error }
 */
export function signup(name, email, password) {
  if (!name || name.trim().length < 2) {
    return { success: false, error: 'Name must be at least 2 characters.' };
  }

  if (!email || !email.includes('@') || !email.includes('.')) {
    return { success: false, error: 'Please enter a valid email.' };
  }

  if (!password || password.length < 6) {
    return { success: false, error: 'Password must be at least 6 characters.' };
  }

  const users = getUsers();
  const emailKey = email.toLowerCase().trim();

  if (users[emailKey]) {
    return { success: false, error: 'An account with this email already exists.' };
  }

  const user = {
    name: name.trim(),
    email: emailKey,
    createdAt: new Date().toISOString(),
  };

  // Store user (password stored as simple hash for demo — NOT production secure)
  users[emailKey] = {
    ...user,
    passwordHash: simpleHash(password),
  };

  saveUsers(users);
  localStorage.setItem('pm_user', JSON.stringify(user));

  return { success: true, user };
}

/**
 * Login
 */
export function login(email, password) {
  if (!email || !password) {
    return { success: false, error: 'Please fill in all fields.' };
  }

  const users = getUsers();
  const emailKey = email.toLowerCase().trim();
  const stored = users[emailKey];

  if (!stored) {
    return { success: false, error: 'No account found with this email.' };
  }

  if (stored.passwordHash !== simpleHash(password)) {
    return { success: false, error: 'Incorrect password.' };
  }

  const user = {
    name: stored.name,
    email: stored.email,
    createdAt: stored.createdAt,
  };

  localStorage.setItem('pm_user', JSON.stringify(user));
  return { success: true, user };
}

/**
 * Logout
 */
export function logout() {
  localStorage.removeItem('pm_user');
}

/**
 * Simple hash (NOT cryptographically secure — demo only)
 */
function simpleHash(str) {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash; // Convert to 32bit integer
  }
  return 'h_' + Math.abs(hash).toString(36);
}
