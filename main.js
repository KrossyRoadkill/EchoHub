// Main application initialization for VoiceCord

// Initialize the application when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
  console.log('VoiceCord initializing...');
  
  // Show loading screen initially
  const loadingScreen = document.getElementById('loading-screen');
  if (loadingScreen) {
    loadingScreen.classList.remove('hidden');
  }
  
  // Hide loading screen after a short delay to show loading effect
  setTimeout(() => {
    if (loadingScreen) {
      loadingScreen.classList.add('hidden');
    }
    
    // Authentication will be handled by AuthManager
    // UI will be initialized after successful authentication
    console.log('VoiceCord initialized successfully');
  }, 1000);
});

// Handle app-wide errors
window.addEventListener('error', (event) => {
  console.error('VoiceCord Error:', event.error);
  showToast('An error occurred. Please refresh the page.', 'error');
});

// Handle unhandled promise rejections
window.addEventListener('unhandledrejection', (event) => {
  console.error('Unhandled promise rejection:', event.reason);
  showToast('An error occurred. Please refresh the page.', 'error');
});

// Expose API for debugging
window.VoiceCord = {
  version: '1.0.0',
  debug: {
    clearStorage() {
      localStorage.clear();
      location.reload();
    },
    getUser() {
      return window.authManager?.currentUser;
    },
    getServers() {
      return JSON.parse(localStorage.getItem('voicecord_servers') || '[]');
    },
    getChannels() {
      return JSON.parse(localStorage.getItem('voicecord_channels') || '[]');
    }
  }
};

console.log('VoiceCord v1.0.0 - Client-side demo');
console.log('Use VoiceCord.debug for debugging functions');