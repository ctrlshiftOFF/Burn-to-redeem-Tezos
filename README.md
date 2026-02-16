# Burn to Redeem - Tezos

Este projeto implementa uma interface para "Burn to Redeem" usando a blockchain Tezos, onde os usuários podem queimar tokens específicos para receber outros tokens em troca.

## Características

- Interface de usuário moderna e interativa
- Animações e efeitos visuais imersivos
- Integração com Tezos blockchain
- Componentes 3D interativos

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

## Documentação

A documentação do projeto (arquitetura, setup, deploy, roadmap) está em [docs/](docs/). Ver [docs/README.md](docs/README.md) para o índice.

## Licença

[MIT](LICENSE)

---

*Burn-to-Redeem Tezos · [ctrlshiftOFF](https://github.com/ctrlshiftOFF) · 2026-02-16* 