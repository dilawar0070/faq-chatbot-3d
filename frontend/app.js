// --- STATE MANAGEMENT ---
const STATES = {
  IDLE: 'IDLE_LISTEN',
  THINKING: 'THINK_CALIBRATING',
  TALKING: 'SYNTH_TRANSMITTING',
  ERROR: 'MATRIX_ERROR_UNKNOWN'
};

let currentState = STATES.IDLE;
let stateTimer = null;
let currentSimilarity = 0;
let soundSystem = null;
let allFAQs = [];

// --- DYNAMIC DIAGNOSTICS ---
let currentTemp = 34.2;

// --- DOM ELEMENTS ---
const chatForm = document.getElementById('chat-form');
const chatInput = document.getElementById('chat-input');
const chatMessages = document.getElementById('chat-messages-container');
const typingIndicator = document.getElementById('typing-indicator');
const faqSuggestions = document.getElementById('faq-suggestions');
const categoryFilterList = document.getElementById('category-filter-list');

// Diagnostic UI Elements
const diagSimilarityProgress = document.getElementById('similarity-progress');
const diagSimilarityText = document.getElementById('similarity-text');
const diagTempText = document.getElementById('temp-value');
const diagStateLabel = document.getElementById('state-label');
const diagStateDot = document.getElementById('state-dot');

// Audio Modal Elements
const audioModal = document.getElementById('audio-consent-modal');
const enableAudioBtn = document.getElementById('enable-audio-btn');
const disableAudioBtn = document.getElementById('disable-audio-btn');
const soundToggleBtn = document.getElementById('sound-toggle-btn');
const soundIcon = document.getElementById('sound-icon');

// --- SOUND SYNTHESIS SYSTEM ---
class CyberSoundSystem {
  constructor() {
    this.ctx = null;
    this.enabled = false;
  }

  init() {
    if (this.ctx) return;
    try {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      this.enabled = true;
      this.playStartupHum();
      updateAudioButtonUI(true);
    } catch (e) {
      console.warn("Web Audio API not supported in this browser.", e);
    }
  }

  toggle() {
    if (!this.ctx) {
      this.init();
      return;
    }
    this.enabled = !this.enabled;
    updateAudioButtonUI(this.enabled);
    if (this.enabled) {
      this.ctx.resume();
      this.playBeep();
    }
  }

  playStartupHum() {
    if (!this.enabled || !this.ctx) return;
    this.ctx.resume();
    // Soft startup sweep
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(80, now);
    osc.frequency.exponentialRampToValueAtTime(180, now + 0.6);
    gain.gain.setValueAtTime(0.04, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.6);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start();
    osc.stop(now + 0.6);
  }

  playBeep() {
    if (!this.enabled || !this.ctx) return;
    this.ctx.resume();
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1200, now);
    gain.gain.setValueAtTime(0.03, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.08);
    
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start();
    osc.stop(now + 0.08);
  }

  playTransmit() {
    if (!this.enabled || !this.ctx) return;
    this.ctx.resume();
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(300, now);
    osc.frequency.exponentialRampToValueAtTime(1000, now + 0.2);
    
    gain.gain.setValueAtTime(0.02, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.25);
    
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start();
    osc.stop(now + 0.25);
  }

  playSuccess() {
    if (!this.enabled || !this.ctx) return;
    this.ctx.resume();
    const now = this.ctx.currentTime;
    
    // Quick double chime
    const o1 = this.ctx.createOscillator();
    const o2 = this.ctx.createOscillator();
    const g1 = this.ctx.createGain();
    const g2 = this.ctx.createGain();
    
    o1.type = 'sine';
    o1.frequency.setValueAtTime(650, now);
    g1.gain.setValueAtTime(0.03, now);
    g1.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);
    o1.connect(g1);
    g1.connect(this.ctx.destination);
    
    o2.type = 'sine';
    o2.frequency.setValueAtTime(950, now + 0.08);
    g2.gain.setValueAtTime(0.03, now + 0.08);
    g2.gain.exponentialRampToValueAtTime(0.0001, now + 0.25);
    o2.connect(g2);
    g2.connect(this.ctx.destination);
    
    o1.start();
    o1.stop(now + 0.15);
    o2.start(now + 0.08);
    o2.stop(now + 0.3);
  }

  playFailure() {
    if (!this.enabled || !this.ctx) return;
    this.ctx.resume();
    const now = this.ctx.currentTime;
    
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.linearRampToValueAtTime(110, now + 0.35);
    
    gain.gain.setValueAtTime(0.06, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.35);
    
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start();
    osc.stop(now + 0.35);
  }
}

