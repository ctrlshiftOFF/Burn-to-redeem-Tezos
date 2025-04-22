"use client";

import React from 'react';
import { useTezos } from '@/context/tezos-context';
import CreateSchemeForm from '@/components/forms/create-scheme-form';

export default function CreatePage() {
  const { userAddress, isConnected, isConnecting, connectWallet, disconnectWallet } = useTezos();

  return (
    <div className="h-screen bg-black flex flex-col items-center p-4 text-[#65ff63] font-mono">
      <header className="w-full max-w-6xl flex justify-between items-center mb-8">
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
              <span>{userAddress}</span>
              <button
                onClick={disconnectWallet}
                className="px-4 py-1 bg-red-800 hover:bg-red-700 rounded text-sm"
              >
                Disconnect
              </button>
            </div>
          )}
        </div>
      </header>

      <div className="w-full max-w-6xl p-4">
        <CreateSchemeForm />
      </div>
    </div>
  );
} 