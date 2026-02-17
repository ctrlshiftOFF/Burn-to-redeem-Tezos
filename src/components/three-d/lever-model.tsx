"use client"

import { useRef, useState, useEffect } from 'react'
import { useFrame } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import { useSpring, a } from '@react-spring/three'
import * as THREE from 'three'

interface LeverModelProps {
  isPulled: boolean
  onPullComplete?: () => void
}

export default function LeverModel({ isPulled, onPullComplete }: LeverModelProps) {
  // If you have a GLB file, comment the current code and use this:
  /*
  // Carregar o modelo GLB
  const { scene, nodes, materials } = useGLTF('/models/lever.glb')
  
  // Refs for animation
  const leverRef = useRef<THREE.Group>(null)
  
  // Rotation animation for lever
  const { rotation } = useSpring({
    rotation: isPulled ? [0, 0, Math.PI / 1.8] : [0, 0, 0],
    config: { mass: 3, tension: 200, friction: 30 },
    onRest: () => {
      if (isPulled && onPullComplete) {
        onPullComplete()
      }
    }
  })

  // Idle animation for lever when not pulled
  useFrame((state) => {
    if (!isPulled && leverRef.current) {
      leverRef.current.rotation.z = Math.sin(state.clock.getElapsedTime() * 0.5) * 0.03
    }
  })
  
  return (
    <group position={[0, -0.5, 0]}>
      <a.group ref={leverRef} position={[0, -0.5, 0]} rotation={rotation}>
        <primitive object={scene.clone()} />
      </a.group>
      
      {isPulled && (
        <>
          <pointLight position={[0, -1, 0]} intensity={5} color="#0066ff" distance={3} decay={2} />
          <pointLight position={[0, 2, 0]} intensity={3} color="#ff6600" distance={5} decay={2} />
        </>
      )}
    </group>
  )
  */
  
  // Continue with model built from geometries

  const leverRef = useRef<THREE.Group>(null)
  const handleRef = useRef<THREE.Mesh>(null)
  const baseRef = useRef<THREE.Mesh>(null)
  
  const [hovered, setHovered] = useState(false)
  const [pulsing, setPulsing] = useState(false)
  
  // Rotation animation for lever
  const { rotation } = useSpring({
    rotation: isPulled ? [0, 0, Math.PI / 1.8] : [0, 0, 0],
    config: { mass: 3, tension: 200, friction: 30 },
    onRest: () => {
      if (isPulled && onPullComplete) {
        onPullComplete()
      }
    }
  })

  // Glow pulse animation
  useEffect(() => {
    if (hovered) {
      const interval = setInterval(() => {
        setPulsing(prev => !prev)
      }, 500)
      return () => clearInterval(interval)
    }
  }, [hovered])
  
  // Hover animation
  const { scale: handleScale } = useSpring({
    scale: hovered ? 1.1 : 1,
    config: { tension: 300, friction: 10 }
  })
  
  // Energy effect when lever is pulled
  const { baseGlow } = useSpring({
    baseGlow: isPulled ? 0.7 : 0.1,
    config: { duration: 500 }
  })

  // Idle animation for lever when not pulled
  useFrame((state) => {
    if (!isPulled && leverRef.current) {
      leverRef.current.rotation.z = Math.sin(state.clock.getElapsedTime() * 0.5) * 0.03
    }
  })

  return (
    <group position={[0, -0.5, 0]}>
      {/* Lever base */}
      <a.mesh 
        ref={baseRef} 
        position={[0, -1.2, 0]}
        receiveShadow
      >
        <cylinderGeometry args={[1.2, 1.2, 0.4, 32]} />
        <a.meshStandardMaterial 
          color="#444444" 
          metalness={0.8} 
          roughness={0.3}
          emissive="#0066ff" 
          emissiveIntensity={baseGlow} 
        />
      </a.mesh>
      
      {/* Lever socket */}
      <mesh position={[0, -0.8, 0]} receiveShadow>
        <cylinderGeometry args={[0.4, 0.5, 0.6, 32]} />
        <meshStandardMaterial color="#333333" metalness={0.9} roughness={0.2} />
      </mesh>
      
      {/* Lever pivot */}
      <a.group ref={leverRef} position={[0, -0.5, 0]} rotation={rotation as any}>
        {/* Lever rod */}
        <mesh position={[0, 1.5, 0]} castShadow>
          <boxGeometry args={[0.2, 3, 0.2]} />
          <meshStandardMaterial color="#dd0000" metalness={0.3} roughness={0.7} />
        </mesh>
        
        {/* Lever handle */}
        <a.mesh 
          ref={handleRef}
          position={[0, 3.2, 0]}
          scale={handleScale}
          onPointerOver={() => setHovered(true)}
          onPointerOut={() => setHovered(false)}
          castShadow
        >
          <sphereGeometry args={[0.5, 32, 32]} />
          <meshStandardMaterial 
            color="#ffaa00" 
            metalness={0.5} 
            roughness={0.4} 
            emissive="#ff6600"
            emissiveIntensity={pulsing ? 0.7 : 0.3}
          />
        </a.mesh>
      </a.group>
      
      {/* Luzes */}
      <pointLight position={[0, 2, 2]} intensity={1} color="#ff6600" distance={5} decay={2} />
      
      {/* Energy effects when lever is pulled */}
      {isPulled && (
        <>
          <pointLight position={[0, -1, 0]} intensity={5} color="#0066ff" distance={3} decay={2} />
          <pointLight position={[0, 2, 0]} intensity={3} color="#ff6600" distance={5} decay={2} />
        </>
      )}
    </group>
  )
} 