// Sound system instantiation
soundSystem = new CyberSoundSystem();

// Show sound consent modal after first interaction
setTimeout(() => {
  audioModal.classList.remove('hidden');
}, 1000);

enableAudioBtn.addEventListener('click', () => {
  soundSystem.init();
  audioModal.classList.add('hidden');
});

disableAudioBtn.addEventListener('click', () => {
  audioModal.classList.add('hidden');
});

soundToggleBtn.addEventListener('click', () => {
  soundSystem.toggle();
});

function updateAudioButtonUI(enabled) {
  if (enabled) {
    soundIcon.className = 'fa-solid fa-volume-high text-cyan';
    soundToggleBtn.querySelector('span').textContent = 'AUDIO FX: ON';
    soundToggleBtn.classList.add('active');
  } else {
    soundIcon.className = 'fa-solid fa-volume-xmark';
    soundToggleBtn.querySelector('span').textContent = 'AUDIO FX: OFF';
    soundToggleBtn.classList.remove('active');
  }
}

// --- THREE.JS 3D ENVIRONMENT SETUP ---
const container = document.getElementById('canvas-container');
const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x030712, 0.035);

// Camera Setup
const camera = new THREE.PerspectiveCamera(45, container.clientWidth / container.clientHeight, 0.1, 100);
camera.position.set(0, 0, 8.5);

