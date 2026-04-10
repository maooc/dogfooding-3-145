import * as THREE from 'three';

const PARTICLE_COUNT = 8000;
const FIELD_SIZE = 2000;
const NEAR_DISTANCE = 50;
const FAR_DISTANCE = 500;
const MOVE_SPEED = 2;

let scene, camera, renderer;
let particles, particleGeometry, particleMaterial;
let particlePositions, particleColors, particleSizes, particleOpacities;
let cameraVelocity = new THREE.Vector3();
let isDragging = false;
let previousMousePosition = { x: 0, y: 0 };
let cameraRotation = { x: 0, y: 0 };
let lastTime = performance.now();
let frameCount = 0;

const canvasContainer = document.getElementById('canvas-container');
const fpsElement = document.getElementById('fps');

function init() {
  scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x000000, 0.0005);

  camera = new THREE.PerspectiveCamera(
    75,
    window.innerWidth / window.innerHeight,
    0.1,
    3000
  );
  camera.position.set(0, 0, 0);

  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setClearColor(0x000000, 1);
  canvasContainer.appendChild(renderer.domElement);

  createParticles();
  setupEventListeners();
  animate();
}

function createParticles() {
  particleGeometry = new THREE.BufferGeometry();
  particlePositions = new Float32Array(PARTICLE_COUNT * 3);
  particleColors = new Float32Array(PARTICLE_COUNT * 3);
  particleSizes = new Float32Array(PARTICLE_COUNT);
  particleOpacities = new Float32Array(PARTICLE_COUNT);

  const colorPalette = [
    new THREE.Color(0xffffff),
    new THREE.Color(0xadd8e6),
    new THREE.Color(0xffd700),
    new THREE.Color(0xffa500),
    new THREE.Color(0x87ceeb),
    new THREE.Color(0xffc0cb),
    new THREE.Color(0xe6e6fa)
  ];

  for (let i = 0; i < PARTICLE_COUNT; i++) {
    const i3 = i * 3;
    
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    const radius = Math.cbrt(Math.random()) * FIELD_SIZE;
    
    particlePositions[i3] = radius * Math.sin(phi) * Math.cos(theta);
    particlePositions[i3 + 1] = radius * Math.sin(phi) * Math.sin(theta);
    particlePositions[i3 + 2] = radius * Math.cos(phi);

    const color = colorPalette[Math.floor(Math.random() * colorPalette.length)];
    particleColors[i3] = color.r;
    particleColors[i3 + 1] = color.g;
    particleColors[i3 + 2] = color.b;

    particleSizes[i] = Math.random() * 3 + 1;
    particleOpacities[i] = Math.random() * 0.5 + 0.3;
  }

  particleGeometry.setAttribute('position', new THREE.BufferAttribute(particlePositions, 3));
  particleGeometry.setAttribute('particleColor', new THREE.BufferAttribute(particleColors, 3));
  particleGeometry.setAttribute('size', new THREE.BufferAttribute(particleSizes, 1));

  const vertexShader = `
    attribute float size;
    attribute vec3 particleColor;
    varying vec3 vColor;
    varying float vRealDistance;
    
    void main() {
      vColor = particleColor;
      vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
      // 计算真实欧几里得距离（不是深度）
      vRealDistance = length(mvPosition.xyz);
      gl_PointSize = size * (300.0 / -mvPosition.z);
      gl_Position = projectionMatrix * mvPosition;
    }
  `;

  const fragmentShader = `
    varying vec3 vColor;
    varying float vRealDistance;
    
    void main() {
      float dist = length(gl_PointCoord - vec2(0.5));
      if (dist > 0.5) discard;
      
      float alpha = 1.0 - smoothstep(0.0, 0.5, dist);
      
      // 使用真实距离计算亮度
      float brightness = 1.0 - smoothstep(${NEAR_DISTANCE.toFixed(1)}, ${FAR_DISTANCE.toFixed(1)}, vRealDistance);
      brightness = mix(0.1, 1.0, brightness);
      
      gl_FragColor = vec4(vColor * brightness, alpha);
    }
  `;

  particleMaterial = new THREE.ShaderMaterial({
    vertexShader,
    fragmentShader,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    vertexColors: true
  });

  particles = new THREE.Points(particleGeometry, particleMaterial);
  scene.add(particles);
}

function setupEventListeners() {
  window.addEventListener('resize', onWindowResize, { passive: true });
  
  document.addEventListener('mousedown', onMouseDown, { passive: true });
  document.addEventListener('mousemove', onMouseMove, { passive: true });
  document.addEventListener('mouseup', onMouseUp, { passive: true });
  
  document.addEventListener('wheel', onWheel, { passive: true });
  
  document.addEventListener('touchstart', onTouchStart, { passive: true });
  document.addEventListener('touchmove', onTouchMove, { passive: true });
  document.addEventListener('touchend', onTouchEnd, { passive: true });
}

function onWindowResize() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
}

function onMouseDown(event) {
  isDragging = true;
  previousMousePosition = { x: event.clientX, y: event.clientY };
}

function onMouseMove(event) {
  if (!isDragging) return;
  
  const deltaX = event.clientX - previousMousePosition.x;
  const deltaY = event.clientY - previousMousePosition.y;
  
  cameraRotation.y -= deltaX * 0.002;
  cameraRotation.x -= deltaY * 0.002;
  
  cameraRotation.x = Math.max(-Math.PI / 2, Math.min(Math.PI / 2, cameraRotation.x));
  
  previousMousePosition = { x: event.clientX, y: event.clientY };
}

function onMouseUp() {
  isDragging = false;
}

function onWheel(event) {
  const direction = new THREE.Vector3();
  camera.getWorldDirection(direction);
  
  const moveDistance = event.deltaY * 0.01 * MOVE_SPEED;
  cameraVelocity.add(direction.multiplyScalar(moveDistance));
}

function onTouchStart(event) {
  if (event.touches.length === 1) {
    isDragging = true;
    previousMousePosition = { 
      x: event.touches[0].clientX, 
      y: event.touches[0].clientY 
    };
  }
}

function onTouchMove(event) {
  if (!isDragging || event.touches.length !== 1) return;
  
  const deltaX = event.touches[0].clientX - previousMousePosition.x;
  const deltaY = event.touches[0].clientY - previousMousePosition.y;
  
  cameraRotation.y -= deltaX * 0.002;
  cameraRotation.x -= deltaY * 0.002;
  
  cameraRotation.x = Math.max(-Math.PI / 2, Math.min(Math.PI / 2, cameraRotation.x));
  
  previousMousePosition = { 
    x: event.touches[0].clientX, 
    y: event.touches[0].clientY 
  };
}

function onTouchEnd() {
  isDragging = false;
}

function updateCamera() {
  cameraVelocity.multiplyScalar(0.95);
  
  camera.position.add(cameraVelocity);
  
  const euler = new THREE.Euler(cameraRotation.x, cameraRotation.y, 0, 'YXZ');
  camera.quaternion.setFromEuler(euler);
}

function updateFPS() {
  frameCount++;
  const currentTime = performance.now();
  
  if (currentTime - lastTime >= 1000) {
    fpsElement.textContent = `FPS: ${frameCount}`;
    frameCount = 0;
    lastTime = currentTime;
  }
}

function animate() {
  requestAnimationFrame(animate);
  
  updateCamera();
  updateFPS();
  
  renderer.render(scene, camera);
}

init();
