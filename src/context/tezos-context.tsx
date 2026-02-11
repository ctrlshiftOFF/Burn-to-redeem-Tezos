"use client"

import React, { createContext, useContext, useState, useEffect, useRef, ReactNode } from 'react'
import { TezosToolkit } from '@taquito/taquito'
import { BeaconWallet } from '@taquito/beacon-wallet'
import { NetworkType } from '@airgap/beacon-sdk'

// Instâncias singleton para evitar "WalletConnect Core is already initialized" (double init no Strict Mode)
let sharedTezos: TezosToolkit | null = null
let sharedWallet: BeaconWallet | null = null
let sharedRpcUrl: string | null = null

// Tipos
export interface NFTToken {
  id: string
  name: string
  image: string
}

interface TezosContextType {
  tezos: TezosToolkit | null
  wallet: BeaconWallet | null
  userAddress: string | null
  isConnected: boolean
  isConnecting: boolean
  connectWallet: () => Promise<void>
  disconnectWallet: () => Promise<void>
  burnableTokens: NFTToken[]
  redeemableTokens: NFTToken[]
  burnToken: (tokenId: string) => Promise<void>
  redeemToken: (tokenId: string) => Promise<void>
  error: string | null
}

interface TezosProviderProps {
  children: ReactNode
  rpcUrl?: string
  nftContractAddress?: string
}

// Criando o contexto
const TezosContext = createContext<TezosContextType | null>(null)

// Hook personalizado para usar o contexto
export function useTezos() {
  const context = useContext(TezosContext)
  if (!context) {
    throw new Error('useTezos deve ser usado dentro de um TezosProvider')
  }
  return context
}