// Renderer Setup
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
renderer.setSize(container.clientWidth, container.clientHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.setClearColor(scene.fog.color);
container.appendChild(renderer.domElement);

// OrbitControls (allows rotation and zoom)
const controls = new THREE.OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.05;
controls.maxDistance = 15;
controls.minDistance = 4;
controls.maxPolarAngle = Math.PI / 2 + 0.1; // Don't orbit fully underneath grid

// Lighting
const ambientLight = new THREE.AmbientLight(0x0b112c, 1.2);
scene.add(ambientLight);

// Cool Dual Studio Lighting (Neon highlights)
const dirLightCyan = new THREE.DirectionalLight(0x00f3ff, 2.5);
dirLightCyan.position.set(5, 5, 5);
dirLightCyan.castShadow = true;
dirLightCyan.shadow.mapSize.width = 1024;
dirLightCyan.shadow.mapSize.height = 1024;
scene.add(dirLightCyan);

const dirLightMagenta = new THREE.DirectionalLight(0xff00bb, 1.8);
dirLightMagenta.position.set(-5, 5, -5);
scene.add(dirLightMagenta);

const pointLightEye = new THREE.PointLight(0x00f3ff, 1.5, 5);
pointLightEye.position.set(0, 0, 1.3);

// Starfield Particle Background
const starGeo = new THREE.BufferGeometry();
const starCount = 600;
const starPositions = new Float32Array(starCount * 3);

for (let i = 0; i < starCount * 3; i += 3) {
  starPositions[i] = (Math.random() - 0.5) * 40;
  starPositions[i + 1] = (Math.random() - 0.5) * 30;
  starPositions[i + 2] = (Math.random() - 0.5) * 40;
}

starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
const starMat = new THREE.PointsMaterial({
  color: 0x00f3ff,
  size: 0.08,
  transparent: true,
  opacity: 0.6,
  blending: THREE.AdditiveBlending
});
const starField = new THREE.Points(starGeo, starMat);
scene.add(starField);

// Grid beneath drone
const gridHelper = new THREE.GridHelper(24, 28, 0x00f3ff, 0x111d3a);
gridHelper.position.y = -3.2;
scene.add(gridHelper);

// --- CONSTRUCT DRONE MESH ---
const droneGroup = new THREE.Group();
scene.add(droneGroup);

// Materials Setup (Metallic / Sci-fi paint)
const carbonMaterial = new THREE.MeshStandardMaterial({
  color: 0x111625,
  metalness: 0.95,
  roughness: 0.1,
  emissive: 0x000411
});

const trimMaterial = new THREE.MeshStandardMaterial({
  color: 0x3b82f6,
  metalness: 0.8,
  roughness: 0.2
});

const emissiveMaterial = new THREE.MeshStandardMaterial({
  color: 0x000000,
  emissive: 0x00f3ff,
  emissiveIntensity: 2.0,
  roughness: 0.1
});

// 1. Drone Head Core (Sphere)
const headGeo = new THREE.SphereGeometry(1.2, 32, 32);
const headMesh = new THREE.Mesh(headGeo, carbonMaterial);
headMesh.castShadow = true;
headMesh.receiveShadow = true;
droneGroup.add(headMesh);

// 2. Eye visors / plates
const visorGeo = new THREE.TorusGeometry(0.5, 0.08, 16, 100);
const visor = new THREE.Mesh(visorGeo, trimMaterial);
visor.position.set(0, 0, 1.1);
droneGroup.add(visor);

// 3. Glowing Eye Lens
const eyeGeo = new THREE.SphereGeometry(0.35, 32, 32);
const eyeMesh = new THREE.Mesh(eyeGeo, emissiveMaterial);
eyeMesh.position.set(0, 0, 1.2);
droneGroup.add(eyeMesh);
eyeMesh.add(pointLightEye); // attach eye glow light

// 4. Side sensor ear pods
const earGroup = new THREE.Group();
const earGeo = new THREE.SphereGeometry(0.35, 16, 16);
const leftEar = new THREE.Mesh(earGeo, carbonMaterial);
leftEar.position.set(-1.6, 0.1, 0);
const rightEar = leftEar.clone();
rightEar.position.set(1.6, 0.1, 0);

// Connectors to pods
const connectorGeo = new THREE.CylinderGeometry(0.06, 0.06, 1.3);
connectorGeo.rotateZ(Math.PI / 2);
const connector = new THREE.Mesh(connectorGeo, trimMaterial);
connector.position.set(0, 0.1, 0);

earGroup.add(leftEar);
earGroup.add(rightEar);
earGroup.add(connector);
droneGroup.add(earGroup);

// 5. Orbiting Rings
const ringGroup = new THREE.Group();

const ring1Geo = new THREE.TorusGeometry(2.0, 0.06, 12, 100);
const ring1 = new THREE.Mesh(ring1Geo, trimMaterial);
ring1.rotation.x = Math.PI / 2;
ringGroup.add(ring1);

const ring2Geo = new THREE.TorusGeometry(2.3, 0.04, 12, 100);
const ring2 = new THREE.Mesh(ring2Geo, carbonMaterial);
ring2.rotation.y = Math.PI / 4;
ringGroup.add(ring2);

droneGroup.add(ringGroup);

// 6. Holographic Projection Light Beam
const beamGeo = new THREE.ConeGeometry(1.6, 3.2, 32, 1, true);
beamGeo.translate(0, -1.6, 0); // translate down to pivot from bottom of drone
const beamMaterial = new THREE.MeshBasicMaterial({
  color: 0x00f3ff,
  transparent: true,
  opacity: 0.12,
  side: THREE.DoubleSide,
  blending: THREE.AdditiveBlending,
  wireframe: false
});
const beamMesh = new THREE.Mesh(beamGeo, beamMaterial);
beamMesh.position.set(0, -0.6, 0);
droneGroup.add(beamMesh);

// Projector ring emitter at base of drone head
const emitterGeo = new THREE.CylinderGeometry(0.4, 0.5, 0.15, 32);
const emitter = new THREE.Mesh(emitterGeo, trimMaterial);
emitter.position.set(0, -1.1, 0);
droneGroup.add(emitter);

// --- MOUSE TRACKING MATRIX ---
const mouse = { x: 0, y: 0 };
const targetRotation = { x: 0, y: 0 };

window.addEventListener('mousemove', (e) => {
  // Normalize coordinates
  mouse.x = (e.clientX / window.innerWidth) * 2 - 1;
  mouse.y = -(e.clientY / window.innerHeight) * 2 + 1;
});

// --- ANIMATION LOOP ---
const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);

  const time = clock.getElapsedTime();
  
  // 1. Hover Bobbing motion based on State
  let bobSpeed = 2.0;
  let bobHeight = 0.15;
  let speakWobble = 0;
  
  if (currentState === STATES.THINKING) {
    bobSpeed = 4.0;
    bobHeight = 0.08;
  } else if (currentState === STATES.TALKING) {
    bobSpeed = 5.0;
    bobHeight = 0.22;
    speakWobble = Math.sin(time * 15.0) * 0.04; // Nodding effect
  } else if (currentState === STATES.ERROR) {
    bobSpeed = 1.0;
    bobHeight = 0.05;
  }
  
  droneGroup.position.y = Math.sin(time * bobSpeed) * bobHeight;
  
  // 2. Head tilting tracking mouse cursor
  if (currentState !== STATES.ERROR) {
    targetRotation.y = mouse.x * 0.4;
    targetRotation.x = -mouse.y * 0.3 + speakWobble;
    
    // Smooth interpolation (lerp)
    droneGroup.rotation.y += (targetRotation.y - droneGroup.rotation.y) * 0.05;
    droneGroup.rotation.x += (targetRotation.x - droneGroup.rotation.x) * 0.05;
  } else {
    // Error state shaking (matrix desync)
    droneGroup.rotation.y = Math.sin(time * 35.0) * 0.08;
    droneGroup.rotation.x += (-0.12 - droneGroup.rotation.x) * 0.15; // tilt back in surprise
  }
  
  // 3. Emitter light & beam pulse
  let beamPulse = 1.0;
  if (currentState === STATES.THINKING) {
    beamPulse = Math.sin(time * 25.0) > 0 ? 1.5 : 0.2; // flickering beam
  } else {
    beamPulse = 1.0 + Math.sin(time * 6.0) * 0.2;
  }
  beamMaterial.opacity = 0.08 * beamPulse;
  
  // 4. Ring rotations based on State
  let ringSpeed1 = 0.4;
  let ringSpeed2 = -0.6;
  if (currentState === STATES.THINKING) {
    ringSpeed1 = 2.5;
    ringSpeed2 = -3.2;
  } else if (currentState === STATES.TALKING) {
    ringSpeed1 = 0.8;
    ringSpeed2 = -1.0;
  } else if (currentState === STATES.ERROR) {
    ringSpeed1 = 0.05;
    ringSpeed2 = -0.08;
  }
  
  ring1.rotation.x += ringSpeed1 * 0.02;
  ring2.rotation.y += ringSpeed2 * 0.02;
  
  // 5. Starfield slow rotation
  starField.rotation.y = time * 0.015;
  
  // 6. Dynamic Diagnostics Updates
  updateDiagnostics(time);

  // Update OrbitControls
  controls.update();

  renderer.render(scene, camera);
}

