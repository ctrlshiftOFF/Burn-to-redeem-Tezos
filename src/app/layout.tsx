import type { Metadata } from 'next'
import { Inter } from 'next/font/google'
import './globals.css'
import { TezosProvider } from '@/context/tezos-context'

export const dynamic = 'force-dynamic'

const inter = Inter({ subsets: ['latin'] })

// Tezos network RPC: use NEXT_PUBLIC_TEZOS_RPC_URL in .env (e.g. Shadownet).
// If not set, the app uses mainnet. Restart "npm run dev" after changing .env.
const tezosRpcUrl =
  process.env.NEXT_PUBLIC_TEZOS_RPC_URL ?? 'https://mainnet.api.tez.ie'

export const metadata: Metadata = {
  title: 'Burn to Redeem - Tezos NFT',
  description: 'Burn tokens on the Tezos blockchain and receive exclusive art NFTs',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en">
      <body className={inter.className}>
        <TezosProvider rpcUrl={tezosRpcUrl}>
          {children}
        </TezosProvider>
      </body>
    </html>
  )
} 