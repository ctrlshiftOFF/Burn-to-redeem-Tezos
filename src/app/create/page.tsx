"use client";

import React from 'react';
import { useTezos } from '@/context/tezos-context';
import CreateSchemeForm from '@/components/forms/create-scheme-form';

export default function CreatePage() {
  const { userAddress, isConnected, isConnecting, connectWallet, disconnectWallet } = useTezos();

  return (
    <div className="h-screen bg-black flex flex-col text-[#65ff63] font-mono min-h-0">
      <header className="shrink-0 w-full max-w-6xl mx-auto px-4 py-4 flex justify-between items-center border-b border-[#14532d]">
        <h1 className="text-3xl">Create Scheme</h1>
        <div>
          {!isConnected ? (
            <button
              onClick={connectWallet}
              className="px-6 py-2 bg-green-800 hover:bg-green-700 rounded"
              disabled={isConnecting}
            >
              {isConnecting ? 'Conectando...' : 'Connect Wallet'}
            </button>
          ) : (
            <div className="flex items-center gap-4">
              <span className="text-sm truncate max-w-[180px] sm:max-w-none">{userAddress}</span>
              <button
                onClick={disconnectWallet}
                className="px-4 py-1 bg-red-800 hover:bg-red-700 rounded text-sm shrink-0"
              >
                Disconnect
              </button>
            </div>
          )}
        </div>
      </header>

      <div className="flex-1 min-h-0 overflow-y-auto w-full">
        <div className="max-w-6xl mx-auto p-4 pb-12">
          <CreateSchemeForm />
        </div>
      </div>
    </div>
  );
} 