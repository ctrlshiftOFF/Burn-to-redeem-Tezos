import type { Metadata } from 'next'
import { Inter } from 'next/font/google'
import './globals.css'
import { TezosProvider } from '@/context/tezos-context'
import { getRpcUrl } from '@/lib/objkt-endpoint'

export const dynamic = 'force-dynamic'

const inter = Inter({ subsets: ['latin'] })

// Tezos network RPC: use NEXT_PUBLIC_TEZOS_RPC_URL in .env (e.g. Shadownet).
// If not set, we default to Shadownet to avoid accidental mainnet usage.
const tezosRpcUrl = getRpcUrl(process.env.NEXT_PUBLIC_TEZOS_RPC_URL)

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
      <body className={`${inter.className} bg-black`}>
        <TezosProvider rpcUrl={tezosRpcUrl}>
          {children}
        </TezosProvider>
      </body>
    </html>
  )
} 