import * as THREE from 'three'

class ParticleStars {
  constructor() {
    this.scene = null
    this.camera = null
    this.renderer = null
    this.particles = null
    this.particleCount = 15000
    
    this.isDragging = false
    this.lastMouseX = 0
    this.lastMouseY = 0
    this.yaw = 0
    this.pitch = 0
    this.moveSpeed = 0
    
    this.init()
    this.createParticles()
    this.setupControls()
    this.animate()
  }

  init() {
    const container = document.getElementById('canvas-container')
    
    this.scene = new THREE.Scene()
    this.scene.fog = new THREE.FogExp2(0x000000, 0.0008)

    this.camera = new THREE.PerspectiveCamera(
      75,
      window.innerWidth / window.innerHeight,
      0.1,
      2000
    )
    this.camera.position.set(0, 0, 0)

    this.renderer = new THREE.WebGLRenderer({ 
      antialias: true,
      alpha: true 
    })
    this.renderer.setSize(window.innerWidth, window.innerHeight)
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    container.appendChild(this.renderer.domElement)

    window.addEventListener('resize', () => this.onWindowResize())
  }

  createParticles() {
    const geometry = new THREE.BufferGeometry()
    const positions = new Float32Array(this.particleCount * 3)
    const colors = new Float32Array(this.particleCount * 3)
    const sizes = new Float32Array(this.particleCount)

    for (let i = 0; i < this.particleCount; i++) {
      const i3 = i * 3
      
      const radius = Math.random() * 1000 + 100
      const theta = Math.random() * Math.PI * 2
      const phi = Math.random() * Math.PI
      
      positions[i3] = radius * Math.sin(phi) * Math.cos(theta)
      positions[i3 + 1] = radius * Math.sin(phi) * Math.sin(theta)
      positions[i3 + 2] = radius * Math.cos(phi)

      const colorChoice = Math.random()
      if (colorChoice < 0.3) {
        colors[i3] = 0.7 + Math.random() * 0.3
        colors[i3 + 1] = 0.8 + Math.random() * 0.2
        colors[i3 + 2] = 1.0
      } else if (colorChoice < 0.6) {
        colors[i3] = 1.0
        colors[i3 + 1] = 0.9 + Math.random() * 0.1
        colors[i3 + 2] = 0.7 + Math.random() * 0.3
      } else {
        colors[i3] = 0.9 + Math.random() * 0.1
        colors[i3 + 1] = 0.9 + Math.random() * 0.1
        colors[i3 + 2] = 0.9 + Math.random() * 0.1
      }

      sizes[i] = Math.random() * 2 + 1
    }

    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3))
    geometry.setAttribute('size', new THREE.BufferAttribute(sizes, 1))

    const material = new THREE.ShaderMaterial({
      uniforms: {
        cameraPosition: { value: this.camera.position }
      },
      vertexShader: `
        attribute float size;
        varying vec3 vColor;
        varying float vDistance;
        
        void main() {
          vColor = color;
          vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
          vDistance = length(mvPosition.xyz);
          gl_PointSize = size * (300.0 / vDistance);
          gl_Position = projectionMatrix * mvPosition;
        }
      `,
      fragmentShader: `
        varying vec3 vColor;
        varying float vDistance;
        
        void main() {
          float r = distance(gl_PointCoord, vec2(0.5));
          if (r > 0.5) discard;
          
          float brightness = 1.0 - smoothstep(0.0, 300.0, vDistance);
          brightness = clamp(brightness, 0.1, 1.0);
          
          float alpha = 1.0 - smoothstep(0.0, 0.5, r);
          alpha *= brightness;
          
          gl_FragColor = vec4(vColor * brightness, alpha);
        }
      `,
      vertexColors: true,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    })

    this.particles = new THREE.Points(geometry, material)
    this.scene.add(this.particles)
  }

  setupControls() {
    const canvas = this.renderer.domElement

    canvas.addEventListener('mousedown', (e) => {
      this.isDragging = true
      this.lastMouseX = e.clientX
      this.lastMouseY = e.clientY
      canvas.style.cursor = 'grabbing'
    })

    document.addEventListener('mouseup', () => {
      this.isDragging = false
      canvas.style.cursor = 'grab'
    })

    document.addEventListener('mousemove', (e) => {
      if (!this.isDragging) return

      const deltaX = e.clientX - this.lastMouseX
      const deltaY = e.clientY - this.lastMouseY

      this.yaw -= deltaX * 0.002
      this.pitch -= deltaY * 0.002
      this.pitch = Math.max(-Math.PI / 2 + 0.1, Math.min(Math.PI / 2 - 0.1, this.pitch))

      this.lastMouseX = e.clientX
      this.lastMouseY = e.clientY
    })

    canvas.addEventListener('wheel', (e) => {
      e.preventDefault()
      this.moveSpeed += e.deltaY > 0 ? -2 : 2
      this.moveSpeed = Math.max(-10, Math.min(10, this.moveSpeed))
    }, { passive: false })

    canvas.style.cursor = 'grab'
  }

  updateCamera() {
    const direction = new THREE.Vector3()
    direction.x = Math.cos(this.pitch) * Math.sin(this.yaw)
    direction.y = Math.sin(this.pitch)
    direction.z = Math.cos(this.pitch) * Math.cos(this.yaw)

    this.camera.position.add(direction.multiplyScalar(this.moveSpeed * 0.5))
    this.moveSpeed *= 0.95

    const lookAt = new THREE.Vector3()
    lookAt.x = this.camera.position.x + Math.cos(this.pitch) * Math.sin(this.yaw)
    lookAt.y = this.camera.position.y + Math.sin(this.pitch)
    lookAt.z = this.camera.position.z + Math.cos(this.pitch) * Math.cos(this.yaw)
    
    this.camera.lookAt(lookAt)
  }

  onWindowResize() {
    this.camera.aspect = window.innerWidth / window.innerHeight
    this.camera.updateProjectionMatrix()
    this.renderer.setSize(window.innerWidth, window.innerHeight)
  }

  animate() {
    requestAnimationFrame(() => this.animate())

    this.updateCamera()

    const positions = this.particles.geometry.attributes.position.array
    for (let i = 0; i < this.particleCount; i++) {
      const i3 = i * 3
      const distance = Math.sqrt(
        Math.pow(positions[i3] - this.camera.position.x, 2) +
        Math.pow(positions[i3 + 1] - this.camera.position.y, 2) +
        Math.pow(positions[i3 + 2] - this.camera.position.z, 2)
      )
      
      if (distance > 1200) {
        const radius = Math.random() * 500 + 700
        const theta = Math.random() * Math.PI * 2
        const phi = Math.random() * Math.PI
        
        positions[i3] = this.camera.position.x + radius * Math.sin(phi) * Math.cos(theta)
        positions[i3 + 1] = this.camera.position.y + radius * Math.sin(phi) * Math.sin(theta)
        positions[i3 + 2] = this.camera.position.z + radius * Math.cos(phi)
      }
    }
    this.particles.geometry.attributes.position.needsUpdate = true

    this.particles.rotation.y += 0.0001

    this.renderer.render(this.scene, this.camera)
  }
}

new ParticleStars()
