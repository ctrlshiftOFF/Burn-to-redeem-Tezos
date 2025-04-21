"use client"

import { useState } from 'react'
import { motion } from 'framer-motion'

interface LeverButtonProps {
  onPull: () => void
  isActive: boolean
}

export default function LeverButton({ onPull, isActive }: LeverButtonProps) {
  const [isPulled, setIsPulled] = useState(false)
  
  const handlePull = () => {
    if (isPulled || !isActive) return
    
    setIsPulled(true)
    onPull()
    
    // Reset lever after animation completes
    setTimeout(() => {
      setIsPulled(false)
    }, 2000)
  }

  return (
    <div className="absolute left-1/2 top-1/2 transform -translate-x-1/2 -translate-y-1/2 z-10">
      <div className="relative flex flex-col items-center">
        {/* Base metálica */}
        <div className="w-24 h-12 rounded-t-xl bg-gradient-to-b from-gray-400 to-gray-600 shadow-lg border-2 border-gray-700 flex items-center justify-center">
          <div className="text-xs font-bold text-gray-800 text-center">
            {isActive ? "PUXE PARA QUEIMAR" : "CONECTE SUA CARTEIRA"}
          </div>
        </div>
        
        {/* Haste da alavanca */}
        <motion.div 
          className="relative"
          animate={{ 
            rotateX: isPulled ? 160 : 0
          }}
          transition={{ 
            type: "spring", 
            stiffness: 100, 
            damping: 10 
          }}
          style={{ transformOrigin: "top center", perspective: "1000px" }}
        >
          {/* Haste */}
          <div className="w-6 h-48 bg-gradient-to-b from-red-500 to-red-700 rounded-md shadow-md mx-auto border-2 border-red-800">
            {/* Luz indicadora */}
            <div className={`w-3 h-3 rounded-full mx-auto mt-2 ${
              isActive ? "bg-green-500 animate-pulse" : "bg-red-900"
            }`} />
          </div>

          {/* Manopla da alavanca */}
          <motion.div 
            className="w-16 h-16 rounded-full bg-gradient-to-b from-yellow-500 to-yellow-700 border-4 border-yellow-800 shadow-lg cursor-pointer mt-2 mx-auto flex items-center justify-center"
            whileHover={isActive ? { scale: 1.1 } : {}}
            whileTap={isActive ? { scale: 0.95 } : {}}
            onClick={handlePull}
          >
            <span className="text-yellow-900 font-bold">BURN</span>
          </motion.div>
        </motion.div>
        
        {/* Faíscas que aparecem quando a alavanca é puxada */}
        {isPulled && (
          <div className="absolute top-8 w-full">
            {[...Array(12)].map((_, i) => (
              <motion.div
                key={i}
                className="absolute w-2 h-2 bg-yellow-400 rounded-full"
                initial={{ 
                  x: 0, 
                  y: 0,
                  opacity: 1
                }}
                animate={{ 
                  x: Math.random() * 100 - 50, 
                  y: Math.random() * 100, 
                  opacity: 0,
                  scale: 0
                }}
                transition={{ 
                  duration: 0.5 + Math.random() * 0.5
                }}
                style={{
                  left: `${Math.random() * 100}%`
                }}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  )
} 