// Authentication module for VoiceCord

class AuthManager {
  constructor() {
    this.currentUser = null;
    this.isAuthenticated = false;
    this.authModal = null;
    this.loginForm = null;
    this.registerForm = null;
    this.init();
  }

  init() {
    this.authModal = document.getElementById('auth-modal');
    this.loginForm = document.getElementById('login-form');
    this.registerForm = document.getElementById('register-form');
    
    this.setupEventListeners();
    this.checkAuthStatus();
  }

  setupEventListeners() {
    // Form switching
    document.getElementById('switch-to-register')?.addEventListener('click', (e) => {
      e.preventDefault();
      this.showRegisterForm();
    });
    
    document.getElementById('switch-to-login')?.addEventListener('click', (e) => {
      e.preventDefault();
      this.showLoginForm();
    });
    
    // Form submissions
    this.loginForm?.addEventListener('submit', (e) => this.handleLogin(e));
    this.registerForm?.addEventListener('submit', (e) => this.handleRegister(e));
    
    // Close toast events
    document.querySelectorAll('.toast-close').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const toast = e.target.closest('.toast');
        if (toast) toast.classList.add('hidden');
      });
    });

    // Logout button
    document.getElementById('logout-btn')?.addEventListener('click', () => this.logout());
  }

  checkAuthStatus() {
    try {
      const userString = localStorage.getItem('voicecord_user');
      if (userString) {
        const user = JSON.parse(userString);
        this.setUser(user);
        this.showApp();
      } else {
        this.showAuthModal();
      }
    } catch (error) {
      console.log('Error loading user data:', error.message);
      this.showAuthModal();
    }
  }

  handleLogin(e) {
    e.preventDefault();
    
    const email = document.getElementById('login-email').value.trim();
    const password = document.getElementById('login-password').value;
    
    if (!email || !password) {
      showToast('Please fill in all fields', 'error');
      return;
    }
    
    if (!email.endsWith('@gmail.com')) {
      showToast('Only Gmail addresses are supported', 'error');
      return;
    }
    
    try {
      const button = document.querySelector('[data-testid="button-login"]');
      button.disabled = true;
      button.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Signing In...';
      
      // Check if user exists in localStorage
      const storedUsers = JSON.parse(localStorage.getItem('voicecord_users') || '{}');
      const userKey = email.toLowerCase();
      
      if (storedUsers[userKey] && storedUsers[userKey].password === password) {
        const user = storedUsers[userKey];
        this.setUser(user);
        this.showApp();
        showToast('Welcome back to VoiceCord!');
      } else {
        showToast('Invalid email or password. Please check your credentials or create a new account.', 'error');
      }
      
    } catch (error) {
      showToast('Login failed. Please try again.', 'error');
    } finally {
      const button = document.querySelector('[data-testid="button-login"]');
      button.disabled = false;
      button.innerHTML = '<i class="fas fa-sign-in-alt"></i> Sign In';
    }
  }

  handleRegister(e) {
    e.preventDefault();
    
    const email = document.getElementById('register-email').value.trim();
    const firstName = document.getElementById('register-firstname').value.trim();
    const lastName = document.getElementById('register-lastname').value.trim();
    const password = document.getElementById('register-password').value;
    
    if (!email || !firstName || !password) {
      showToast('Please fill in all required fields', 'error');
      return;
    }
    
    if (!email.endsWith('@gmail.com')) {
      showToast('Only Gmail addresses are supported', 'error');
      return;
    }
    
    if (password.length < 6) {
      showToast('Password must be at least 6 characters', 'error');
      return;
    }
    
    try {
      const button = document.querySelector('[data-testid="button-register"]');
      button.disabled = true;
      button.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Creating Account...';
      
      // Check if user already exists
      const storedUsers = JSON.parse(localStorage.getItem('voicecord_users') || '{}');
      const userKey = email.toLowerCase();
      
      if (storedUsers[userKey]) {
        showToast('An account with this email already exists. Please sign in instead.', 'error');
        return;
      }
      
      // Create new user
      const user = {
        id: Date.now() + Math.random(), // Simple ID generation
        email: email.toLowerCase(),
        firstName,
        lastName,
        password, // In a real app, this should be hashed
        profileImageUrl: `https://ui-avatars.com/api/?name=${encodeURIComponent(firstName + ' ' + (lastName || ''))}&background=5865F2&color=fff`,
        createdAt: new Date().toISOString(),
        status: 'Online'
      };
      
      // Store user
      storedUsers[userKey] = user;
      localStorage.setItem('voicecord_users', JSON.stringify(storedUsers));
      
      this.setUser(user);
      this.showApp();
      showToast('Welcome to VoiceCord! Account created successfully.');
      
    } catch (error) {
      showToast('Registration failed. Please try again.', 'error');
    } finally {
      const button = document.querySelector('[data-testid="button-register"]');
      button.disabled = false;
      button.innerHTML = '<i class="fas fa-user-plus"></i> Create Account';
    }
  }

  logout() {
    try {
      this.setUser(null);
      localStorage.removeItem('voicecord_user');
      this.showAuthModal();
      showToast('Logged out successfully');
    } catch (error) {
      console.error('Logout error:', error);
      // Force logout on error
      this.setUser(null);
      this.showAuthModal();
    }
  }

  setUser(user) {
    this.currentUser = user;
    this.isAuthenticated = !!user;
    
    if (user) {
      // Save to localStorage
      localStorage.setItem('voicecord_user', JSON.stringify(user));
      
      // Update UI with user info
      const usernameEl = document.getElementById('current-username');
      const avatarEl = document.getElementById('user-avatar-img');
      
      if (usernameEl) {
        usernameEl.textContent = user.firstName ? `${user.firstName} ${user.lastName || ''}`.trim() : user.email.split('@')[0];
      }
      
      if (avatarEl) {
        avatarEl.src = user.profileImageUrl || `https://ui-avatars.com/api/?name=${encodeURIComponent(user.firstName || user.email)}&background=5865F2&color=fff`;
        avatarEl.alt = user.firstName || 'User Avatar';
      }
    } else {
      // Clear localStorage on logout
      localStorage.removeItem('voicecord_user');
    }
  }

  showAuthModal() {
    this.authModal?.classList.remove('hidden');
    document.getElementById('app')?.classList.add('hidden');
    document.getElementById('loading-screen')?.classList.add('hidden');
    this.showLoginForm();
  }

  showApp() {
    this.authModal?.classList.add('hidden');
    document.getElementById('app')?.classList.remove('hidden');
    document.getElementById('loading-screen')?.classList.add('hidden');
  }

  showLoginForm() {
    this.loginForm?.classList.remove('hidden');
    this.registerForm?.classList.add('hidden');
    
    // Reset forms
    this.loginForm?.reset();
  }

  showRegisterForm() {
    this.loginForm?.classList.add('hidden');
    this.registerForm?.classList.remove('hidden');
    
    // Reset forms
    this.registerForm?.reset();
  }

  getUser() {
    return this.currentUser;
  }
}

// Initialize authentication
window.authManager = new AuthManager();