"use client"

import { motion } from 'framer-motion'
import { useTezos } from '@/context/tezos-context'

interface WalletConnectButtonProps {
  className?: string
}

export default function WalletConnectButton({ className = '' }: WalletConnectButtonProps) {
  const { isConnected, isConnecting, connectWallet, disconnectWallet } = useTezos()
  
  const handleClick = () => {
    if (isConnected) {
      disconnectWallet()
    } else {
      connectWallet()
    }
  }
  
  return (
    <motion.button
      className={`px-4 py-2 rounded-md font-medium text-sm transition-colors ${
        isConnected 
          ? 'bg-tezos-dark text-primary-foreground' 
          : 'bg-tezos text-primary-foreground hover:bg-tezos-dark'
      } ${className}`}
      whileHover={{ scale: 1.05 }}
      whileTap={{ scale: 0.95 }}
      onClick={handleClick}
      disabled={isConnecting}
    >
      {isConnecting ? 'Conectando...' : isConnected ? 'Carteira Conectada' : 'Conectar Carteira'}
    </motion.button>
  )
} 