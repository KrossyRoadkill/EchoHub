// WebSocket module for real-time communication

class WebSocketManager {
  constructor() {
    this.ws = null;
    this.isConnected = false;
    this.reconnectAttempts = 0;
    this.maxReconnectAttempts = 5;
    this.reconnectDelay = 1000;
    this.currentChannel = null;
    this.messageHandlers = new Map();
    this.init();
  }

  init() {
    this.connect();
    this.setupMessageHandlers();
  }

  connect() {
    try {
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const host = window.location.host;
      this.ws = new WebSocket(`${protocol}//${host}/ws`);
      
      this.ws.onopen = () => {
        console.log('WebSocket connected');
        this.isConnected = true;
        this.reconnectAttempts = 0;
        
        // Authenticate if user is logged in
        if (window.authManager?.isAuthenticated && window.authManager.currentUser) {
          this.send('auth', { userId: window.authManager.currentUser.id });
        }
      };

      this.ws.onmessage = (event) => {
        try {
          const message = JSON.parse(event.data);
          this.handleMessage(message);
        } catch (error) {
          console.error('Error parsing WebSocket message:', error);
        }
      };

      this.ws.onclose = () => {
        console.log('WebSocket disconnected');
        this.isConnected = false;
        this.attemptReconnect();
      };

      this.ws.onerror = (error) => {
        console.error('WebSocket error:', error);
      };

    } catch (error) {
      console.error('Failed to create WebSocket connection:', error);
      this.attemptReconnect();
    }
  }

  attemptReconnect() {
    if (this.reconnectAttempts >= this.maxReconnectAttempts) {
      console.error('Max reconnection attempts reached');
      showToast('Connection lost. Please refresh the page.', 'error');
      return;
    }

    this.reconnectAttempts++;
    console.log(`Attempting to reconnect (${this.reconnectAttempts}/${this.maxReconnectAttempts})`);
    
    setTimeout(() => {
      this.connect();
    }, this.reconnectDelay * this.reconnectAttempts);
  }

  send(type, data = {}) {
    if (this.isConnected && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type, ...data }));
    } else {
      console.warn('WebSocket not connected, cannot send message');
    }
  }

  handleMessage(message) {
    const handler = this.messageHandlers.get(message.type);
    if (handler) {
      handler(message);
    } else {
      console.log('Unhandled message type:', message.type, message);
    }
  }

  setupMessageHandlers() {
    // Authentication success
    this.messageHandlers.set('auth_success', (message) => {
      console.log('WebSocket authentication successful');
    });

    // Channel joined
    this.messageHandlers.set('joined_channel', (message) => {
      console.log('Joined channel:', message.channelId);
      this.currentChannel = message.channelId;
    });

    // New message received
    this.messageHandlers.set('new_message', (message) => {
      if (window.uiManager) {
        window.uiManager.addMessage(message.message);
      }
    });

    // Voice activity
    this.messageHandlers.set('voice_activity', (message) => {
      if (window.voiceManager) {
        window.voiceManager.handleVoiceActivity(message);
      }
    });

    // Error messages
    this.messageHandlers.set('error', (message) => {
      console.error('WebSocket error:', message.message);
      showToast(message.message, 'error');
    });
  }

  // Join a channel
  joinChannel(channelId) {
    this.send('join_channel', { channelId });
  }

  // Send a message
  sendMessage(content, channelId, recipientId = null) {
    this.send('send_message', {
      content,
      channelId,
      recipientId
    });
  }

  // Send voice activity
  sendVoiceActivity(channelId, isActive) {
    this.send('voice_activity', {
      channelId,
      isActive
    });
  }

  // Close connection
  disconnect() {
    if (this.ws) {
      this.ws.close();
      this.isConnected = false;
    }
  }
}

// Initialize WebSocket manager
window.wsManager = new WebSocketManager();