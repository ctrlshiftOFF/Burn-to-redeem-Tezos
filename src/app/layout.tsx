import type { Metadata } from 'next'
import { Inter } from 'next/font/google'
import './globals.css'
import { TezosProvider } from '@/context/tezos-context'

export const dynamic = 'force-dynamic'

const inter = Inter({ subsets: ['latin'] })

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
        <TezosProvider>
          {children}
        </TezosProvider>
      </body>
    </html>
  )
} 