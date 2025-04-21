"use client"

import { useState } from 'react'
import { motion } from 'framer-motion'
import Image from 'next/image'
import FlameAnimation from '../ui/flame-animation'

interface TokenInfo {
  id: string
  name: string
  image: string
}

interface BurnSectionProps {
  availableTokens: TokenInfo[]
  selectedToken: TokenInfo | null
  onSelectToken: (token: TokenInfo) => void
  onBurnToken: () => void
  isWalletConnected: boolean
}

export default function BurnSection({
  availableTokens,
  selectedToken,
  onSelectToken,
  onBurnToken,
  isWalletConnected
}: BurnSectionProps) {
  const [showDropdown, setShowDropdown] = useState(false)

  return (
    <div className="bg-card p-6 rounded-xl shadow-lg h-full">
      <div className="flex items-center gap-3 mb-6">
        <h2 className="text-2xl font-bold">Burn Token</h2>
        <FlameAnimation size={20} />
      </div>
      
      {!isWalletConnected ? (
        <div className="text-center py-12 text-muted-foreground">
          Conecte sua carteira para queimar tokens
        </div>
      ) : (
        <>
          <div className="relative mb-6">
            <button
              className="w-full flex items-center justify-between p-3 bg-background rounded-md border border-border"
              onClick={() => setShowDropdown(!showDropdown)}
              disabled={!isWalletConnected}
            >
              <span>{selectedToken ? selectedToken.name : "Selecione o token"}</span>
              <svg 
                width="20" 
                height="20" 
                viewBox="0 0 24 24" 
                fill="none" 
                xmlns="http://www.w3.org/2000/svg"
                className={`transition-transform duration-200 ${showDropdown ? 'rotate-180' : ''}`}
              >
                <path d="M6 9L12 15L18 9" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
            </button>
            
            {showDropdown && (
              <motion.div 
                className="absolute top-full left-0 w-full mt-1 bg-card border border-border rounded-md shadow-lg z-10 max-h-60 overflow-y-auto"
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
              >
                {availableTokens.map(token => (
                  <div 
                    key={token.id} 
                    className="flex items-center gap-3 p-3 hover:bg-secondary cursor-pointer transition-colors"
                    onClick={() => {
                      onSelectToken(token)
                      setShowDropdown(false)
                    }}
                  >
                    <div className="relative w-10 h-10 rounded-full overflow-hidden">
                      <Image 
                        src={token.image} 
                        alt={token.name}
                        fill
                        className="object-cover"
                      />
                    </div>
                    <span>{token.name}</span>
                  </div>
                ))}
              </motion.div>
            )}
          </div>

          {selectedToken && (
            <motion.div 
              className="mt-8 text-center"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
            >
              <div className="relative w-32 h-32 mx-auto mb-6 rounded-lg overflow-hidden border-4 border-burn-light">
                <Image 
                  src={selectedToken.image} 
                  alt={selectedToken.name}
                  fill
                  className="object-cover"
                />
              </div>
              
              <div className="mt-4 bg-muted p-3 rounded-md text-sm">
                <div className="flex justify-between mb-2">
                  <span>ID:</span>
                  <span className="font-medium">{selectedToken.id}</span>
                </div>
                <div className="flex justify-between">
                  <span>Status:</span>
                  <span className="font-medium text-green-500">Pronto para queimar</span>
                </div>
              </div>
              
              <p className="mt-6 text-muted-foreground text-sm">
                Puxe a alavanca central para queimar o token
              </p>
            </motion.div>
          )}
        </>
      )}
    </div>
  )
} 