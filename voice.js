// WebRTC Voice Chat Module for VoiceCord
// Uses Trystero for WebTorrent-based peer signaling

class VoiceManager {
  constructor() {
    this.localStream = null;
    this.peers = new Map(); // Map of peer connections
    this.currentRoom = null;
    this.isJoined = false;
    this.isMuted = false;
    this.isDeafened = false;
    this.audioElements = new Map(); // Map of audio elements for each peer
    this.voiceActivityDetection = null;
    this.connectedPeers = new Set();
    this.localAudioTrack = null;
    
    // Configuration
    this.rtcConfig = {
      iceServers: [
        { urls: 'stun:stun.l.google.com:19302' },
        { urls: 'stun:stun1.l.google.com:19302' },
        { urls: 'stun:stun2.l.google.com:19302' }
      ]
    };

    this.init();
  }

  async init() {
    // Load saved voice state
    this.loadVoiceState();
    this.setupEventListeners();
    console.log('VoiceManager initialized');
  }

  setupEventListeners() {
    // Listen for channel changes to join/leave voice channels
    document.addEventListener('voiceChannelSelected', (event) => {
      this.joinVoiceChannel(event.detail.channelId);
    });

    document.addEventListener('voiceChannelLeft', () => {
      this.leaveVoiceChannel();
    });

    // Handle window close/refresh
    window.addEventListener('beforeunload', () => {
      this.cleanup();
    });
  }

  loadVoiceState() {
    // Load mute/deafen state from localStorage
    const savedState = localStorage.getItem('voicecord_voice_state');
    if (savedState) {
      const state = JSON.parse(savedState);
      this.isMuted = state.isMuted || false;
      this.isDeafened = state.isDeafened || false;
    }
    
    this.updateVoiceUI();
  }

  saveVoiceState() {
    localStorage.setItem('voicecord_voice_state', JSON.stringify({
      isMuted: this.isMuted,
      isDeafened: this.isDeafened
    }));
  }

  updateVoiceUI() {
    const muteBtn = document.getElementById('mute-btn');
    const deafenBtn = document.getElementById('deafen-btn');

    if (muteBtn) {
      const icon = muteBtn.querySelector('i');
      if (this.isMuted) {
        icon.className = 'fas fa-microphone-slash';
        muteBtn.classList.add('muted');
        muteBtn.title = 'Unmute';
      } else {
        icon.className = 'fas fa-microphone';
        muteBtn.classList.remove('muted');
        muteBtn.title = 'Mute';
      }
    }

    if (deafenBtn) {
      const icon = deafenBtn.querySelector('i');
      if (this.isDeafened) {
        icon.className = 'fas fa-volume-mute';
        deafenBtn.classList.add('deafened');
        deafenBtn.title = 'Undeafen';
      } else {
        icon.className = 'fas fa-headphones';
        deafenBtn.classList.remove('deafened');
        deafenBtn.title = 'Deafen';
      }
    }
  }

