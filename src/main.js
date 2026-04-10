import * as THREE from 'three';

const PARTICLE_COUNT = 8000;
const SPACE_SIZE = 2000;
const MAX_SPEED = 5;
const MIN_BRIGHTNESS = 0.1;
const MAX_BRIGHTNESS = 1.0;
const BRIGHTNESS_DISTANCE = 100;

let scene, camera, renderer;
let particles, particleGeometry, particleMaterial;
let velocity = new THREE.Vector3(0, 0, -1);
let isDragging = false;
let previousMousePosition = { x: 0, y: 0 };
let euler = new THREE.Euler(0, 0, 0, 'YXZ');
let frameCount = 0;
let lastTime = performance.now();
let fpsElement;

function init() {
  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x000011);

  camera = new THREE.PerspectiveCamera(
    75,
    window.innerWidth / window.innerHeight,
    0.1,
    10000
  );
  camera.position.set(0, 0, 0);

  renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  document.body.appendChild(renderer.domElement);

  createParticles();
  setupEventListeners();
  
  fpsElement = document.getElementById('fps');
  
  animate();
}

function createParticles() {
  particleGeometry = new THREE.BufferGeometry();
  
  const positions = new Float32Array(PARTICLE_COUNT * 3);
  const colors = new Float32Array(PARTICLE_COUNT * 3);
  const sizes = new Float32Array(PARTICLE_COUNT);
  
  for (let i = 0; i < PARTICLE_COUNT; i++) {
    const i3 = i * 3;
    
    positions[i3] = (Math.random() - 0.5) * SPACE_SIZE;
    positions[i3 + 1] = (Math.random() - 0.5) * SPACE_SIZE;
    positions[i3 + 2] = (Math.random() - 0.5) * SPACE_SIZE;
    
    const colorChoice = Math.random();
    let r, g, b;
    
    if (colorChoice < 0.6) {
      r = 0.8 + Math.random() * 0.2;
      g = 0.8 + Math.random() * 0.2;
      b = 1.0;
    } else if (colorChoice < 0.8) {
      r = 1.0;
      g = 0.9 + Math.random() * 0.1;
      b = 0.7 + Math.random() * 0.3;
    } else {
      r = 0.7 + Math.random() * 0.3;
      g = 0.8 + Math.random() * 0.2;
      b = 1.0;
    }
    
    colors[i3] = r;
    colors[i3 + 1] = g;
    colors[i3 + 2] = b;
    
    sizes[i] = Math.random() * 3 + 1;
  }
  
  particleGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  particleGeometry.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
  particleGeometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  
  particleMaterial = new THREE.ShaderMaterial({
    uniforms: {
      uCameraPosition: { value: camera.position }
    },
    vertexShader: `
      attribute vec3 aColor;
      attribute float aSize;
      
      uniform vec3 uCameraPosition;
      
      varying vec3 vColor;
      varying float vDistance;
      
      void main() {
        vColor = aColor;
        
        vDistance = length(position - uCameraPosition);
        
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        
        gl_PointSize = aSize * (300.0 / -mvPosition.z);
        gl_PointSize = clamp(gl_PointSize, 1.0, 50.0);
        
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: `
      varying vec3 vColor;
      varying float vDistance;
      
      void main() {
        float dist = length(gl_PointCoord - vec2(0.5));
        if (dist > 0.5) discard;
        
        float brightness = 1.0 - smoothstep(20.0, 200.0, vDistance);
        brightness = clamp(brightness, 0.1, 1.0);
        
        float glow = 1.0 - dist * 2.0;
        glow = pow(glow, 1.5);
        
        vec3 finalColor = vColor * brightness * glow;
        
        gl_FragColor = vec4(finalColor, glow * brightness);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  
  particles = new THREE.Points(particleGeometry, particleMaterial);
  scene.add(particles);
}

function setupEventListeners() {
  document.addEventListener('mousedown', onMouseDown);
  document.addEventListener('mousemove', onMouseMove);
  document.addEventListener('mouseup', onMouseUp);
  document.addEventListener('wheel', onWheel);
  document.addEventListener('contextmenu', (e) => e.preventDefault());
  window.addEventListener('resize', onWindowResize);
}

function onMouseDown(event) {
  isDragging = true;
  previousMousePosition = {
    x: event.clientX,
    y: event.clientY
  };
}

function onMouseMove(event) {
  if (!isDragging) return;
  
  const deltaX = event.clientX - previousMousePosition.x;
  const deltaY = event.clientY - previousMousePosition.y;
  
  euler.setFromQuaternion(camera.quaternion);
  
  euler.y -= deltaX * 0.002;
  euler.x -= deltaY * 0.002;
  
  euler.x = Math.max(-Math.PI / 2, Math.min(Math.PI / 2, euler.x));
  
  camera.quaternion.setFromEuler(euler);
  
  previousMousePosition = {
    x: event.clientX,
    y: event.clientY
  };
}

function onMouseUp() {
  isDragging = false;
}

function onWheel(event) {
  const delta = event.deltaY > 0 ? -1 : 1;
  const speed = delta * MAX_SPEED;
  
  const direction = new THREE.Vector3(0, 0, -1);
  direction.applyQuaternion(camera.quaternion);
  
  camera.position.addScaledVector(direction, speed);
  
  wrapPosition();
}

function wrapPosition() {
  const halfSize = SPACE_SIZE / 2;
  
  if (camera.position.x > halfSize) camera.position.x -= SPACE_SIZE;
  if (camera.position.x < -halfSize) camera.position.x += SPACE_SIZE;
  if (camera.position.y > halfSize) camera.position.y -= SPACE_SIZE;
  if (camera.position.y < -halfSize) camera.position.y += SPACE_SIZE;
  if (camera.position.z > halfSize) camera.position.z -= SPACE_SIZE;
  if (camera.position.z < -halfSize) camera.position.z += SPACE_SIZE;
}

function onWindowResize() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
}

function updateFPS() {
  frameCount++;
  const currentTime = performance.now();
  
  if (currentTime - lastTime >= 1000) {
    const fps = Math.round(frameCount * 1000 / (currentTime - lastTime));
    fpsElement.textContent = `FPS: ${fps}`;
    frameCount = 0;
    lastTime = currentTime;
  }
}

function animate() {
  requestAnimationFrame(animate);
  
  particleMaterial.uniforms.uCameraPosition.value.copy(camera.position);
  
  updateFPS();
  
  renderer.render(scene, camera);
}

init();
