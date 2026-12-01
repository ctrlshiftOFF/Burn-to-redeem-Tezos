"use client"

import { motion } from 'framer-motion'
import type { ComponentProps } from 'react'

type MotionPathProps = ComponentProps<typeof motion.path>

const rayInitial = { pathLength: 0, opacity: 0 } as unknown as MotionPathProps['initial']
const rayAnimate = {
  pathLength: [0, 1, 0],
  opacity: [0, 1, 0],
  strokeWidth: [0.2, 0.8, 0.2],
} as unknown as MotionPathProps['animate']

interface EnergyEffectProps {
  isActive: boolean
}

export default function EnergyEffect({ isActive }: EnergyEffectProps) {
  if (!isActive) return null
  
  return (
    <div className="absolute inset-0 overflow-hidden pointer-events-none z-20">
      {/* Electric ray effects */}
      <svg
        className="absolute w-full h-full"
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
      >
        {/* Electric rays */}
        {[...Array(5)].map((_, i) => (
          <motion.path
            key={i}
            d={`M ${50} ${50} L ${40 + Math.random() * 20} ${Math.random() * 50}`}
            stroke="#FFDD00"
            strokeWidth="0.5"
            fill="none"
            initial={rayInitial}
            animate={rayAnimate}
            transition={{
              duration: 0.8,
              repeat: Infinity,
              repeatType: "loop",
              ease: "easeInOut",
              delay: i * 0.2,
              repeatDelay: Math.random() * 2
            }}
          />
        ))}
      </svg>
      
      {/* Energy circles */}
      <div className="absolute left-1/2 top-1/2 transform -translate-x-1/2 -translate-y-1/2">
        <motion.div 
          className="w-20 h-20 rounded-full bg-yellow-400 opacity-30"
          animate={{ 
            scale: [1, 1.5, 1],
            opacity: [0.1, 0.3, 0.1],
          }}
          transition={{ 
            duration: 2,
            repeat: Infinity,
            repeatType: "reverse",
          }}
        />
        
        <motion.div 
          className="absolute inset-0 w-20 h-20 rounded-full bg-red-500 opacity-20"
          animate={{ 
            scale: [0.8, 1.2, 0.8],
            opacity: [0.1, 0.2, 0.1],
          }}
          transition={{ 
            duration: 1.5,
            repeat: Infinity,
            repeatType: "reverse",
            delay: 0.5
          }}
        />
      </div>
      
      {/* Energy particles */}
      <div className="absolute inset-0">
        {[...Array(20)].map((_, i) => (
          <motion.div
            key={i}
            className="absolute w-1 h-1 bg-yellow-300 rounded-full"
            style={{
              left: `${Math.random() * 100}%`,
              top: `${Math.random() * 100}%`,
            }}
            animate={{
              x: [0, Math.random() * 40 - 20],
              y: [0, Math.random() * 40 - 20],
              opacity: [0, 0.8, 0],
              scale: [0, 1, 0],
            }}
            transition={{
              duration: 1 + Math.random() * 2,
              repeat: Infinity,
              repeatType: "loop",
              delay: Math.random() * 2,
            }}
          />
        ))}
      </div>
    </div>
  )
} 