// Window resizing
window.addEventListener('resize', () => {
  const width = container.clientWidth;
  const height = container.clientHeight;
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  renderer.setSize(width, height);
});

// Initialize animation
animate();

// --- STATE ACTIONS ---
function transitionDroneState(state) {
  currentState = state;
  
  // Update state labels in UI
  diagStateLabel.textContent = state;
  diagStateDot.className = 'state-dot';
  
  if (stateTimer) {
    clearTimeout(stateTimer);
    stateTimer = null;
  }

  // Adjust properties depending on status
  switch(state) {
    case STATES.IDLE:
      emissiveMaterial.emissive.setHex(0x00f3ff);
      beamMaterial.color.setHex(0x00f3ff);
      pointLightEye.color.setHex(0x00f3ff);
      diagStateDot.classList.add('blue');
      break;
      
    case STATES.THINKING:
      emissiveMaterial.emissive.setHex(0xffaa00);
      beamMaterial.color.setHex(0xffaa00);
      pointLightEye.color.setHex(0xffaa00);
      diagStateDot.classList.add('yellow');
      break;
      
    case STATES.TALKING:
      emissiveMaterial.emissive.setHex(0x39ff14);
      beamMaterial.color.setHex(0x39ff14);
      pointLightEye.color.setHex(0x39ff14);
      diagStateDot.classList.add('green');
      
      // Auto-revert back to idle after speaking timer (4.5s)
      stateTimer = setTimeout(() => {
        transitionDroneState(STATES.IDLE);
      }, 4500);
      break;
      
    case STATES.ERROR:
      emissiveMaterial.emissive.setHex(0xff0055);
      beamMaterial.color.setHex(0xff0055);
      pointLightEye.color.setHex(0xff0055);
      diagStateDot.classList.add('red');
      
      // Auto-revert back to idle after errors shake out (3s)
      stateTimer = setTimeout(() => {
        transitionDroneState(STATES.IDLE);
      }, 3000);
      break;
  }
}

// --- DIAGNOSTIC HELPERS ---
function updateDiagnostics(time) {
  // Fluctuate temp slightly
  const baseTemp = 34.2;
  let modifier = Math.sin(time * 0.5) * 0.4;
  if (currentState === STATES.THINKING) {
    modifier += 1.8; // runs hotter during computation
  } else if (currentState === STATES.TALKING) {
    modifier += 0.8;
  }
  currentTemp = baseTemp + modifier;
  diagTempText.textContent = `${currentTemp.toFixed(1)} °C`;
  
  // Smoothly update similarity diagnostics progress bar
  let targetProgress = currentSimilarity * 100;
  let currentProgress = parseFloat(diagSimilarityProgress.style.width) || 0;
  
  if (Math.abs(currentProgress - targetProgress) > 0.1) {
    let newProgress = currentProgress + (targetProgress - currentProgress) * 0.1;
    diagSimilarityProgress.style.width = `${newProgress}%`;
    
    // Change color based on success
    if (newProgress >= 25.0) {
      diagSimilarityProgress.style.backgroundColor = '#39ff14';
      diagSimilarityProgress.style.boxShadow = '0 0 10px rgba(57, 255, 20, 0.6)';
    } else {
      diagSimilarityProgress.style.backgroundColor = '#ff0055';
      diagSimilarityProgress.style.boxShadow = '0 0 10px rgba(255, 0, 85, 0.6)';
    }
  }
}

