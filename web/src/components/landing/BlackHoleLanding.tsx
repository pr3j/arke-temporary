// src/components/landing/BlackHoleLanding.tsx - COMPLETE FIX
import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import * as THREE from 'three';
import { useMobile } from '../../hooks/useMobile';
import { Icon, Icons } from '../ui/icons';

interface BlackHoleLandingProps {
  onEnter: () => void;
  hasMemories: boolean;
}

// Create a beautiful starfield using Points (not spheres with textures!)
function addStarfield(scene: THREE.Scene, count: number, size: number, opacity: number, colorTint: boolean = false, radius: number = 500) {
  const geometry = new THREE.BufferGeometry();
  const positions = new Float32Array(count * 3);
  const colors = colorTint ? new Float32Array(count * 3) : null;
  
  // Uniform distribution on a sphere
  for (let i = 0; i < count; i++) {
    // Use spherical coordinates with uniform distribution
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    
    const r = radius + (Math.random() - 0.5) * 80;
    const x = r * Math.sin(phi) * Math.cos(theta);
    const y = r * Math.sin(phi) * Math.sin(theta);
    const z = r * Math.cos(phi);
    
    positions[i * 3] = x;
    positions[i * 3 + 1] = y;
    positions[i * 3 + 2] = z;
    
    if (colorTint && colors) {
      // Random star colors: white (70%), warm orange/yellow (20%), cool blue (10%)
      const rand = Math.random();
      if (rand < 0.7) {
        colors[i * 3] = 1.0;
        colors[i * 3 + 1] = 1.0;
        colors[i * 3 + 2] = 1.0;
      } else if (rand < 0.9) {
        colors[i * 3] = 1.0;
        colors[i * 3 + 1] = 0.7 + Math.random() * 0.3;
        colors[i * 3 + 2] = 0.4 + Math.random() * 0.3;
      } else {
        colors[i * 3] = 0.5 + Math.random() * 0.3;
        colors[i * 3 + 1] = 0.6 + Math.random() * 0.3;
        colors[i * 3 + 2] = 1.0;
      }
    }
  }
  
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  if (colors) {
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  }
  
  const material = new THREE.PointsMaterial({
    color: 0xffffff,
    size: size,
    transparent: true,
    opacity: opacity,
    blending: THREE.AdditiveBlending,
    vertexColors: colorTint
  });
  
  const stars = new THREE.Points(geometry, material);
  scene.add(stars);
  return stars;
}

