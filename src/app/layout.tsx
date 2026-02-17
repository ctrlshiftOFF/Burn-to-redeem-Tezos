import type { Metadata } from 'next'
import { Inter } from 'next/font/google'
import './globals.css'
import { TezosProvider } from '@/context/tezos-context'

export const dynamic = 'force-dynamic'

const inter = Inter({ subsets: ['latin'] })

// RPC da rede Tezos: use NEXT_PUBLIC_TEZOS_RPC_URL no .env (ex.: Shadownet).
// If not set, the app uses mainnet. Restart "npm run dev" after changing .env.
const tezosRpcUrl =
  process.env.NEXT_PUBLIC_TEZOS_RPC_URL ?? 'https://mainnet.api.tez.ie'

export const metadata: Metadata = {
  title: 'Burn to Redeem - Tezos NFT',
  description: 'Queime tokens na blockchain Tezos e receba NFTs de arte exclusivas',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="pt">
      <body className={inter.className}>
        <TezosProvider rpcUrl={tezosRpcUrl}>
          {children}
        </TezosProvider>
      </body>
    </html>
  )
} 