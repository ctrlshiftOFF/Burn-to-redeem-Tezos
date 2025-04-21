"use client";

import React, { useState, useEffect } from 'react';
import { useTezos } from '@/context/tezos-context';
import Image from 'next/image';

// Converter URI IPFS para gateway HTTP
const resolveUri = (uri: string) => uri.startsWith('ipfs://')
  ? uri.replace(/^ipfs:\/\//, 'https://ipfs.io/ipfs/')
  : uri;

export default function CreatePage() {
  const {
    userAddress,
    isConnected,
    isConnecting,
    connectWallet,
    disconnectWallet,
  } = useTezos();

  // Contract input manual
  const [burnContract, setBurnContract] = useState('');
  // NFTs disponíveis para queima no contrato selecionado
  const [availableBurnTokens, setAvailableBurnTokens] = useState<typeof walletTokens>([]);
  const [burnTokenId, setBurnTokenId] = useState('');
  const [redeemContract, setRedeemContract] = useState('');
  const [redeemTokenId, setRedeemTokenId] = useState('');
  const [loading, setLoading] = useState(false);

  // Estado para tokens da wallet (para outros usos)
  const [walletTokens, setWalletTokens] = useState<Array<{
    contractAddress: string;
    tokenId: string;
    symbol: string | null;
    name: string | null;
    thumbnailUri: string | null;
    balance: number;
    creators: string[];
  }>>([]);

  // Fetch all tokens owned
  useEffect(() => {
    if (!isConnected || !userAddress) {
      console.log('Wallet não conectada ou sem endereço');
      setWalletTokens([]);
      return;
    }

    async function loadTokens() {
      try {
        const res = await fetch(`/api/wallet/${userAddress}/tokens`);
        const data = await res.json();
        console.log('Fetched wallet tokens:', data);
        setWalletTokens(data);
      } catch (err) {
        console.error('Error loading wallet tokens', err);
      }
    }
    loadTokens();
  }, [isConnected, userAddress]);

  // Debug: exibir tokens no console
  console.log('walletTokens state:', walletTokens);

  // Endereço de wallet de burn (tokens a ocultar)
  const BURN_ADDRESS = 'tz1burnburnburnburnburnburjAYjjX';

  async function validateBurnContract() {
    if (!burnContract) return;
    const tzktBase = process.env.TZKT_API_URL || 'https://api.tzkt.io';
    try {
      // 1. Buscar definições de tokens no contrato
      const defRes = await fetch(
        `${tzktBase}/v1/tokens?contract=${burnContract}&limit=10000`
      );
      if (!defRes.ok) throw new Error(`Definitions fetch failed ${defRes.status}`);
      const definitions: any[] = await defRes.json();

      // 2. Buscar tokens já queimados nesta burn address
      const balRes = await fetch(
        `${tzktBase}/v1/tokens/balances?account=${BURN_ADDRESS}` +
          `&contract=${burnContract}&balance.gt=0`
      );
      if (!balRes.ok) throw new Error(`Balances fetch failed ${balRes.status}`);
      const balances: any[] = await balRes.json();
      const burnedIds = new Set(balances.map(b => String(b.token.tokenId)));

      // 3. Montar lista final de tokens não queimados
      const tokens = definitions
        .filter(def => !burnedIds.has(String(def.tokenId)))
        .map(def => ({
          contractAddress: burnContract,
          tokenId: String(def.tokenId),
          name: def.metadata?.name || null,
          symbol: def.metadata?.symbol || null,
          thumbnailUri:
            def.metadata?.thumbnailUri ||
            def.metadata?.artifactUri ||
            def.metadata?.displayUri ||
            null,
          creators: def.metadata?.creators || [],
          balance: 0
        }));

      setAvailableBurnTokens(tokens);
      setBurnTokenId('');
    } catch (error) {
      console.error('Error validating contract tokens:', error);
      setAvailableBurnTokens([]);
    }
  }

  async function handleCreate() {
    if (!isConnected) {
      connectWallet();
      return;
    }
    setLoading(true);
    try {
      // TODO: chamar API para salvar configuração
      console.log('Setup:', { burnContract, burnTokenId, redeemContract, redeemTokenId });
      // você pode usar fetch('/api/setup', { method: 'POST', body: JSON.stringify({ ... }) })
      alert('Configuração criada com sucesso');
    } catch (err) {
      console.error(err);
      alert('Falha ao criar configuração');
    } finally {
      setLoading(false);
    }
  }

  // Modo de permissão de burn
  const [allowAll, setAllowAll] = useState(true);

  return (
    <div className="h-screen bg-black flex flex-col items-center p-4 text-[#65ff63] font-mono">
      {/* Header com título e wallet menu */}
      <header className="w-full max-w-6xl flex justify-between items-center mb-8">
        <h1 className="text-3xl">Create Setup</h1>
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

      {/* Layout com colunas de tamanho igual */}
      <div className="flex w-full max-w-6xl h-full gap-8">
        {/* Coluna de configuração */}
        <div className="w-1/2 flex flex-col gap-6 p-4 bg-[#0a290a] rounded overflow-auto">
          {/* Input manual de contrato de burn */}
          <div className="flex items-end gap-2">
            <label className="flex-1 flex flex-col text-sm">
              Burn Contract Address
              <input
                type="text"
                value={burnContract}
                onChange={e => setBurnContract(e.target.value)}
                placeholder="KT1..."
                className="mt-1 bg-[#0a290a] border border-[#14532d] px-2 py-1 rounded text-[#65ff63]"
                disabled={!isConnected}
              />
            </label>
            <button
              onClick={validateBurnContract}
              className="px-4 py-2 bg-green-800 hover:bg-green-700 rounded text-sm"
              disabled={!isConnected || !burnContract}
            >
              Validate
            </button>
          </div>

          {/* Modo de permissão de burn */}
          <div className="flex items-center gap-4">
            <label className="flex items-center space-x-2 text-sm">
              <input
                type="radio"
                name="burnMode"
                value="all"
                checked={allowAll}
                onChange={() => setAllowAll(true)}
              />
              <span>Permitir todos os tokens</span>
            </label>
            <label className="flex items-center space-x-2 text-sm">
              <input
                type="radio"
                name="burnMode"
                value="single"
                checked={!allowAll}
                onChange={() => setAllowAll(false)}
              />
              <span>Permitir token específico</span>
            </label>
          </div>
          {/* Dependendo do modo, escolher token */}
          {!allowAll && (
            <label className="flex flex-col text-sm">
              Escolha o Token para Queimar
              <select
                value={burnTokenId}
                onChange={e => setBurnTokenId(e.target.value)}
                className="mt-1 bg-[#0a290a] border border-[#14532d] px-2 py-1 rounded text-[#65ff63]"
                disabled={!isConnected || !burnContract}
              >
                <option value="">-- Selecione Token --</option>
                {availableBurnTokens.map(token => (
                  <option key={token.tokenId} value={token.tokenId}>
                    {token.name || token.symbol || token.tokenId}
                  </option>
                ))}
              </select>
            </label>
          )}

          {/* Campos de Redeem e Create */}
          <div className="flex flex-col gap-4">
            <label className="flex flex-col text-sm">
              Redeem Contract Address
              <input
                type="text"
                value={redeemContract}
                onChange={e => setRedeemContract(e.target.value)}
                placeholder="KT1..."
                className="mt-1 bg-[#0a290a] border border-[#14532d] px-2 py-1 rounded text-[#65ff63]"
                disabled={!isConnected}
              />
            </label>

            <label className="flex flex-col text-sm">
              Redeem Token ID
              <input
                type="text"
                value={redeemTokenId}
                onChange={e => setRedeemTokenId(e.target.value)}
                placeholder="e.g. 456"
                className="mt-1 bg-[#0a290a] border border-[#14532d] px-2 py-1 rounded text-[#65ff63]"
                disabled={!isConnected}
              />
            </label>

            <button
              onClick={handleCreate}
              disabled={!isConnected || loading}
              className="mt-4 px-6 py-2 bg-green-800 hover:bg-green-700 rounded disabled:opacity-50"
            >
              {loading ? 'Creating...' : 'Create Setup'}
            </button>
          </div>
        </div>
        {/* Coluna lateral de NFTs disponíveis */}
        <div className="w-1/2 flex flex-col gap-4 p-4 bg-[#0a290a] rounded overflow-auto">
          {/* Lista de NFTs disponíveis para queima naquele contrato */}
          {availableBurnTokens.length > 0 && (
            <div className="w-full mb-6">
              <h2 className="text-lg mb-2">Selecione NFT para Queimar</h2>
              <ul className="flex flex-col gap-4">
                {availableBurnTokens.map(token => (
                  <li
                    key={`${token.contractAddress}-${token.tokenId}`}
                    onClick={() => setBurnTokenId(token.tokenId)}
                    className={`cursor-pointer flex items-center bg-[#0a290a] p-4 rounded hover:bg-[#14532d] transition-colors ${
                      burnTokenId === token.tokenId ? 'ring-2 ring-green-500' : ''
                    }`}
                  >
                    {/* Imagem */}
                    {token.thumbnailUri ? (
                      <Image
                        src={resolveUri(token.thumbnailUri)}
                        alt={token.name || token.symbol || token.tokenId}
                        unoptimized
                        width={100}
                        height={100}
                        className="object-contain mr-4"
                      />
                    ) : (
                      <div className="h-24 w-24 mr-4 flex items-center justify-center bg-[#14532d]">
                        <span className="text-sm">NFT {token.tokenId}</span>
                      </div>
                    )}
                    {/* Detalhes */}
                    <div className="flex-1 text-sm overflow-hidden">
                      <p className="font-bold truncate">{token.name || token.symbol || `#${token.tokenId}`}</p>
                      <p className="truncate">ID: {token.tokenId}</p>
                      <p className="truncate">Contr: {token.contractAddress}</p>
                      <p>Qty: {token.balance}</p>
                    </div>
                  </li>
                ))}
              </ul>
              {/* Botão para autorizar burn do token selecionado */}
              {burnTokenId && (
                <button
                  onClick={() => alert(`Autorizar burn do token ${burnTokenId}`)}
                  className="mt-4 px-4 py-2 bg-red-600 hover:bg-red-500 rounded text-white"
                >
                  Autorizar Burn desse Token
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
} 