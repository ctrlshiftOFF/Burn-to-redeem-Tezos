"use client"

import { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import Image from 'next/image'

interface TokenInfo {
  id: string
  name: string
  image: string
}

interface TokensGridProps {
  tokens: TokenInfo[]
  isVisible: boolean
  isBurnAnimation?: boolean
}

export default function TokensGrid({ tokens, isVisible, isBurnAnimation = false }: TokensGridProps) {
  const [positions, setPositions] = useState<Array<{x: number, y: number, scale: number, rotate: number}>>([])
  
  useEffect(() => {
    // Gerar posições aleatórias para cada token
    if (isVisible && tokens.length > 0) {
      const newPositions = tokens.map(() => ({
        x: Math.random() * 80 - 40, // -40 a 40
        y: Math.random() * 60 - 30, // -30 a 30
        scale: 0.8 + Math.random() * 0.4, // 0.8 a 1.2
        rotate: Math.random() * 20 - 10 // -10 a 10
      }))
      setPositions(newPositions)
    }
  }, [tokens, isVisible])

  return (
    <div className="fixed inset-0 pointer-events-none z-30 flex items-center justify-center">
      <AnimatePresence>
        {isVisible && tokens.map((token, index) => (
          <motion.div
            key={token.id}
            className="absolute"
            initial={{ 
              opacity: 0,
              scale: 0.5,
              x: 0,
              y: 0
            }}
            animate={isBurnAnimation ? {
              opacity: [1, 0],
              scale: [1, 0.2],
              x: 0,
              y: 100,
              rotate: -10 + Math.random() * 20
            } : {
              opacity: 1,
              scale: positions[index]?.scale || 1,
              x: positions[index]?.x || 0,
              y: positions[index]?.y || 0,
              rotate: positions[index]?.rotate || 0
            }}
            exit={{ 
              opacity: 0,
              scale: isBurnAnimation ? 0.1 : 0.5,
              y: isBurnAnimation ? 200 : 0
            }}
            transition={{ 
              duration: isBurnAnimation ? 1.5 : 0.5,
              delay: index * 0.1
            }}
          >
            <div className={`relative w-24 h-24 rounded-lg overflow-hidden ${
              isBurnAnimation ? 'border-2 border-burn animate-pulse' : 'border border-gray-700'
            }`}>
              <Image
                src={token.image}
                alt={token.name}
                fill
                className={`object-cover ${isBurnAnimation ? 'opacity-70' : ''}`}
              />
              
              {/* Efeito de queima */}
              {isBurnAnimation && (
                <div className="absolute inset-0 bg-gradient-to-t from-burn-light to-transparent opacity-60 animate-pulse" />
              )}
              
              <div className="absolute bottom-0 left-0 right-0 bg-black bg-opacity-70 p-1">
                <p className="text-xs text-center text-white truncate">{token.name}</p>
              </div>
            </div>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  )
} 