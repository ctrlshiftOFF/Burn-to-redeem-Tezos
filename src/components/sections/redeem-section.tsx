"use client"

import { motion } from 'framer-motion'
import Image from 'next/image'

interface TokenInfo {
  id: string
  name: string
  image: string
}

interface RedeemSectionProps {
  redeemableToken: TokenInfo | null
  isWalletConnected: boolean
}

export default function RedeemSection({
  redeemableToken,
  isWalletConnected
}: RedeemSectionProps) {
  return (
    <div className="bg-card p-6 rounded-xl shadow-lg h-full">
      <h2 className="text-2xl font-bold mb-6">Redeem</h2>
      <div className="mb-4">
        <h3 className="text-lg text-muted-foreground mb-2">Receive Token</h3>
        <div className="bg-background p-4 rounded-md">
          {!isWalletConnected ? (
            <div className="text-center py-12 text-muted-foreground">
              Connect your wallet to see available tokens
            </div>
          ) : !redeemableToken ? (
            <div className="text-center py-12 text-muted-foreground">
              Selecione um token para queimar primeiro
            </div>
          ) : (
            <motion.div
              className="text-center"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5 }}
            >
              <div className="relative w-48 h-48 mx-auto mb-6 rounded-lg overflow-hidden border-4 border-tezos">
                <Image 
                  src={redeemableToken.image} 
                  alt={redeemableToken.name}
                  fill
                  className="object-cover"
                />
              </div>
              <h4 className="text-xl font-semibold mb-2">{redeemableToken.name}</h4>
              <p className="text-muted-foreground">NFT Arte Exclusiva</p>
              
              <div className="mt-6 bg-muted p-3 rounded-md text-sm">
                <div className="flex justify-between mb-2">
                  <span>Raridade:</span>
                  <span className="font-medium text-primary">Rara</span>
                </div>
                <div className="flex justify-between">
                  <span>Collection:</span>
                  <span className="font-medium">NFT Arte Tezos</span>
                </div>
              </div>
            </motion.div>
          )}
        </div>
      </div>
      
      <div className="mt-auto pt-4">
        <div className="border-t border-border pt-4">
          <h3 className="text-sm font-medium mb-2">Receba diretamente na sua carteira</h3>
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-tezos rounded-md flex items-center justify-center text-white">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M12 22C17.5228 22 22 17.5228 22 12C22 6.47715 17.5228 2 12 2C6.47715 2 2 6.47715 2 12C2 17.5228 6.47715 22 12 22Z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                <path d="M12 16V12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                <path d="M12 8H12.01" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
            </div>
            <span className="text-sm text-muted-foreground">The token will be transferred automatically after burning</span>
          </div>
        </div>
      </div>
    </div>
  )
} 