// Provider do contexto
export function TezosProvider({ 
  children, 
  rpcUrl = 'https://mainnet.api.tez.ie', 
  nftContractAddress = 'KT1...' // Substitua pelo endereço real do contrato
}: TezosProviderProps) {
  const [tezos, setTezos] = useState<TezosToolkit | null>(null)
  const [wallet, setWallet] = useState<BeaconWallet | null>(null)
  const [userAddress, setUserAddress] = useState<string | null>(null)
  const [isConnected, setIsConnected] = useState<boolean>(false)
  const [isConnecting, setIsConnecting] = useState<boolean>(false)
  const [error, setError] = useState<string | null>(null)
  const [burnableTokens, setBurnableTokens] = useState<NFTToken[]>([])
  const [redeemableTokens, setRedeemableTokens] = useState<NFTToken[]>([])

  // Inicializar o Tezos Toolkit e Beacon Wallet (uma única vez para evitar double init do WalletConnect)
  useEffect(() => {
    const initTezos = async () => {
      try {
        let tezosInstance = sharedTezos
        let walletInstance = sharedWallet
        if (!walletInstance || sharedRpcUrl !== rpcUrl) {
          tezosInstance = new TezosToolkit(rpcUrl)
          walletInstance = new BeaconWallet({ name: 'Burn-to-Redeem App' })
          tezosInstance.setWalletProvider(walletInstance)
          sharedTezos = tezosInstance
          sharedWallet = walletInstance
          sharedRpcUrl = rpcUrl
        }
        setTezos(tezosInstance)
        setWallet(walletInstance)
        const activeAccount = await walletInstance.client.getActiveAccount()
        if (activeAccount) {
          const userAddr = await walletInstance.getPKH()
          setUserAddress(userAddr)
          setIsConnected(true)
          fetchUserTokens(userAddr)
        }
      } catch (err) {
        console.error("Erro ao inicializar Tezos:", err)
        setError("Falha ao inicializar a conexão com Tezos")
      }
    }
    initTezos()
  }, [rpcUrl])

  // Conectar wallet
  const connectWallet = async () => {
    if (!wallet || !tezos) {
      setError("Tezos não inicializado")
      return
    }
    
    try {
      setIsConnecting(true)
      setError(null)
      
      await wallet.requestPermissions({
        network: {
          type: 'mainnet' as any
        }
      })
      
      const userAddr = await wallet.getPKH()
      setUserAddress(userAddr)
      setIsConnected(true)
      
      // Buscar tokens do usuário
      await fetchUserTokens(userAddr)
      
    } catch (err) {
      console.error("Erro ao conectar wallet:", err)
      setError("Falha ao conectar com a wallet")
    } finally {
      setIsConnecting(false)
    }
  }
  
  // Desconectar wallet
  const disconnectWallet = async () => {
    if (!wallet) return
    
    try {
      await wallet.clearActiveAccount()
      setUserAddress(null)
      setIsConnected(false)
      setBurnableTokens([])
      setRedeemableTokens([])
    } catch (err) {
      console.error("Erro ao desconectar wallet:", err)
      setError("Falha ao desconectar wallet")
    }
  }
  
  // Buscar tokens do usuário
  const fetchUserTokens = async (address: string) => {
    if (!tezos) {
      setError("Tezos não inicializado")
      return
    }
    
    try {
      setError(null)
      
      // Implementação real: buscar tokens do contrato
      // const contract = await tezos.wallet.at(nftContractAddress)
      // const storage = await contract.storage()
      // Buscar tokens do usuário a partir do storage
      
      // Mock de tokens para exemplo
      const mockBurnableTokens: NFTToken[] = [
        { id: "1", name: "NFT #1", image: "/placeholder-nft-1.png" },
        { id: "2", name: "NFT #2", image: "/placeholder-nft-2.png" },
        { id: "3", name: "NFT #3", image: "/placeholder-nft-3.png" }
      ]
      
      const mockRedeemableTokens: NFTToken[] = [
        { id: "101", name: "Redeemable #101", image: "/placeholder-nft-4.png" },
        { id: "102", name: "Redeemable #102", image: "/placeholder-nft-5.png" }
      ]
      
      setBurnableTokens(mockBurnableTokens)
      setRedeemableTokens(mockRedeemableTokens)
      
    } catch (err) {
      console.error("Erro ao buscar tokens:", err)
      setError("Falha ao buscar tokens")
    }
  }
  
  // Queimar token
  const burnToken = async (tokenId: string) => {
    if (!tezos || !wallet || !isConnected) {
      setError("Tezos não inicializado ou wallet não conectada")
      return
    }
    
    try {
      setError(null)
      
      // Implementação real: chamar o método burn do contrato
      const contract = await tezos.wallet.at(nftContractAddress)
      
      // Garantir que a wallet esteja pronta para interagir
      await wallet.client.getActiveAccount()
      
      // A implementação exata depende da interface do contrato
      // Forçar solicitar permissão novamente antes da operação 
      // (isso garante que a wallet solicite assinatura)
      await wallet.requestPermissions({
        network: {
          type: 'mainnet' as any
        }
      })
      
      // Executar a operação de queima com opção de confirmar operação
      const operation = await contract.methods.burn(tokenId).send({
        amount: 0,
        mutez: true,
        storageLimit: 350,
        gasLimit: 10000,
      })
      
      // Aguardar confirmação
      await operation.confirmation(1)
      
      // Atualizar lista de tokens após queima
      if (userAddress) {
        await fetchUserTokens(userAddress)
      }
      
    } catch (err) {
      console.error("Erro ao queimar token:", err)
      setError("Falha na transação de queima")
      throw err
    }
  }
  
  // Resgatar token
  const redeemToken = async (tokenId: string) => {
    if (!tezos || !wallet || !isConnected) {
      setError("Tezos não inicializado ou wallet não conectada")
      return
    }
    
    try {
      setError(null)
      
      // Implementação real: chamar o método redeem do contrato
      const contract = await tezos.wallet.at(nftContractAddress)
      
      // A implementação exata depende da interface do contrato
      const operation = await contract.methods.redeem(tokenId).send()
      
      // Aguardar confirmação
      await operation.confirmation(1)
      
      // Atualizar lista de tokens após resgate
      if (userAddress) {
        await fetchUserTokens(userAddress)
      }
      
    } catch (err) {
      console.error("Erro ao resgatar token:", err)
      setError("Falha na transação de resgate")
      throw err
    }
  }

  const value = {
    tezos,
    wallet,
    userAddress,
    isConnected,
    isConnecting,
    connectWallet,
    disconnectWallet,
    burnableTokens,
    redeemableTokens,
    burnToken,
    redeemToken,
    error
  }

  return <TezosContext.Provider value={value}>{children}</TezosContext.Provider>
} 