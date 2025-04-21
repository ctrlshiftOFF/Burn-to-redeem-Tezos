"use client"

import { motion } from 'framer-motion'

interface FlameAnimationProps {
  size?: number
}

export default function FlameAnimation({ size = 30 }: FlameAnimationProps) {
  return (
    <motion.div
      className="relative"
      style={{ width: size, height: size }}
      animate={{ scale: [1, 1.1, 1] }}
      transition={{
        repeat: Infinity,
        duration: 1.5,
        ease: "easeInOut"
      }}
    >
      <svg 
        viewBox="0 0 24 24" 
        fill="none" 
        xmlns="http://www.w3.org/2000/svg"
        className="w-full h-full"
      >
        <motion.path 
          d="M12 22C16.418 22 20 18.418 20 14C20 9.582 16.418 6 12 6C7.582 6 4 9.582 4 14C4 18.418 7.582 22 12 22Z" 
          fill="#FF725C"
        />
        <motion.path 
          d="M12 2C12 2 14 5 14 8C14 11 12 13 10 13C8 13 7 11 7 9C7 7 8 5 10 3C10.5 2.5 11 2.25 11.5 2.1C11.7 2.04 12 2 12 2Z" 
          fill="#FF4136"
          animate={{
            fillOpacity: [0.8, 1, 0.8],
            y: [0, -1, 0]
          }}
          transition={{
            repeat: Infinity,
            duration: 2,
            ease: "easeInOut"
          }}
        />
      </svg>
    </motion.div>
  )
} 