  async requestMicrophonePermission() {
    try {
      console.log('Requesting microphone access...');
      
      const constraints = {
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
          sampleRate: 48000,
          channelCount: 1
        },
        video: false
      };

      this.localStream = await navigator.mediaDevices.getUserMedia(constraints);
      this.localAudioTrack = this.localStream.getAudioTracks()[0];
      
      console.log('Microphone access granted');
      this.setupVoiceActivityDetection();
      
      return true;
    } catch (error) {
      console.error('Failed to get microphone access:', error);
      
      let message = 'Could not access microphone. ';
      if (error.name === 'NotAllowedError') {
        message += 'Please allow microphone access and try again.';
      } else if (error.name === 'NotFoundError') {
        message += 'No microphone found.';
      } else {
        message += 'Please check your audio settings.';
      }
      
      showToast(message, 'error');
      return false;
    }
  }

  setupVoiceActivityDetection() {
    if (!this.localStream) return;

    try {
      const audioContext = new (window.AudioContext || window.webkitAudioContext)();
      const analyser = audioContext.createAnalyser();
      const microphone = audioContext.createMediaStreamSource(this.localStream);
      
      analyser.fftSize = 512;
      analyser.minDecibels = -100;
      analyser.maxDecibels = -10;
      analyser.smoothingTimeConstant = 0.85;
      
      microphone.connect(analyser);
      
      const bufferLength = analyser.frequencyBinCount;
      const dataArray = new Uint8Array(bufferLength);

      let isSpeaking = false;
      const speakingThreshold = 30;
      let speakingTimeout = null;

      const checkVoiceActivity = () => {
        analyser.getByteFrequencyData(dataArray);
        
        let sum = 0;
        for (let i = 0; i < bufferLength; i++) {
          sum += dataArray[i];
        }
        const average = sum / bufferLength;

        if (average > speakingThreshold && !this.isMuted) {
          if (!isSpeaking) {
            isSpeaking = true;
            this.onStartSpeaking();
          }
          
          clearTimeout(speakingTimeout);
          speakingTimeout = setTimeout(() => {
            isSpeaking = false;
            this.onStopSpeaking();
          }, 1000);
        }

        if (this.voiceActivityDetection) {
          requestAnimationFrame(checkVoiceActivity);
        }
      };

      this.voiceActivityDetection = checkVoiceActivity;
      checkVoiceActivity();
      
    } catch (error) {
      console.warn('Voice activity detection setup failed:', error);
    }
  }

  onStartSpeaking() {
    const userPanel = document.querySelector('.user-panel');
    if (userPanel) {
      userPanel.classList.add('speaking');
    }
    
    // Notify peers about speaking state
    this.broadcastSpeakingState(true);
  }

  onStopSpeaking() {
    const userPanel = document.querySelector('.user-panel');
    if (userPanel) {
      userPanel.classList.remove('speaking');
    }
    
    // Notify peers about speaking state
    this.broadcastSpeakingState(false);
  }

  broadcastSpeakingState(isSpeaking) {
    if (!this.currentRoom) return;
    
    try {
      const message = {
        type: 'speaking',
        isSpeaking,
        userId: window.authManager?.currentUser?.id
      };
      
      // Send to all connected peers via Trystero
      if (this.currentRoom.sendMessage) {
        this.currentRoom.sendMessage(message);
      }
    } catch (error) {
      console.error('Failed to broadcast speaking state:', error);
    }
  }

  async joinVoiceChannel(channelId) {
    if (this.isJoined && this.currentChannelId === channelId) {
      return; // Already in this channel
    }

    // Leave current channel first
    if (this.isJoined) {
      await this.leaveVoiceChannel();
    }

    try {
      console.log('Joining voice channel:', channelId);
      
      // Request microphone access if not already granted
      if (!this.localStream) {
        const granted = await this.requestMicrophonePermission();
        if (!granted) {
          return;
        }
      }

      // Join Trystero room
      const roomId = `voicecord:voice:${channelId}`;
      this.currentRoom = window.trystero.joinRoom({ appId: 'voicecord' }, roomId);
      this.currentChannelId = channelId;
      this.isJoined = true;

      // Set up Trystero event handlers
      this.setupTrysteroHandlers();
      
      showToast(`Joined voice channel`);
      this.updateChannelUI(channelId, true);
      
    } catch (error) {
      console.error('Failed to join voice channel:', error);
      showToast('Failed to join voice channel', 'error');
    }
  }

  setupTrysteroHandlers() {
    if (!this.currentRoom) return;

    // Handle peer connections
    this.currentRoom.onPeerJoin = (peerId) => {
      console.log('Peer joined:', peerId);
      this.handlePeerJoin(peerId);
    };

    this.currentRoom.onPeerLeave = (peerId) => {
      console.log('Peer left:', peerId);
      this.handlePeerLeave(peerId);
    };

    // Set up data channels for signaling
    const [sendMessage, getMessage] = this.currentRoom.makeAction('message');
    const [sendOffer, getOffer] = this.currentRoom.makeAction('offer');
    const [sendAnswer, getAnswer] = this.currentRoom.makeAction('answer');
    const [sendIce, getIce] = this.currentRoom.makeAction('ice');

    this.currentRoom.sendMessage = sendMessage;
    
    // Handle WebRTC signaling
    getOffer((offer, peerId) => this.handleOffer(offer, peerId));
    getAnswer((answer, peerId) => this.handleAnswer(answer, peerId));
    getIce((iceCandidate, peerId) => this.handleIceCandidate(iceCandidate, peerId));
    
    // Handle other messages
    getMessage((message, peerId) => this.handleMessage(message, peerId));
    
    // Store signaling functions
    this.currentRoom.sendOffer = sendOffer;
    this.currentRoom.sendAnswer = sendAnswer;
    this.currentRoom.sendIce = sendIce;
  }

  async handlePeerJoin(peerId) {
    console.log('Setting up peer connection for:', peerId);
    
    try {
      const peerConnection = new RTCPeerConnection(this.rtcConfig);
      this.peers.set(peerId, peerConnection);
      
      // Add local stream to peer connection
      if (this.localStream) {
        this.localStream.getTracks().forEach(track => {
          peerConnection.addTrack(track, this.localStream);
        });
      }

      // Handle incoming stream
      peerConnection.ontrack = (event) => {
        this.handleIncomingStream(event, peerId);
      };

      // Handle ICE candidates
      peerConnection.onicecandidate = (event) => {
        if (event.candidate && this.currentRoom.sendIce) {
          this.currentRoom.sendIce(event.candidate, peerId);
        }
      };

      // Create and send offer
      const offer = await peerConnection.createOffer();
      await peerConnection.setLocalDescription(offer);
      
      if (this.currentRoom.sendOffer) {
        this.currentRoom.sendOffer(offer, peerId);
      }
      
      this.connectedPeers.add(peerId);
      this.updateVoiceChannelUI();
      
    } catch (error) {
      console.error('Error handling peer join:', error);
    }
  }

  async handleOffer(offer, peerId) {
    console.log('Received offer from:', peerId);
    
    try {
      let peerConnection = this.peers.get(peerId);
      
      if (!peerConnection) {
        peerConnection = new RTCPeerConnection(this.rtcConfig);
        this.peers.set(peerId, peerConnection);
        
        // Add local stream
        if (this.localStream) {
          this.localStream.getTracks().forEach(track => {
            peerConnection.addTrack(track, this.localStream);
          });
        }

        // Handle incoming stream
        peerConnection.ontrack = (event) => {
          this.handleIncomingStream(event, peerId);
        };

        // Handle ICE candidates
        peerConnection.onicecandidate = (event) => {
          if (event.candidate && this.currentRoom.sendIce) {
            this.currentRoom.sendIce(event.candidate, peerId);
          }
        };
      }

      await peerConnection.setRemoteDescription(offer);
      const answer = await peerConnection.createAnswer();
      await peerConnection.setLocalDescription(answer);
      
      if (this.currentRoom.sendAnswer) {
        this.currentRoom.sendAnswer(answer, peerId);
      }
      
    } catch (error) {
      console.error('Error handling offer:', error);
    }
  }

  async handleAnswer(answer, peerId) {
    console.log('Received answer from:', peerId);
    
    try {
      const peerConnection = this.peers.get(peerId);
      if (peerConnection) {
        await peerConnection.setRemoteDescription(answer);
      }
    } catch (error) {
      console.error('Error handling answer:', error);
    }
  }

  async handleIceCandidate(iceCandidate, peerId) {
    try {
      const peerConnection = this.peers.get(peerId);
      if (peerConnection && peerConnection.remoteDescription) {
        await peerConnection.addIceCandidate(iceCandidate);
      }
    } catch (error) {
      console.error('Error handling ICE candidate:', error);
    }
  }

  handleIncomingStream(event, peerId) {
    console.log('Received stream from peer:', peerId);
    
    const [remoteStream] = event.streams;
    if (!remoteStream) return;

    // Create or update audio element for this peer
    let audioElement = this.audioElements.get(peerId);
    if (!audioElement) {
      audioElement = document.createElement('audio');
      audioElement.autoplay = true;
      audioElement.controls = false;
      audioElement.volume = this.isDeafened ? 0 : 1;
      audioElement.setAttribute('data-peer-id', peerId);
      
      // Add to DOM (hidden)
      audioElement.style.display = 'none';
      document.body.appendChild(audioElement);
      
      this.audioElements.set(peerId, audioElement);
    }

    audioElement.srcObject = remoteStream;
  }

  handlePeerLeave(peerId) {
    console.log('Handling peer leave:', peerId);
    
    // Close peer connection
    const peerConnection = this.peers.get(peerId);
    if (peerConnection) {
      peerConnection.close();
      this.peers.delete(peerId);
    }

    // Remove audio element
    const audioElement = this.audioElements.get(peerId);
    if (audioElement) {
      audioElement.remove();
      this.audioElements.delete(peerId);
    }

    this.connectedPeers.delete(peerId);
    this.updateVoiceChannelUI();
  }

  handleMessage(message, peerId) {
    if (message.type === 'speaking') {
      this.handleSpeakingState(message, peerId);
    }
  }

  handleSpeakingState(message, peerId) {
    // Find user element and add/remove speaking indicator
    const userElement = document.querySelector(`[data-peer-id="${peerId}"]`);
    if (userElement) {
      if (message.isSpeaking) {
        userElement.classList.add('speaking');
      } else {
        userElement.classList.remove('speaking');
      }
    }
  }

  async leaveVoiceChannel() {
    if (!this.isJoined) return;

    console.log('Leaving voice channel');

    // Close all peer connections
    this.peers.forEach((peerConnection) => {
      peerConnection.close();
    });
    this.peers.clear();

    // Remove all audio elements
    this.audioElements.forEach((audioElement) => {
      audioElement.remove();
    });
    this.audioElements.clear();

    // Leave Trystero room
    if (this.currentRoom && this.currentRoom.leave) {
      this.currentRoom.leave();
    }

    this.currentRoom = null;
    this.currentChannelId = null;
    this.isJoined = false;
    this.connectedPeers.clear();

    this.updateVoiceChannelUI();
    showToast('Left voice channel');
  }

  toggleMute() {
    this.isMuted = !this.isMuted;
    
    if (this.localAudioTrack) {
      this.localAudioTrack.enabled = !this.isMuted;
    }
    
    this.saveVoiceState();
    this.updateVoiceUI();
    
    const status = this.isMuted ? 'muted' : 'unmuted';
    showToast(`Microphone ${status}`);
  }

  toggleDeafen() {
    this.isDeafened = !this.isDeafened;
    
    // Update all audio element volumes
    this.audioElements.forEach((audioElement) => {
      audioElement.volume = this.isDeafened ? 0 : 1;
    });
    
    this.saveVoiceState();
    this.updateVoiceUI();
    
    const status = this.isDeafened ? 'deafened' : 'undeafened';
    showToast(`Audio ${status}`);
  }

  updateChannelUI(channelId, joined) {
    // Update voice channel visual state
    const channelEl = document.querySelector(`[data-testid="channel-${channelId}"]`);
    if (channelEl) {
      if (joined) {
        channelEl.classList.add('voice-connected');
      } else {
        channelEl.classList.remove('voice-connected');
      }
    }
  }

  updateVoiceChannelUI() {
    // Update member count in voice channel
    const memberCount = this.connectedPeers.size + (this.isJoined ? 1 : 0);
    
    if (this.currentChannelId) {
      const channelEl = document.querySelector(`[data-testid="channel-${this.currentChannelId}"]`);
      if (channelEl) {
        let memberCountEl = channelEl.querySelector('.voice-member-count');
        if (!memberCountEl) {
          memberCountEl = document.createElement('span');
          memberCountEl.className = 'voice-member-count';
          channelEl.appendChild(memberCountEl);
        }
        
        memberCountEl.textContent = memberCount > 0 ? ` (${memberCount})` : '';
      }
    }
  }

  cleanup() {
    console.log('Cleaning up voice manager');
    
    if (this.voiceActivityDetection) {
      this.voiceActivityDetection = null;
    }
    
    this.leaveVoiceChannel();
    
    if (this.localStream) {
      this.localStream.getTracks().forEach(track => track.stop());
      this.localStream = null;
    }
  }
}

// Global voice manager instance
window.voiceManager = null;

// Initialize when DOM is ready and auth is complete
function initVoiceManager() {
  if (window.authManager?.isAuthenticated && !window.voiceManager) {
    window.voiceManager = new VoiceManager();
    console.log('Voice manager initialized');
  }
}

// Initialize after a short delay to ensure other managers are ready
setTimeout(() => {
  initVoiceManager();
  
  // Also try to initialize when auth completes
  if (window.authManager) {
    const originalOnAuthSuccess = window.authManager.onAuthSuccess || (() => {});
    window.authManager.onAuthSuccess = function(...args) {
      originalOnAuthSuccess.apply(this, args);
      initVoiceManager();
    };
  }
}, 2000);