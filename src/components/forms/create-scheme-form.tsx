import { useState } from 'react';
import { useTezos } from '@/context/tezos-context';

export interface TokenInfo {
  contractAddress: string;
  tokenId: string;
  name: string | null;
  symbol: string | null;
  thumbnailUri: string | null;
  balance: number;
  creators: string[];
}

export interface FormData {
  burnContract: string;
  allowAll: boolean;
  burnTokenId: string;
  burnAmount: number;
  redeemContract: string;
  redeemTokenId: string;
  redeemAmount: number;
  startTime: string;
  endTime: string;
  totalMax: number;
  perAddressMax: number;
  schemeName: string;
  schemeDescription: string;
  schemeImage: File | null;
}

// Componente de formulário para criação de esquemas Burn to Redeem
export default function CreateSchemeForm() {
  "use client";
  
  // Tezos context
  const { tezos, isConnected, isConnecting, connectWallet } = useTezos();

  // Estado do formulário
  const [formData, setFormData] = useState<FormData>({
    burnContract: '',
    allowAll: true,
    burnTokenId: '',
    burnAmount: 1,
    redeemContract: '',
    redeemTokenId: '',
    redeemAmount: 1,
    startTime: '',
    endTime: '',
    totalMax: 0,
    perAddressMax: 0,
    schemeName: '',
    schemeDescription: '',
    schemeImage: null
  });

  // Tokens disponíveis para queima após validação do contrato
  const [availableBurnTokens, setAvailableBurnTokens] = useState<TokenInfo[]>([]);

  // Endereço da instância do artista (se já criada)
  const [artistInstanceAddress, setArtistInstanceAddress] = useState<string | null>(null);

  // Estado de carregamento
  const [loading, setLoading] = useState<boolean>(false);

  // Preview da imagem do esquema
  const [imagePreviewUrl, setImagePreviewUrl] = useState<string | null>(null);

  // Função para atualizar campos de texto, número e select
  function handleChange(
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>
  ) {
    const { name, value, type } = e.target;
    if (type === 'number') {
      setFormData(prev => ({ ...prev, [name]: Number(value) }));
    } else if (type === 'checkbox' || type === 'radio') {
      const checked = (e.target as HTMLInputElement).checked;
      setFormData(prev => ({ ...prev, [name]: checked }));
    } else {
      setFormData(prev => ({ ...prev, [name]: value }));
    }
  }

  // Função para upload e preview de imagem
  function handleImageChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0] || null;
    setFormData(prev => ({ ...prev, schemeImage: file }));
    if (file) {
      const reader = new FileReader();
      reader.onload = () => setImagePreviewUrl(reader.result as string);
      reader.readAsDataURL(file);
    } else {
      setImagePreviewUrl(null);
    }
  }

  // Validar contrato de burn e listar tokens (lógica similar à page.tsx)
  async function validateBurnContract() {
    const { burnContract } = formData;
    if (!burnContract) return;
    const tzktBase = process.env.TZKT_API_URL || 'https://api.tzkt.io';
    try {
      // Buscar definições de token
      const defRes = await fetch(
        `${tzktBase}/v1/tokens?contract=${burnContract}&limit=10000`
      );
      if (!defRes.ok) throw new Error(`Definitions fetch failed ${defRes.status}`);
      const definitions: any[] = await defRes.json();

      // Buscar tokens já queimados (burn address)
      const BURN_ADDRESS = 'tz1burnburnburnburnburnburjAYjjX';
      const balRes = await fetch(
        `${tzktBase}/v1/tokens/balances?account=${BURN_ADDRESS}` +
        `&contract=${burnContract}&balance.gt=0`
      );
      if (!balRes.ok) throw new Error(`Balances fetch failed ${balRes.status}`);
      const balances: any[] = await balRes.json();
      const burnedIds = new Set(balances.map(b => String(b.token.tokenId)));

      // Filtrar tokens não queimados
      const tokens: TokenInfo[] = definitions
        .filter(def => !burnedIds.has(String(def.tokenId)))
        .map(def => ({
          contractAddress: burnContract,
          tokenId: String(def.tokenId),
          name: def.metadata?.name || null,
          symbol: def.metadata?.symbol || null,
          thumbnailUri: (
            def.metadata?.thumbnailUri || def.metadata?.artifactUri || def.metadata?.displayUri ||
            null
          ),
          creators: def.metadata?.creators || [],
          balance: 0
        }));

      setAvailableBurnTokens(tokens);
      setFormData(prev => ({ ...prev, burnTokenId: '' }));
    } catch (err) {
      console.error('Error validating burn contract:', err);
      setAvailableBurnTokens([]);
    }
  }

  // Submissão do form: criar instância (se necessário) e esquema via Taquito
  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!isConnected) {
      await connectWallet();
      return;
    }
    setLoading(true);

    const payload = {
      burn_token_contract: formData.burnContract,
      burn_token_id: formData.allowAll ? undefined : Number(formData.burnTokenId),
      burn_amount: formData.burnAmount,
      reward_token_contract: formData.redeemContract,
      reward_token_id: Number(formData.redeemTokenId),
      reward_amount: formData.redeemAmount,
      start_time: formData.startTime,
      end_time: formData.endTime,
      total_max: formData.totalMax,
      per_address_max: formData.perAddressMax
    };

    try {
      // Se não houver instância
      if (!artistInstanceAddress) {
        const factoryAddress = process.env.NEXT_PUBLIC_FACTORY_CONTRACT_ADDRESS!;
        const factoryContract = await tezos!.wallet.at(factoryAddress);
        const op = await factoryContract.methods.create_instance().send();
        await op.confirmation();
        // TODO: obter endereço real da instância
        const newAddress = 'KT1ARTISTINSTANCE...';
        setArtistInstanceAddress(newAddress);
      }

      if (artistInstanceAddress) {
        const artistContract = await tezos!.wallet.at(artistInstanceAddress);
        const op2 = await artistContract.methods.create_scheme(payload).send();
        await op2.confirmation();
      }

      alert('Scheme created successfully');
    } catch (err) {
      console.error(err);
      alert('Failed to create scheme');
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-6 bg-[#0a290a] p-6 rounded overflow-auto">
      {/* Burn NFT */}
      <section className="flex flex-col gap-2">
        <h2 className="text-xl font-semibold">🔥 Burn NFT</h2>
        <label className="flex flex-col text-sm">
          Contract Address
          <input
            name="burnContract"
            value={formData.burnContract}
            onChange={handleChange}
            placeholder="KT1..."
            className="mt-1 bg-[#0a290a] border border-[#14532d] rounded px-2 py-1 text-[#65ff63]"
            disabled={!isConnected}
          />
        </label>
        <button
          type="button"
          onClick={validateBurnContract}
          className="px-4 py-2 bg-green-800 hover:bg-green-700 rounded text-sm"
          disabled={!isConnected || !formData.burnContract}
        >
          Validate Burn Contract
        </button>
        <div className="flex items-center gap-4">
          <label className="flex items-center space-x-2 text-sm">
            <input
              type="radio"
              name="allowAll"
              value="true"
              checked={formData.allowAll}
              onChange={() => setFormData(prev => ({ ...prev, allowAll: true }))}
            />
            <span>Allow all tokens</span>
          </label>
          <label className="flex items-center space-x-2 text-sm">
            <input
              type="radio"
              name="allowAll"
              value="false"
              checked={!formData.allowAll}
              onChange={() => setFormData(prev => ({ ...prev, allowAll: false }))}
            />
            <span>Specific token</span>
          </label>
        </div>
        {!formData.allowAll && (
          <label className="flex flex-col text-sm">
            Token ID
            <select
              name="burnTokenId"
              value={formData.burnTokenId}
              onChange={handleChange}
              className="mt-1 bg-[#0a290a] border border-[#14532d] rounded px-2 py-1 text-[#65ff63]"
            >
              <option value="">-- Select Token --</option>
              {availableBurnTokens.map(token => (
                <option key={token.tokenId} value={token.tokenId}>
                  {token.name || token.symbol || token.tokenId}
                </option>
              ))}
            </select>
          </label>
        )}
        <label className="flex flex-col text-sm">
          Amount per burn
          <input
            type="number"
            name="burnAmount"
            value={formData.burnAmount}
            onChange={handleChange}
            min={1}
            className="mt-1 bg-[#0a290a] border border-[#14532d] rounded px-2 py-1 text-[#65ff63]"
          />
        </label>
      </section>
      {/* Reward NFT */}
      <section className="flex flex-col gap-2">
        <h2 className="text-xl font-semibold">🎁 Reward NFT</h2>
        <label className="flex flex-col text-sm">
          Contract Address
          <input
            name="redeemContract"
            value={formData.redeemContract}
            onChange={handleChange}
            placeholder="KT1..."
            className="mt-1 bg-[#0a290a] border border-[#14532d] rounded px-2 py-1 text-[#65ff63]"
            disabled={!isConnected}
          />
        </label>
        <label className="flex flex-col text-sm">
          Token ID
          <input
            type="number"
            name="redeemTokenId"
            value={formData.redeemTokenId}
            onChange={handleChange}
            className="mt-1 bg-[#0a290a] border border-[#14532d] rounded px-2 py-1 text-[#65ff63]"
          />
        </label>
        <label className="flex flex-col text-sm">
          Amount per reward
          <input
            type="number"
            name="redeemAmount"
            value={formData.redeemAmount}
            onChange={handleChange}
            min={1}
            className="mt-1 bg-[#0a290a] border border-[#14532d] rounded px-2 py-1 text-[#65ff63]"
          />
        </label>
      </section>
      {/* Time Window */}
      <section className="flex flex-col gap-2">
        <h2 className="text-xl font-semibold">⏳ Time Window</h2>
        <label className="flex flex-col text-sm">
          Start Time
          <input
            type="datetime-local"
            name="startTime"
            value={formData.startTime}
            onChange={handleChange}
            className="mt-1 bg-[#0a290a] border border-[#14532d] rounded px-2 py-1 text-[#65ff63]"
          />
        </label>
        <label className="flex flex-col text-sm">
          End Time
          <input
            type="datetime-local"
            name="endTime"
            value={formData.endTime}
            onChange={handleChange}
            className="mt-1 bg-[#0a290a] border border-[#14532d] rounded px-2 py-1 text-[#65ff63]"
          />
        </label>
      </section>
      {/* Limits */}
      <section className="flex flex-col gap-2">
        <h2 className="text-xl font-semibold">📊 Limits</h2>
        <label className="flex flex-col text-sm">
          Total max
          <input
            type="number"
            name="totalMax"
            value={formData.totalMax}
            onChange={handleChange}
            min={0}
            className="mt-1 bg-[#0a290a] border border-[#14532d] rounded px-2 py-1 text-[#65ff63]"
          />
        </label>
        <label className="flex flex-col text-sm">
          Max per address
          <input
            type="number"
            name="perAddressMax"
            value={formData.perAddressMax}
            onChange={handleChange}
            min={0}
            className="mt-1 bg-[#0a290a] border border-[#14532d] rounded px-2 py-1 text-[#65ff63]"
          />
        </label>
      </section>
      {/* Metadata */}
      <section className="flex flex-col gap-2">
        <h2 className="text-xl font-semibold">📝 Metadata</h2>
        <label className="flex flex-col text-sm">
          Name
          <input
            type="text"
            name="schemeName"
            value={formData.schemeName}
            onChange={handleChange}
            className="mt-1 bg-[#0a290a] border border-[#14532d] rounded px-2 py-1 text-[#65ff63]"
          />
        </label>
        <label className="flex flex-col text-sm">
          Description
          <textarea
            name="schemeDescription"
            value={formData.schemeDescription}
            onChange={handleChange}
            rows={3}
            className="mt-1 bg-[#0a290a] border border-[#14532d] rounded px-2 py-1 text-[#65ff63]"
          />
        </label>
        <label className="flex flex-col text-sm">
          Image
          <input
            type="file"
            name="schemeImage"
            accept="image/*"
            onChange={handleImageChange}
            className="mt-1 text-sm text-[#65ff63]"
          />
        </label>
        {imagePreviewUrl && (
          <img src={imagePreviewUrl} alt="Preview" className="mt-2 h-24 w-auto rounded" />
        )}
      </section>
      {/* Submit */}
      <button
        type="submit"
        className="mt-4 px-6 py-2 bg-green-800 hover:bg-green-700 rounded disabled:opacity-50"
        disabled={loading}
      >
        {loading ? 'Creating...' : 'Create Scheme'}
      </button>
    </form>
  );
}
 