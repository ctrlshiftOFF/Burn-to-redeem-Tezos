# Burn to Redeem - Tezos

Este projeto implementa uma interface para **Burn to Redeem** na blockchain Tezos: os utilizadores queimam tokens específicos (FA2) e resgatam outros tokens em troca, através de um contrato **Factory** que gere campanhas por `campaign_id`.

## Características

- **Factory on-chain:** Criar campanhas via `create_and_deposit` (taxa de plataforma configurável), queimar e resgatar por campanha
- **Página por campanha:** Link partilhável `/burn/[campaign_id]` — dados da campanha lidos do contrato (get_campaign, get_redeem_credits)
- **Create (wizard):** Formulário em `/create` com coleções/tokens do objkt.com; mesmo contrato FA2 para burn e reward; tokens de burn não selecionáveis como reward
- Interface moderna com animações, painéis LCD e componentes 3D
- **Simulação:** Modo sem chain (localStorage) para preview do esquema na home
- **Shadownet:** Deploy e testes na testnet Shadownet; fallback RPC quando o TzKT não devolve balances (ex.: Shadownet)

## Tecnologias Utilizadas

- Next.js 14
- React 18
- TypeScript
- Tailwind CSS
- Three.js / React Three Fiber
- Framer Motion
- Taquito (Tezos SDK)

## Desenvolvendo

1. Clone o repositório
2. Instale as dependências: `npm install`
3. Execute o servidor de desenvolvimento: `npm run dev`

## Utilizando Modelos 3D (GLB)

Este projeto suporta a utilização de modelos 3D no formato GLB através da biblioteca `@react-three/drei`.

### Como adicionar modelos GLB:

1. **Prepare seu arquivo GLB**:
   - Otimize o modelo para web (tamanho e complexidade reduzidos)
   - Certifique-se de que as texturas estão corretamente incorporadas

2. **Adicione o arquivo ao projeto**:
   - Coloque os arquivos GLB na pasta `public/models/`
   - Por exemplo: `public/models/lever.glb`

3. **Carregue o modelo em um componente**:

```tsx
import { useGLTF } from '@react-three/drei'

function MyModel() {
  const { scene, nodes, materials } = useGLTF('/models/my-model.glb')
  
  return (
    <group>
      <primitive object={scene.clone()} />
    </group>
  )
}

// Pré-carregue o modelo para melhor performance
useGLTF.preload('/models/my-model.glb')
```

4. **Animando o modelo**:

```tsx
import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import * as THREE from 'three'

function AnimatedModel() {
  const modelRef = useRef<THREE.Group>(null)
  const { scene } = useGLTF('/models/my-model.glb')
  
  // Animação básica - rotação
  useFrame((state) => {
    if (modelRef.current) {
      modelRef.current.rotation.y = state.clock.getElapsedTime() * 0.2
    }
  })
  
  return (
    <group ref={modelRef}>
      <primitive object={scene.clone()} />
    </group>
  )
}
```

### Dicas para trabalhar com GLB

- Use o [Blender](https://www.blender.org/) para criar ou editar modelos 3D
- Exporte como GLB com a opção "Draco compression" para reduzir o tamanho do arquivo
- Mantenha os modelos simples para melhor performance em dispositivos móveis
- Considere usar níveis de detalhe (LODs) para modelos complexos

## Rotas principais

| Rota | Descrição |
|------|-----------|
| `/` | Home — Burn-to-Redeem em modo simulação (localStorage) ou com dados do contexto |
| `/create` | Wizard para criar esquema/campanha — submete ao Factory (`create_and_deposit`) ou guarda simulação |
| `/burn/[campaign_id]` | Página de queimar/resgatar para uma campanha — dados do Factory, burn/redeem on-chain |

## Documentação

A documentação (arquitetura, setup, deploy, taxa de plataforma, roadmap) está em [docs/](docs/). Índice: [docs/README.md](docs/README.md).

## Licença

[MIT](LICENSE)

---

*Burn-to-Redeem Tezos · [ctrlshiftOFF](https://github.com/ctrlshiftOFF) · 2026-02-17* 