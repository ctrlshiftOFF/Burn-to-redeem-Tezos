"use client"

import { useState, useCallback, Suspense } from 'react'
import { Canvas } from '@react-three/fiber'
import { OrbitControls, PerspectiveCamera, ContactShadows } from '@react-three/drei'
import dynamic from 'next/dynamic'

// Carregamento dinâmico dos componentes 3D para evitar erros de SSR
const LeverModel = dynamic(() => import('./lever-model'), { ssr: false })
const BackgroundElements = dynamic(() => import('./background-elements'), { ssr: false })

interface LeverSceneProps {
  onLeverPull: () => void
  isActive: boolean
}

export default function LeverScene({ onLeverPull, isActive }: LeverSceneProps) {
  const [isPulled, setIsPulled] = useState(false)
  
  const handleClick = useCallback(() => {
    if (!isActive || isPulled) return
    
    setIsPulled(true)
    onLeverPull()
    
    // Reset lever after animation completes
    setTimeout(() => {
      setIsPulled(false)
    }, 3000)
  }, [isActive, isPulled, onLeverPull])

  return (
    <div className="relative w-full h-[400px] md:h-[500px] cursor-pointer" onClick={handleClick}>
      <Canvas shadows dpr={[1, 2]}>
        <color attach="background" args={['#070720']} />
        
        <Suspense fallback={null}>
          {/* Iluminação */}
          <ambientLight intensity={0.3} />
          <spotLight position={[10, 10, 10]} angle={0.15} penumbra={1} intensity={1} castShadow />
          <directionalLight position={[-10, -10, -5]} intensity={0.5} />
          
          {/* Elementos de fundo */}
          <BackgroundElements isPowered={isPulled} />
          
          {/* Alavanca 3D */}
          <LeverModel 
            isPulled={isPulled} 
            onPullComplete={() => {
              // Adicionar efeitos adicionais se necessário
            }} 
          />
          
          {/* Efeito de energia quando a alavanca for puxada */}
          {isPulled && (
            <>
              <pointLight position={[0, 3, 0]} intensity={5} color="orange" />
              <pointLight position={[0, -2, 0]} intensity={3} color="blue" />
              <fog attach="fog" args={['#070720', 5, 20]} />
            </>
          )}

          {/* Base para a sombra */}
          <mesh position={[0, -2, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
            <planeGeometry args={[20, 20]} />
            <shadowMaterial opacity={0.2} />
          </mesh>
          
          <ContactShadows 
            position={[0, -2, 0]} 
            opacity={0.5} 
            scale={10} 
            blur={1.5} 
            far={4} 
            color={isPulled ? "#0055ff" : "#000000"} 
          />
          
          <OrbitControls 
            enabled={false} 
            enablePan={false} 
            enableZoom={false} 
            enableRotate={false} 
          />
          
          <PerspectiveCamera makeDefault position={[0, 0, 8]} fov={50} />
        </Suspense>
      </Canvas>
      
      {/* Overlay de texto */}
      <div className="absolute top-5 left-0 right-0 pointer-events-none">
        <div className="text-center">
          <h3 className={`text-lg font-bold bg-zinc-900 bg-opacity-70 inline-block px-4 py-2 rounded-md transition-colors ${
            isPulled ? 'bg-red-800 text-white' : ''
          }`}>
            {isActive 
              ? 'Clique na alavanca para queimar o token' 
              : 'Selecione um token para ativar a alavanca'}
          </h3>
        </div>
      </div>
      
      {/* Efeito de glow ao redor do canvas quando o botão está ativo */}
      <div className={`absolute inset-0 pointer-events-none transition-opacity duration-500 ${
        isActive ? 'opacity-100' : 'opacity-0'
      }`}>
        <div className="absolute inset-0 rounded-xl border-4 border-green-500 opacity-30"></div>
        <div className="absolute inset-0 blur-md rounded-xl border-4 border-green-500 opacity-20"></div>
      </div>
      
      {/* Efeito de pulse quando puxado */}
      {isPulled && (
        <div className="absolute inset-0 bg-red-800 opacity-10 animate-pulse rounded-xl"></div>
      )}
    </div>
  )
} 