// --- CHAT SYSTEM LOGIC ---

function appendMessage(sender, text, meta) {
  const messageDiv = document.createElement('div');
  messageDiv.className = `message-wrapper ${sender}`;
  
  const icon = sender === 'user' ? 'fa-solid fa-user' : 'fa-solid fa-robot';
  
  messageDiv.innerHTML = `
    <div class="avatar"><i class="${icon}"></i></div>
    <div class="message-bubble">
      <div class="message-meta">${meta}</div>
      <p>${text}</p>
    </div>
  `;
  
  chatMessages.appendChild(messageDiv);
  
  // Scroll chat to bottom
  chatMessages.scrollTop = chatMessages.scrollHeight;
}

async function handleUserSubmit(e) {
  if (e) e.preventDefault();
  
  const queryText = chatInput.value.trim();
  if (!queryText) return;
  
  // Clear input
  chatInput.value = '';
  
  // Play sound
  soundSystem.playTransmit();
  
  // Print user message
  appendMessage('user', queryText, 'OPERATOR // TIMELINE_USER');
  
  // State: Thinking
  transitionDroneState(STATES.THINKING);
  typingIndicator.classList.remove('hidden');
  chatMessages.scrollTop = chatMessages.scrollHeight;
  
  // Add an artificial small latency (800ms) to allow the thinking animation to shine!
  setTimeout(async () => {
    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ message: queryText, threshold: 0.25 })
      });
      
      const data = await response.json();
      
      // Hide typing
      typingIndicator.classList.add('hidden');
      
      // Process result
      if (data.matched) {
        soundSystem.playSuccess();
        transitionDroneState(STATES.TALKING);
        
        currentSimilarity = data.score;
        diagSimilarityText.textContent = `${(data.score * 100).toFixed(1)}%`;
        
        appendMessage('assistant', data.answer, `ASSISTANT // ${data.category.toUpperCase()}_DB`);
      } else {
        soundSystem.playFailure();
        transitionDroneState(STATES.ERROR);
        
        currentSimilarity = data.score;
        diagSimilarityText.textContent = `${(data.score * 100).toFixed(1)}%`;
        
        appendMessage('assistant', data.answer, 'ASSISTANT // NULL_MATCH_FALLBACK');
      }
      
    } catch (err) {
      console.error(err);
      typingIndicator.classList.add('hidden');
      soundSystem.playFailure();
      transitionDroneState(STATES.ERROR);
      appendMessage('assistant', 'Transmission failed. Sub-space connection dropped. Please check server status.', 'SYSTEM // CORRUPT_LINK');
    }
  }, 1000);
}

chatForm.addEventListener('submit', handleUserSubmit);

// Click suggestion card
function submitSuggestion(questionText) {
  chatInput.value = questionText;
  handleUserSubmit();
}

// --- LOAD SUGGESTIONS ON STARTUP ---
async function loadFAQDatabase() {
  try {
    const response = await fetch('/api/faqs');
    allFAQs = await response.json();
    populateSuggestions('All');
  } catch (err) {
    console.error("Could not fetch FAQ list", err);
    faqSuggestions.innerHTML = '<div class="carousel-loading text-red">Failed to sync timeline database.</div>';
  }
}

function populateSuggestions(category) {
  faqSuggestions.innerHTML = '';
  
  const filtered = category === 'All' 
    ? allFAQs 
    : allFAQs.filter(faq => faq.category === category);
    
  if (filtered.length === 0) {
    faqSuggestions.innerHTML = '<div class="carousel-loading text-gray">No items found for this sub-matrix.</div>';
    return;
  }
  
  filtered.forEach(faq => {
    const card = document.createElement('div');
    card.className = 'faq-suggestion-card';
    card.textContent = faq.question;
    card.addEventListener('click', () => {
      soundSystem.playBeep();
      submitSuggestion(faq.question);
    });
    faqSuggestions.appendChild(card);
  });
}

// Category filter buttons
categoryFilterList.addEventListener('click', (e) => {
  const btn = e.target.closest('.category-tag');
  if (!btn) return;
  
  soundSystem.playBeep();
  
  // Update UI active state
  document.querySelectorAll('.category-tag').forEach(tag => tag.classList.remove('active'));
  btn.classList.add('active');
  
  // Filter list
  const category = btn.dataset.category;
  populateSuggestions(category);
});

// Run load on start
loadFAQDatabase();
