"use client"

import { useState, useRef, useEffect } from 'react'
import { useFrame } from '@react-three/fiber'
import { useSpring, animated } from '@react-spring/three'
import * as THREE from 'three'

interface BackgroundElementsProps {
  isPowered: boolean
}

export default function BackgroundElements({ isPowered }: BackgroundElementsProps) {
  const [hovered, setHovered] = useState(false)
  const cablesRef = useRef<THREE.Group>(null)
  
  // Animação para o efeito "ligado" quando a energia flui
  const { emissiveIntensity, glowIntensity } = useSpring({
    emissiveIntensity: isPowered ? 1 : 0.1,
    glowIntensity: isPowered ? 0.8 : 0.1,
    config: { duration: 1000 }
  })

  // Animação sutil para os cabos
  useFrame((state) => {
    if (cablesRef.current) {
      cablesRef.current.rotation.z = Math.sin(state.clock.getElapsedTime() * 0.1) * 0.02
    }
  })

  return (
    <group>
      {/* Cabos de energia */}
      <group ref={cablesRef} position={[0, 0, -2]}>
        {/* Cabo vertical esquerdo */}
        <mesh position={[-2, 0, 0]} castShadow>
          <cylinderGeometry args={[0.08, 0.08, 10, 8]} />
          <meshStandardMaterial color="#333" metalness={0.8} roughness={0.2} />
        </mesh>
        
        {/* Cabo vertical direito */}
        <mesh position={[2, 0, 0]} castShadow>
          <cylinderGeometry args={[0.08, 0.08, 10, 8]} />
          <meshStandardMaterial color="#333" metalness={0.8} roughness={0.2} />
        </mesh>
        
        {/* Cabos horizontais */}
        {[...Array(5)].map((_, i) => (
          <mesh key={i} position={[0, -2 + i * 1, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.05, 0.05, 4.5, 8]} />
            <animated.meshStandardMaterial 
              color="#111" 
              metalness={0.7} 
              roughness={0.3} 
              emissive="#0066ff"
              emissiveIntensity={emissiveIntensity}
            />
          </mesh>
        ))}
      </group>

      {/* Placas de circuito */}
      {[...Array(3)].map((_, i) => (
        <group key={i} position={[i * 2 - 2, -3, -1]}>
          <mesh castShadow>
            <boxGeometry args={[1.5, 0.8, 0.1]} />
            <meshStandardMaterial color="#001122" />
          </mesh>
          
          {/* Chips e componentes nas placas */}
          <mesh position={[0, 0, 0.1]} castShadow>
            <boxGeometry args={[0.5, 0.3, 0.1]} />
            <animated.meshStandardMaterial 
              color="#222222" 
              emissive="#00ffff" 
              emissiveIntensity={emissiveIntensity} 
            />
          </mesh>
          
          <mesh position={[0.5, 0.2, 0.1]} castShadow>
            <boxGeometry args={[0.2, 0.2, 0.1]} />
            <animated.meshStandardMaterial 
              color="#222222" 
              emissive={isPowered ? "#ff6600" : "#441100"} 
              emissiveIntensity={emissiveIntensity} 
            />
          </mesh>
        </group>
      ))}
      
      {/* Luzes de energia */}
      {isPowered && (
        <>
          <pointLight position={[-2, 2, 1]} intensity={2} color="#0066ff" distance={5} decay={2} />
          <pointLight position={[2, 2, 1]} intensity={2} color="#00ccff" distance={5} decay={2} />
          
          {/* Tubos de energia */}
          {[...Array(4)].map((_, i) => (
            <mesh key={i} position={[-3 + i * 2, 3, -1.5]} rotation={[0, 0, 0]} castShadow>
              <cylinderGeometry args={[0.15, 0.15, 1, 16]} />
              <animated.meshStandardMaterial 
                color={i % 2 === 0 ? "#0055aa" : "#006622"} 
                transparent={true}
                opacity={0.7}
                emissive={i % 2 === 0 ? "#00aaff" : "#00ff66"}
                emissiveIntensity={emissiveIntensity}
              />
            </mesh>
          ))}
        </>
      )}
    </group>
  )
} 