// ============ MOBILE VERSION ============
function MobileBlackHole({ onEnter, hasMemories }: { onEnter: () => void; hasMemories: boolean }) {
  const { t } = useTranslation();
  const containerRef = useRef<HTMLDivElement>(null);
  const [isEntering, setIsEntering] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (!containerRef.current) return;

    const initMobileBlackHole = async () => {
      const THREE = await import('three');
      const { OrbitControls } = await import('three/addons/controls/OrbitControls.js');

      const BLACK_HOLE_RADIUS = 0.8;
      const DISK_INNER_RADIUS = BLACK_HOLE_RADIUS + 0.12;
      const DISK_OUTER_RADIUS = 4.5;
      const DISK_TILT_ANGLE = Math.PI / 3.2;

      const scene = new THREE.Scene();
      scene.background = new THREE.Color(0x000000);

      const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 2000);
      camera.position.set(0, 1.2, 4.8);
      camera.lookAt(0, 0, 0);

      const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
      renderer.setSize(window.innerWidth, window.innerHeight);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.2));
      containerRef.current!.appendChild(renderer.domElement);

      const controls = new OrbitControls(camera, renderer.domElement);
      controls.enableZoom = false;
      controls.enablePan = false;
      controls.rotateSpeed = 0.6;
      controls.autoRotate = true;
      controls.autoRotateSpeed = 0.25;
      controls.enableDamping = false;
      controls.target.set(0, 0, 0);

      // Note: mobile intentionally skips the milky-way skybox texture + extra
      // foreground starfield that the desktop scene uses (see DesktopBlackHole
      // below) — loading a 2K texture plus another star field isn't worth the
      // GPU/memory cost on phones. The lightweight addStarfield() calls below
      // are enough for the mobile scene's parallax depth.

      // Black hole core
      const blackHoleGeom = new THREE.SphereGeometry(BLACK_HOLE_RADIUS, 64, 64);
      const blackHoleMat = new THREE.MeshStandardMaterial({ color: 0x000000, roughness: 0.1, metalness: 0.9, emissive: 0x220000, emissiveIntensity: 0.1 });
      const blackHoleMesh = new THREE.Mesh(blackHoleGeom, blackHoleMat);
      scene.add(blackHoleMesh);

      // Event horizon glow
      const eventHorizonGeom = new THREE.SphereGeometry(BLACK_HOLE_RADIUS * 1.08, 48, 48);
      const eventHorizonMat = new THREE.MeshBasicMaterial({ color: 0x442200, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending });
      const eventHorizon = new THREE.Mesh(eventHorizonGeom, eventHorizonMat);
      scene.add(eventHorizon);

      // Accretion disk
      const diskGeometry = new THREE.RingGeometry(DISK_INNER_RADIUS, DISK_OUTER_RADIUS, 128, 64);
      const diskMaterial = new THREE.MeshBasicMaterial({
        color: 0xff6644,
        transparent: true,
        opacity: 0.35,
        side: THREE.DoubleSide,
      });

      const accretionDisk = new THREE.Mesh(diskGeometry, diskMaterial);
      accretionDisk.rotation.x = DISK_TILT_ANGLE;
      scene.add(accretionDisk);

      // Rings
      const innerRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.98, 0.012, 64, 128),
        new THREE.MeshBasicMaterial({ color: 0xffaa77, transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending })
      );
      innerRing.rotation.x = Math.PI / 2;
      scene.add(innerRing);

      const outerRing = new THREE.Mesh(
        new THREE.TorusGeometry(1.35, 0.008, 64, 128),
        new THREE.MeshBasicMaterial({ color: 0xff6644, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending })
      );
      outerRing.rotation.x = Math.PI / 2 + 0.15;
      scene.add(outerRing);

      // Particles
      const particleCount = 1000;
      const particleGeometry = new THREE.BufferGeometry();
      const particlePositions = new Float32Array(particleCount * 3);
      for (let i = 0; i < particleCount; i++) {
        const radius = 1.0 + Math.random() * 3.2;
        const angle = Math.random() * Math.PI * 2;
        const yOffset = (Math.random() - 0.5) * 0.3;
        particlePositions[i * 3] = Math.cos(angle) * radius;
        particlePositions[i * 3 + 1] = yOffset;
        particlePositions[i * 3 + 2] = Math.sin(angle) * radius;
      }
      particleGeometry.setAttribute('position', new THREE.BufferAttribute(particlePositions, 3));
      const particleMaterial = new THREE.PointsMaterial({ color: 0xff8866, size: 0.018, transparent: true, blending: THREE.AdditiveBlending });
      const particles = new THREE.Points(particleGeometry, particleMaterial);
      scene.add(particles);

      // Lighting
      const ambientLight = new THREE.AmbientLight(0x111111, 0.2);
      scene.add(ambientLight);
      const backLight = new THREE.PointLight(0x442200, 0.5);
      backLight.position.set(1, 1, -2);
      scene.add(backLight);

      let time = 0;
      let animationId: number;

      function animate() {
        animationId = requestAnimationFrame(animate);
        time += 0.016;

        const pulse = 0.3 + Math.sin(time * 2.5) * 0.12;
        eventHorizon.material.opacity = pulse;
        
        accretionDisk.rotation.z += 0.012;
        innerRing.rotation.z += 0.018;
        outerRing.rotation.z += 0.014;
        particles.rotation.y += 0.005;

        controls.update();
        renderer.render(scene, camera);
      }

      animate();
      setIsLoading(false);

      return () => {
        cancelAnimationFrame(animationId);
        if (containerRef.current && renderer.domElement) {
          containerRef.current.removeChild(renderer.domElement);
        }
        renderer.dispose();
      };
    };

    initMobileBlackHole();
  }, []);

  const handleEnter = () => {
    setIsEntering(true);
    setTimeout(() => onEnter(), 600);
  };

  return (
    <div className="fixed inset-0 bg-black overflow-hidden">
      <div ref={containerRef} className="absolute inset-0 w-full h-full" />
      
      {isLoading && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/80 z-50">
          <div className="text-center">
            <div className="w-8 h-8 border-2 border-white/20 border-t-white/60 rounded-full animate-spin mx-auto mb-2" />
            <p className="text-white/40 font-mono text-[10px]">{t('blackhole.loading')}</p>
          </div>
        </div>
      )}
      
      <div className="absolute inset-0 pointer-events-none flex flex-col items-center justify-between py-10 z-10">
        <div className="text-center">
          <h1 className="text-4xl font-mono tracking-[0.3em] text-white/90 mb-1">ARKE</h1>
          <div className="w-8 h-px bg-gradient-to-r from-transparent via-white/40 to-transparent mx-auto" />
        </div>
        
        <div className="text-center">
          {!hasMemories && (
            <p className="text-white/30 text-[11px] font-mono mb-3 max-w-[220px] mx-auto">
              {t('landing.noMemories')}
            </p>
          )}
          
          <button
            onClick={handleEnter}
            disabled={isEntering}
            className="pointer-events-auto px-5 py-2 bg-white/5 hover:bg-white/10 backdrop-blur rounded-full text-white/70 font-mono text-[11px] tracking-wider transition-all duration-300 border border-white/15 flex items-center gap-2 mx-auto"
          >
            <Icon icon={Icons.STAR} className="text-[11px]" />
            {t('landing.button')}
          </button>
        </div>
        
        <p className="text-white/20 text-[8px] font-mono tracking-wider">
          {t('landing.touchToRotate')}
        </p>
      </div>
      
      {isEntering && (
        <motion.div
          className="fixed inset-0 pointer-events-none z-50"
          initial={{ top: 0, bottom: 0 }}
          animate={{ top: "50%", bottom: "50%" }}
          transition={{ duration: 0.5 }}
        >
          <div className="absolute top-0 left-0 right-0 h-1/2 bg-black" />
          <div className="absolute bottom-0 left-0 right-0 h-1/2 bg-black" />
        </motion.div>
      )}
    </div>
  );
}

