import BurnRedeemInterface from '@/components/burn-redeem-interface'
import { Suspense } from 'react'

export default function Home() {
  return (
    <main className="min-h-screen flex flex-col bg-[#03622c]">
      {/* Cabeçalho simplificado sem botão de wallet */}

      <Suspense fallback={<div className="w-full h-screen flex items-center justify-center text-white">Carregando...</div>}>
        <BurnRedeemInterface />
      </Suspense>
    </main>
  )
} 