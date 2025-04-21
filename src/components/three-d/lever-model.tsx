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
  // Se você tiver um arquivo GLB, comente o código atual e use este:
  /*
  // Carregar o modelo GLB
  const { scene, nodes, materials } = useGLTF('/models/lever.glb')
  
  // Referências para animação
  const leverRef = useRef<THREE.Group>(null)
  
  // Animação de rotação para alavanca
  const { rotation } = useSpring({
    rotation: isPulled ? [0, 0, Math.PI / 1.8] : [0, 0, 0],
    config: { mass: 3, tension: 200, friction: 30 },
    onRest: () => {
      if (isPulled && onPullComplete) {
        onPullComplete()
      }
    }
  })

  // Animação idle para a alavanca quando não está puxada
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
  
  // Continuando com o modelo construído através de geometrias

  const leverRef = useRef<THREE.Group>(null)
  const handleRef = useRef<THREE.Mesh>(null)
  const baseRef = useRef<THREE.Mesh>(null)
  
  const [hovered, setHovered] = useState(false)
  const [pulsing, setPulsing] = useState(false)
  
  // Animação de rotação para alavanca
  const { rotation } = useSpring({
    rotation: isPulled ? [0, 0, Math.PI / 1.8] : [0, 0, 0],
    config: { mass: 3, tension: 200, friction: 30 },
    onRest: () => {
      if (isPulled && onPullComplete) {
        onPullComplete()
      }
    }
  })

  // Animação de pulsação do brilho
  useEffect(() => {
    if (hovered) {
      const interval = setInterval(() => {
        setPulsing(prev => !prev)
      }, 500)
      return () => clearInterval(interval)
    }
  }, [hovered])
  
  // Animação de hover
  const { scale: handleScale } = useSpring({
    scale: hovered ? 1.1 : 1,
    config: { tension: 300, friction: 10 }
  })
  
  // Efeito de energia para quando a alavanca for puxada
  const { baseGlow } = useSpring({
    baseGlow: isPulled ? 0.7 : 0.1,
    config: { duration: 500 }
  })

  // Animação idle para a alavanca quando não está puxada
  useFrame((state) => {
    if (!isPulled && leverRef.current) {
      leverRef.current.rotation.z = Math.sin(state.clock.getElapsedTime() * 0.5) * 0.03
    }
  })

  return (
    <group position={[0, -0.5, 0]}>
      {/* Base da alavanca */}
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
      
      {/* Soquete da alavanca */}
      <mesh position={[0, -0.8, 0]} receiveShadow>
        <cylinderGeometry args={[0.4, 0.5, 0.6, 32]} />
        <meshStandardMaterial color="#333333" metalness={0.9} roughness={0.2} />
      </mesh>
      
      {/* Pivot da alavanca */}
      <a.group ref={leverRef} position={[0, -0.5, 0]} rotation={rotation as any}>
        {/* Haste da alavanca */}
        <mesh position={[0, 1.5, 0]} castShadow>
          <boxGeometry args={[0.2, 3, 0.2]} />
          <meshStandardMaterial color="#dd0000" metalness={0.3} roughness={0.7} />
        </mesh>
        
        {/* Manopla da alavanca */}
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
      
      {/* Efeitos de energia quando a alavanca é puxada */}
      {isPulled && (
        <>
          <pointLight position={[0, -1, 0]} intensity={5} color="#0066ff" distance={3} decay={2} />
          <pointLight position={[0, 2, 0]} intensity={3} color="#ff6600" distance={5} decay={2} />
        </>
      )}
    </group>
  )
} 