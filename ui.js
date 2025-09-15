// UI management module

class UIManager {
  constructor() {
    this.currentChannel = null;
    this.currentServer = null;
    this.channels = [];
    this.servers = [];
    this.members = [];
    this.messages = [];
    this.init();
  }

  init() {
    this.setupEventListeners();
    this.initDemo();
  }

  setupEventListeners() {
    // Message input
    const messageInput = document.getElementById('message-input');
    if (messageInput) {
      messageInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
          e.preventDefault();
          this.sendMessage();
        }
      });
    }

    // Settings button
    const settingsBtn = document.getElementById('settings-btn');
    if (settingsBtn) {
      settingsBtn.addEventListener('click', () => {
        this.openSettings();
      });
    }

    // Member list toggle
    const memberListBtn = document.querySelector('[data-testid="button-member-list"]');
    if (memberListBtn) {
      memberListBtn.addEventListener('click', () => {
        this.toggleMemberList();
      });
    }

    // Add server button
    const addServerBtn = document.querySelector('[data-testid="button-add-server"]');
    if (addServerBtn) {
      addServerBtn.addEventListener('click', () => {
        this.createDemoServer();
      });
    }

    // Home server button
    const homeServerBtn = document.querySelector('[data-testid="button-home-server"]');
    if (homeServerBtn) {
      homeServerBtn.addEventListener('click', () => {
        this.showDirectMessages();
      });
    }

    // Voice controls
    const muteBtn = document.getElementById('mute-btn');
    const deafenBtn = document.getElementById('deafen-btn');
    
    if (muteBtn) {
      muteBtn.addEventListener('click', () => {
        window.voiceManager?.toggleMute();
      });
    }
    
    if (deafenBtn) {
      deafenBtn.addEventListener('click', () => {
        window.voiceManager?.toggleDeafen();
      });
    }
  }

  initDemo() {
    // Wait for authentication
    if (!window.authManager?.isAuthenticated) {
      setTimeout(() => this.initDemo(), 1000);
      return;
    }

    // Initialize with mock data if needed
    this.initializeMockData();
    this.loadServers();
    if (this.servers.length > 0) {
      this.selectServer(this.servers[0].id);
    }
    showToast('Welcome to VoiceCord!');
  }

  initializeMockData() {
    const currentUser = window.authManager?.currentUser;
    if (!currentUser) return;

    // Check if servers already exist
    const existingServers = localStorage.getItem('voicecord_servers');
    if (existingServers) return; // Data already exists

    // Create demo server
    const demoServer = {
      id: 'demo-server-1',
      name: 'VoiceCord Demo',
      description: 'Welcome to VoiceCord!',
      ownerId: currentUser.id,
      createdAt: new Date().toISOString()
    };

    // Create demo channels
    const demoChannels = [
      {
        id: 'demo-text-1',
        name: 'general',
        type: 'text',
        description: 'General discussion',
        serverId: demoServer.id,
        createdAt: new Date().toISOString()
      },
      {
        id: 'demo-text-2',
        name: 'random',
        type: 'text',
        description: 'Random conversation',
        serverId: demoServer.id,
        createdAt: new Date().toISOString()
      },
      {
        id: 'demo-voice-1',
        name: 'General',
        type: 'voice',
        description: 'General voice chat',
        serverId: demoServer.id,
        createdAt: new Date().toISOString()
      },
      {
        id: 'demo-voice-2',
        name: 'Gaming',
        type: 'voice',
        description: 'Gaming voice chat',
        serverId: demoServer.id,
        createdAt: new Date().toISOString()
      }
    ];

    // Save to localStorage
    localStorage.setItem('voicecord_servers', JSON.stringify([demoServer]));
    localStorage.setItem('voicecord_channels', JSON.stringify(demoChannels));
  }

  loadServers() {
    // Load from localStorage or use mock data
    const storedServers = localStorage.getItem('voicecord_servers');
    if (storedServers) {
      this.servers = JSON.parse(storedServers);
    } else {
      // Initialize with mock data if none exists
      this.initializeMockData();
    }
    this.renderServers();
  }

  loadChannels(serverId) {
    // Load channels from localStorage
    const storedChannels = localStorage.getItem('voicecord_channels');
    if (storedChannels) {
      const allChannels = JSON.parse(storedChannels);
      this.channels = allChannels.filter(channel => channel.serverId === serverId);
    } else {
      this.channels = [];
    }
    this.renderChannels();
  }

  loadMembers(serverId) {
    // Load members from localStorage
    const currentUser = window.authManager?.currentUser;
    if (currentUser) {
      this.members = [
        {
          user: currentUser,
          role: 'owner',
          joinedAt: new Date().toISOString()
        }
      ];
    } else {
      this.members = [];
    }
    this.renderMembers();
  }

  loadMessages(channelId) {
    // Load messages from localStorage
    const storedMessages = localStorage.getItem(`voicecord_messages_${channelId}`);
    if (storedMessages) {
      this.messages = JSON.parse(storedMessages);
    } else {
      // Create initial welcome message
      const currentUser = window.authManager?.currentUser;
      if (currentUser) {
        this.messages = [
          {
            id: Date.now(),
            content: `Welcome to VoiceCord! This is a client-side demo. Your messages are stored locally in your browser.`,
            author: {
              id: 'system',
              firstName: 'VoiceCord',
              profileImageUrl: './generated-icon.png'
            },
            timestamp: new Date().toISOString(),
            channelId
          }
        ];
        // Save initial message
        localStorage.setItem(`voicecord_messages_${channelId}`, JSON.stringify(this.messages));
      } else {
        this.messages = [];
      }
    }
    this.renderMessages();
  }

  renderServers() {
    const serverList = document.getElementById('server-list');
    if (!serverList) return;

    serverList.innerHTML = '';
    
    this.servers.forEach(server => {
      const serverEl = document.createElement('div');
      serverEl.className = 'server-icon';
      serverEl.setAttribute('data-testid', `server-${server.id}`);
      serverEl.title = server.name;
      
      if (server.icon) {
        serverEl.innerHTML = `<img src="${server.icon}" alt="${server.name}">`;
      } else {
        serverEl.innerHTML = server.name.charAt(0).toUpperCase();
      }
      
      serverEl.addEventListener('click', () => this.selectServer(server.id));
      serverList.appendChild(serverEl);
    });
  }

  renderChannels() {
    const textChannels = document.getElementById('text-channels');
    const voiceChannels = document.getElementById('voice-channels');
    
    if (!textChannels || !voiceChannels) return;

    textChannels.innerHTML = '';
    voiceChannels.innerHTML = '';

    this.channels.forEach(channel => {
      const channelEl = document.createElement('div');
      channelEl.className = 'channel-item';
      channelEl.setAttribute('data-testid', `channel-${channel.id}`);
      
      const icon = channel.type === 'voice' ? 'fa-volume-up' : 'fa-hashtag';
      channelEl.innerHTML = `
        <i class="fas ${icon}"></i>
        <span class="channel-name">${channel.name}</span>
      `;
      
      channelEl.addEventListener('click', () => this.selectChannel(channel.id));
      
      if (channel.type === 'voice') {
        voiceChannels.appendChild(channelEl);
      } else {
        textChannels.appendChild(channelEl);
      }
    });
  }

  renderMembers() {
    const memberList = document.getElementById('user-list');
    const memberCount = document.getElementById('member-count');
    
    if (!memberList || !memberCount) return;

    memberCount.textContent = this.members.length;
    memberList.innerHTML = '';

    this.members.forEach(member => {
      const memberEl = document.createElement('div');
      memberEl.className = 'user-item';
      memberEl.setAttribute('data-testid', `member-${member.user.id}`);
      
      const avatar = member.user.profileImageUrl || 
        `https://ui-avatars.com/api/?name=${encodeURIComponent(member.user.firstName || member.user.email)}&background=5865F2&color=fff`;
      
      memberEl.innerHTML = `
        <div class="user-avatar-small">
          <img src="${avatar}" alt="${member.user.firstName}">
        </div>
        <div class="user-info-small">
          <span class="username">${member.user.firstName || member.user.email.split('@')[0]}</span>
          <span class="user-status">${member.user.status || 'Online'}</span>
        </div>
      `;
      
      memberList.appendChild(memberEl);
    });
  }

  renderMessages() {
    const messagesContainer = document.getElementById('messages-container');
    if (!messagesContainer) return;

    messagesContainer.innerHTML = '';

    this.messages.forEach(message => {
      this.addMessage(message, false);
    });

    // Scroll to bottom
    const messagesArea = document.getElementById('messages-area');
    if (messagesArea) {
      messagesArea.scrollTop = messagesArea.scrollHeight;
    }
  }

  addMessage(message, shouldScroll = true) {
    const messagesContainer = document.getElementById('messages-container');
    if (!messagesContainer) return;

    const messageEl = document.createElement('div');
    messageEl.className = 'message';
    messageEl.setAttribute('data-testid', `message-${message.id}`);
    
    const timestamp = formatTimestamp(message.timestamp);
    const authorName = message.author.firstName || message.author.email?.split('@')[0] || 'User';
    const avatar = message.author.profileImageUrl || `https://ui-avatars.com/api/?name=${encodeURIComponent(authorName)}&background=5865F2&color=fff`;
    
    messageEl.innerHTML = `
      <div class="message-content">
        <div class="message-avatar">
          <img src="${avatar}" alt="${authorName}">
        </div>
        <div class="message-body">
          <div class="message-header">
            <span class="message-author">${authorName}</span>
            <span class="message-timestamp">${timestamp}</span>
          </div>
          <div class="message-text">${sanitizeHtml(message.content)}</div>
        </div>
      </div>
    `;
    
    messagesContainer.appendChild(messageEl);

    if (shouldScroll) {
      const messagesArea = document.getElementById('messages-area');
      if (messagesArea) {
        messagesArea.scrollTop = messagesArea.scrollHeight;
      }
    }
  }

  selectServer(serverId) {
    this.currentServer = serverId;
    const server = this.servers.find(s => s.id === serverId);
    
    if (server) {
      document.getElementById('current-server-name').textContent = server.name;
      this.loadChannels(serverId);
      this.loadMembers(serverId);
      
      // Select first text channel by default
      const firstTextChannel = this.channels.find(c => c.type === 'text');
      if (firstTextChannel) {
        this.selectChannel(firstTextChannel.id);
      }
    }
  }

  selectChannel(channelId) {
    this.currentChannel = channelId;
    const channel = this.channels.find(c => c.id === channelId);
    
    if (channel) {
      document.getElementById('current-channel-name').textContent = channel.name;
      document.getElementById('current-channel-description').textContent = channel.description || '';
      
      // Update message input placeholder
      const messageInput = document.getElementById('message-input');
      if (messageInput) {
        messageInput.placeholder = `Message #${channel.name}...`;
      }
      
      // Load messages for text channels
      if (channel.type === 'text') {
        this.loadMessages(channelId);
      }
      
      // Update active channel highlight
      document.querySelectorAll('.channel-item').forEach(el => el.classList.remove('active'));
      const channelEl = document.querySelector(`[data-testid="channel-${channelId}"]`);
      if (channelEl) {
        channelEl.classList.add('active');
      }
    }
  }

  sendMessage() {
    const messageInput = document.getElementById('message-input');
    if (!messageInput || !this.currentChannel) return;

    const content = messageInput.value.trim();
    if (!content) return;

    const currentUser = window.authManager?.currentUser;
    if (!currentUser) return;

    // Create message object
    const message = {
      id: Date.now() + Math.random(),
      content,
      author: currentUser,
      timestamp: new Date().toISOString(),
      channelId: this.currentChannel
    };

    // Add to current messages
    this.messages.push(message);
    
    // Save to localStorage
    localStorage.setItem(`voicecord_messages_${this.currentChannel}`, JSON.stringify(this.messages));
    
    // Add to UI
    this.addMessage(message, true);

    messageInput.value = '';
  }

  toggleMemberList() {
    const memberList = document.getElementById('user-list-sidebar');
    if (memberList) {
      memberList.classList.toggle('hidden');
    }
  }

  openSettings() {
    if (window.settingsManager) {
      window.settingsManager.open();
    }
  }

  showDirectMessages() {
    // Simplified direct messages view
    document.getElementById('current-server-name').textContent = 'Direct Messages';
    document.getElementById('current-channel-name').textContent = 'Friends';
    
    // Clear channels
    document.getElementById('text-channels').innerHTML = '<div class="channel-item">No direct messages</div>';
    document.getElementById('voice-channels').innerHTML = '';
  }

  createDemoServer() {
    const currentUser = window.authManager?.currentUser;
    if (!currentUser) return;

    const serverName = `Server ${this.servers.length + 1}`;
    const server = {
      id: Date.now() + Math.random(),
      name: serverName,
      description: 'A new server',
      ownerId: currentUser.id,
      createdAt: new Date().toISOString()
    };

    // Add to servers array
    this.servers.push(server);
    
    // Save to localStorage
    localStorage.setItem('voicecord_servers', JSON.stringify(this.servers));
    
    // Create default channels for this server
    const generalChannel = {
      id: Date.now() + Math.random() + 1,
      name: 'general',
      type: 'text',
      description: 'General discussion',
      serverId: server.id,
      createdAt: new Date().toISOString()
    };
    
    const voiceChannel = {
      id: Date.now() + Math.random() + 2,
      name: 'General',
      type: 'voice',
      description: 'General voice chat',
      serverId: server.id,
      createdAt: new Date().toISOString()
    };
    
    // Save channels
    const storedChannels = JSON.parse(localStorage.getItem('voicecord_channels') || '[]');
    storedChannels.push(generalChannel, voiceChannel);
    localStorage.setItem('voicecord_channels', JSON.stringify(storedChannels));
    
    showToast(`Server "${server.name}" created!`);
    
    // Reload servers
    this.loadServers();
  }
}

// Initialize UI manager
window.uiManager = new UIManager();