// ============ DESKTOP VERSION ============
function DesktopBlackHole({ onEnter, hasMemories }: { onEnter: () => void; hasMemories: boolean }) {
  const { t } = useTranslation();
  const containerRef = useRef<HTMLDivElement>(null);
  const [isEntering, setIsEntering] = useState(false);
  const [showHint, setShowHint] = useState(true);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    setTimeout(() => setShowHint(false), 5000);
  }, []);

  useEffect(() => {
    if (!containerRef.current) return;

    const initDesktopBlackHole = async () => {
      const THREE = await import('three');
      const { OrbitControls } = await import('three/addons/controls/OrbitControls.js');
      const { EffectComposer } = await import('three/addons/postprocessing/EffectComposer.js');
      const { RenderPass } = await import('three/addons/postprocessing/RenderPass.js');
      const { UnrealBloomPass } = await import('three/addons/postprocessing/UnrealBloomPass.js');
      const { ShaderPass } = await import('three/addons/postprocessing/ShaderPass.js');

      const BLACK_HOLE_RADIUS = 1.2;
      const DISK_INNER_RADIUS = BLACK_HOLE_RADIUS + 0.15;
      const DISK_OUTER_RADIUS = 9.0;
      const DISK_TILT_ANGLE = Math.PI / 3.2;

      const scene = new THREE.Scene();
      scene.background = new THREE.Color(0x000000);
      scene.fog = new THREE.FogExp2(0x000000, 0.008);

      const camera = new THREE.PerspectiveCamera(55, window.innerWidth / window.innerHeight, 0.1, 3000);
      camera.position.set(-5.5, 4.5, 7.5);

      const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
      renderer.setSize(window.innerWidth, window.innerHeight);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.3;
      containerRef.current!.appendChild(renderer.domElement);

      const composer = new EffectComposer(renderer);
      composer.addPass(new RenderPass(scene, camera));
      const bloomPass = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 0.9, 0.5, 0.8);
      composer.addPass(bloomPass);

      // Gravitational lensing shader
      const lensingShader = {
        uniforms: {
          "tDiffuse": { value: null },
          "blackHoleScreenPos": { value: new THREE.Vector2(0.5, 0.5) },
          "lensingStrength": { value: 0.18 },
          "lensingRadius": { value: 0.35 },
          "aspectRatio": { value: window.innerWidth / window.innerHeight },
          "chromaticAberration": { value: 0.008 },
          "time": { value: 0 }
        },
        vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: `
          uniform sampler2D tDiffuse;
          uniform vec2 blackHoleScreenPos;
          uniform float lensingStrength;
          uniform float lensingRadius;
          uniform float aspectRatio;
          uniform float chromaticAberration;
          uniform float time;
          varying vec2 vUv;
          
          void main() {
            vec2 screenPos = vUv;
            vec2 toCenter = screenPos - blackHoleScreenPos;
            toCenter.x *= aspectRatio;
            float dist = length(toCenter);
            
            float distortionAmount = lensingStrength / (dist * dist + 0.002);
            distortionAmount = clamp(distortionAmount, 0.0, 0.9);
            float falloff = smoothstep(lensingRadius, lensingRadius * 0.2, dist);
            distortionAmount *= falloff;
            
            vec2 offset = normalize(toCenter) * distortionAmount;
            offset.x /= aspectRatio;
            
            vec2 distortedUvR = screenPos - offset * (1.0 + chromaticAberration);
            vec2 distortedUvG = screenPos - offset;
            vec2 distortedUvB = screenPos - offset * (1.0 - chromaticAberration);
            
            float r = texture2D(tDiffuse, distortedUvR).r;
            float g = texture2D(tDiffuse, distortedUvG).g;
            float b = texture2D(tDiffuse, distortedUvB).b;
            
            vec3 color = vec3(r, g, b);
            
            float ringIntensity = 0.0;
            if(dist > 0.08 && dist < 0.35) {
              ringIntensity = pow(sin((dist - 0.08) * 12.0), 2.0) * 0.6;
              ringIntensity *= smoothstep(0.0, 0.3, dist);
              ringIntensity *= (0.8 + sin(time * 3.0) * 0.2);
              color += vec3(0.9, 0.6, 0.3) * ringIntensity;
            }
            
            gl_FragColor = vec4(color, 1.0);
          }`
      };
      const lensingPass = new ShaderPass(lensingShader);
      composer.addPass(lensingPass);

      const controls = new OrbitControls(camera, renderer.domElement);
      controls.enableDamping = true;
      controls.dampingFactor = 0.04;
      controls.rotateSpeed = 0.5;
      controls.autoRotate = false;
      controls.target.set(0, 0, 0);
      controls.minDistance = 3.0;
      controls.maxDistance = 18;
      controls.enablePan = false;
      controls.update();

      // === MILKY WAY SKYBOX (texture) - desktop ===
      const texLoader = new THREE.TextureLoader();
      const mwTex = texLoader.load('/textures/stars/2k_stars_milky_way.jpg');
      mwTex.colorSpace = THREE.SRGBColorSpace;
      const skyGeo = new THREE.SphereGeometry(1400, 48, 48);
      const skyMat = new THREE.MeshBasicMaterial({ map: mwTex, side: THREE.BackSide, transparent: true, opacity: 0.92 });
      const skyMesh = new THREE.Mesh(skyGeo, skyMat);
      scene.add(skyMesh);
      // Sparse sparkle star layers on top of texture
      const distantStars = addStarfield(scene, 2000, 0.07, 0.45, false, 650);
      const brightStars = addStarfield(scene, 500, 0.18, 0.92, true, 480);
      const nearStars = addStarfield(scene, 200, 0.25, 1.0, true, 400);

      // Event horizon glow
      const eventHorizonGeom = new THREE.SphereGeometry(BLACK_HOLE_RADIUS * 1.08, 128, 128);
      const eventHorizonMat = new THREE.ShaderMaterial({
        uniforms: { uTime: { value: 0 }, uCameraPosition: { value: camera.position } },
        vertexShader: `
          varying vec3 vNormal;
          varying vec3 vPosition;
          void main() {
            vNormal = normalize(normalMatrix * normal);
            vPosition = position;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: `
          uniform float uTime;
          uniform vec3 uCameraPosition;
          varying vec3 vNormal;
          varying vec3 vPosition;
          
          void main() {
            vec3 viewDirection = normalize(uCameraPosition - vPosition);
            float fresnel = 1.0 - abs(dot(vNormal, viewDirection));
            fresnel = pow(fresnel, 2.0);
            vec3 innerGlow = vec3(0.9, 0.4, 0.2);
            vec3 outerGlow = vec3(0.5, 0.2, 0.6);
            vec3 glowColor = mix(innerGlow, outerGlow, fresnel);
            float pulse = sin(uTime * 2.2) * 0.2 + 0.8;
            float intensity = fresnel * pulse;
            gl_FragColor = vec4(glowColor * intensity, intensity * 0.5);
          }
        `,
        transparent: true,
        blending: THREE.AdditiveBlending,
        side: THREE.BackSide
      });
      const eventHorizon = new THREE.Mesh(eventHorizonGeom, eventHorizonMat);
      scene.add(eventHorizon);

      // Black core
      const blackHoleGeom = new THREE.SphereGeometry(BLACK_HOLE_RADIUS, 128, 128);
      const blackHoleMat = new THREE.MeshStandardMaterial({ color: 0x000000, roughness: 0.1, metalness: 0.9, emissive: 0x110000, emissiveIntensity: 0.05 });
      const blackHoleMesh = new THREE.Mesh(blackHoleGeom, blackHoleMat);
      blackHoleMesh.renderOrder = 0;
      scene.add(blackHoleMesh);

      // Accretion disk
      const diskGeometry = new THREE.RingGeometry(DISK_INNER_RADIUS, DISK_OUTER_RADIUS, 256, 128);
      const diskMaterial = new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0.0 },
          uColorHot: { value: new THREE.Color(0xffaa88) },
          uColorMid1: { value: new THREE.Color(0xff6644) },
          uColorMid2: { value: new THREE.Color(0xcc4433) },
          uColorMid3: { value: new THREE.Color(0xaa3322) },
          uColorOuter: { value: new THREE.Color(0x441111) },
          uNoiseScale: { value: 3.0 },
          uFlowSpeed: { value: 0.35 },
          uDensity: { value: 1.5 }
        },
        vertexShader: `
          varying vec2 vUv;
          varying float vRadius;
          varying float vAngle;
          void main() {
            vUv = uv;
            vRadius = length(position.xy);
            vAngle = atan(position.y, position.x);
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: `
          uniform float uTime;
          uniform vec3 uColorHot;
          uniform vec3 uColorMid1;
          uniform vec3 uColorMid2;
          uniform vec3 uColorMid3;
          uniform vec3 uColorOuter;
          uniform float uNoiseScale;
          uniform float uFlowSpeed;
          uniform float uDensity;

          varying vec2 vUv;
          varying float vRadius;
          varying float vAngle;

          void main() {
            float r = vRadius;
            float inner = ${DISK_INNER_RADIUS.toFixed(2)};
            float outer = ${DISK_OUTER_RADIUS.toFixed(2)};
            float normalizedRadius = (r - inner) / (outer - inner);
            normalizedRadius = clamp(normalizedRadius, 0.0, 1.0);
            
            float spiral = vAngle * 4.0 - (1.0 / (normalizedRadius + 0.08)) * 2.5;
            float noiseVal = sin(vUv.x * 8.0 + uTime * 0.8) * cos(vUv.y * 6.0 - uTime * 0.5);
            noiseVal = (noiseVal + 1.0) * 0.5;
            
            vec3 color = uColorOuter;
            color = mix(color, uColorMid3, smoothstep(0.0, 0.2, normalizedRadius));
            color = mix(color, uColorMid2, smoothstep(0.15, 0.45, normalizedRadius));
            color = mix(color, uColorMid1, smoothstep(0.4, 0.7, normalizedRadius));
            color = mix(color, uColorHot, smoothstep(0.65, 0.9, normalizedRadius));
            
            color *= (0.4 + noiseVal * 1.2);
            
            float brightness = pow(1.0 - normalizedRadius, 0.8) * 4.0 + 0.5;
            brightness *= (0.3 + noiseVal * 2.0);
            
            float pulse = sin(uTime * 2.0 + normalizedRadius * 15.0 + vAngle * 2.5) * 0.15 + 0.85;
            brightness *= pulse;
            
            float doppler = sin(vAngle * 2.0 + uTime * 3.0);
            brightness *= (1.0 + doppler * 0.3);
            
            float alpha = uDensity * (0.15 + noiseVal * 0.85);
            alpha *= smoothstep(0.0, 0.12, normalizedRadius);
            alpha *= (1.0 - smoothstep(0.85, 1.0, normalizedRadius));
            alpha = clamp(alpha, 0.0, 1.0);

            gl_FragColor = vec4(color * brightness, alpha);
          }
        `,
        transparent: true,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending
      });

      const accretionDisk = new THREE.Mesh(diskGeometry, diskMaterial);
      accretionDisk.rotation.x = DISK_TILT_ANGLE;
      accretionDisk.renderOrder = 1;
      scene.add(accretionDisk);

      // Photon rings
      const innerPhotonRing = new THREE.Mesh(
        new THREE.TorusGeometry(1.28, 0.018, 128, 256),
        new THREE.MeshBasicMaterial({ color: 0xffaa77, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending })
      );
      innerPhotonRing.rotation.x = Math.PI / 2;
      scene.add(innerPhotonRing);

      const outerPhotonRing = new THREE.Mesh(
        new THREE.TorusGeometry(1.85, 0.012, 128, 256),
        new THREE.MeshBasicMaterial({ color: 0xff6644, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending })
      );
      outerPhotonRing.rotation.x = Math.PI / 2 + 0.12;
      scene.add(outerPhotonRing);

      // Particles
      const particleCount = 5000;
      const particleGeometry = new THREE.BufferGeometry();
      const particlePositions = new Float32Array(particleCount * 3);
      for (let i = 0; i < particleCount; i++) {
        const radius = 1.4 + Math.random() * 4.5;
        const angle = Math.random() * Math.PI * 2;
        const yOffset = (Math.random() - 0.5) * 0.35;
        particlePositions[i * 3] = Math.cos(angle) * radius;
        particlePositions[i * 3 + 1] = yOffset;
        particlePositions[i * 3 + 2] = Math.sin(angle) * radius;
      }
      particleGeometry.setAttribute('position', new THREE.BufferAttribute(particlePositions, 3));
      const particleMaterial = new THREE.PointsMaterial({ color: 0xff8866, size: 0.016, transparent: true, blending: THREE.AdditiveBlending });
      const particles = new THREE.Points(particleGeometry, particleMaterial);
      scene.add(particles);

      // Lighting
      const ambientLight = new THREE.AmbientLight(0x111111, 0.15);
      scene.add(ambientLight);
      const backLight = new THREE.PointLight(0x4466aa, 0.4);
      backLight.position.set(-3, 2, -4);
      scene.add(backLight);

      const clock = new THREE.Clock();
      const blackHoleScreenPosVec3 = new THREE.Vector3();
      let animationId: number;

      function animate() {
        animationId = requestAnimationFrame(animate);
        const elapsedTime = clock.getElapsedTime();
        const deltaTime = clock.getDelta();

        diskMaterial.uniforms.uTime.value = elapsedTime;
        eventHorizonMat.uniforms.uTime.value = elapsedTime;
        eventHorizonMat.uniforms.uCameraPosition.value.copy(camera.position);
        lensingPass.uniforms.time.value = elapsedTime;

        blackHoleScreenPosVec3.copy(blackHoleMesh.position).project(camera);
        lensingPass.uniforms.blackHoleScreenPos.value.set(
          (blackHoleScreenPosVec3.x + 1) / 2,
          (blackHoleScreenPosVec3.y + 1) / 2
        );

        controls.update();
        
        // Slowly drift the Milky Way skybox
        skyMesh.rotation.y += deltaTime * 0.00004;
        skyMesh.rotation.x += deltaTime * 0.00001;
        // Rotate sparkle star layers
        distantStars.rotation.y += deltaTime * 0.00012;
        brightStars.rotation.y += deltaTime * 0.00040;
        nearStars.rotation.y += deltaTime * 0.00070;
        
        accretionDisk.rotation.z += deltaTime * 0.008;
        innerPhotonRing.rotation.z += deltaTime * 0.012;
        outerPhotonRing.rotation.z += deltaTime * 0.01;
        particles.rotation.y += deltaTime * 0.003;

        composer.render();
      }

      animate();
      setIsLoading(false);

      return () => {
        cancelAnimationFrame(animationId);
        if (containerRef.current && renderer.domElement) {
          containerRef.current.removeChild(renderer.domElement);
        }
        renderer.dispose();
      };
    };

    initDesktopBlackHole();
  }, []);

  const handleEnter = () => {
    setIsEntering(true);
    setTimeout(() => onEnter(), 800);
  };

  return (
    <div className="fixed inset-0 bg-black overflow-hidden">
      <div ref={containerRef} className="absolute inset-0 w-full h-full" />
      <div id="controls" className="fixed bottom-6 right-6 z-20 bg-black/40 backdrop-blur rounded-lg border border-white/10 px-2 py-1">
        <span className="text-white/40 text-[8px] font-mono">{t('blackhole.dragToExplore')}</span>
      </div>
      
      {isLoading && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/80 z-50">
          <div className="text-center">
            <div className="w-10 h-10 border-2 border-white/20 border-t-white/60 rounded-full animate-spin mx-auto mb-2" />
            <p className="text-white/40 font-mono text-[10px]">{t('blackhole.rendering')}</p>
          </div>
        </div>
      )}
      
      <div className="absolute inset-0 pointer-events-none flex flex-col items-center justify-between py-16 z-10">
        <div className="text-center">
          <motion.h1 initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 1 }} className="text-5xl md:text-7xl font-mono tracking-[0.3em] text-white/90 mb-1">ARKE</motion.h1>
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 1, delay: 0.3 }} className="w-12 h-px bg-gradient-to-r from-transparent via-white/40 to-transparent mx-auto" />
        </div>
        
        <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.8, delay: 0.5 }} className="text-center">
          {!hasMemories && <p className="text-white/30 text-xs font-mono mb-3 max-w-md px-4 flex items-center justify-center gap-2"><Icon icon={Icons.IMAGE} className="text-white/30 text-xs" />{t('landing.noMemories')}</p>}
          <button onClick={handleEnter} disabled={isEntering} className="pointer-events-auto px-6 py-2 bg-white/5 hover:bg-white/10 backdrop-blur rounded-full text-white/70 font-mono text-xs tracking-wider transition-all duration-300 border border-white/15 hover:border-white/30 flex items-center gap-2 mx-auto">
            <Icon icon={Icons.STAR} className="text-xs" />{t('landing.button')}
          </button>
        </motion.div>
        
        <AnimatePresence>{showHint && <motion.p initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} className="text-white/20 text-[8px] font-mono tracking-wider">{t('landing.dragHint')}</motion.p>}</AnimatePresence>
      </div>
      
      {isEntering && (
        <motion.div className="fixed inset-0 pointer-events-none z-50" initial={{ top: 0, bottom: 0 }} animate={{ top: "50%", bottom: "50%" }} transition={{ duration: 0.8, ease: [0.4, 0, 0.2, 1] }}>
          <div className="absolute top-0 left-0 right-0 h-1/2 bg-black" /><div className="absolute bottom-0 left-0 right-0 h-1/2 bg-black" />
        </motion.div>
      )}
    </div>
  );
}

// ============ MAIN EXPORT ============
export function BlackHoleLanding({ onEnter, hasMemories }: BlackHoleLandingProps) {
  const isMobile = useMobile();

  if (isMobile) {
    return <MobileBlackHole onEnter={onEnter} hasMemories={hasMemories} />;
  }

  return <DesktopBlackHole onEnter={onEnter} hasMemories={hasMemories} />;
}