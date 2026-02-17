# Burn to Redeem - Tezos

This project implements an interface for **Burn to Redeem** on the Tezos blockchain: users burn specific tokens (FA2) and redeem other tokens in exchange, through a **Factory** contract that manages campaigns by `campaign_id`.

## Features

- **Factory on-chain:** Create campaigns via `create_and_deposit` (configurable platform fee), burn and redeem per campaign
- **Campaign page:** Shareable link `/burn/[campaign_id]` — campaign data read from the contract (get_campaign, get_redeem_credits)
- **Create (wizard):** Form at `/create` with objkt.com collections/tokens; same FA2 contract for burn and reward; burn tokens not selectable as reward
- Modern interface with animations, LCD panels and 3D components
- **Simulation:** Chain-free mode (localStorage) for scheme preview on the home page
- **Shadownet:** Deploy and tests on Shadownet testnet; RPC fallback when TzKT does not return balances (e.g. Shadownet)

## Tech Stack

- Next.js 14
- React 18
- TypeScript
- Tailwind CSS
- Three.js / React Three Fiber
- Framer Motion
- Taquito (Tezos SDK)

## Development

1. Clone the repository
2. Install dependencies: `npm install`
3. Run the dev server: `npm run dev`

## Using 3D Models (GLB)

This project supports 3D models in GLB format via the `@react-three/drei` library.

### How to add GLB models

1. **Prepare your GLB file**:
   - Optimise the model for web (reduced size and complexity)
   - Ensure textures are correctly embedded

2. **Add the file to the project**:
   - Place GLB files in the `public/models/` folder
   - For example: `public/models/lever.glb`

3. **Load the model in a component**:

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

// Preload the model for better performance
useGLTF.preload('/models/my-model.glb')
```

4. **Animating the model**:

```tsx
import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import * as THREE from 'three'

function AnimatedModel() {
  const modelRef = useRef<THREE.Group>(null)
  const { scene } = useGLTF('/models/my-model.glb')
  
  // Basic animation — rotation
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

### Tips for working with GLB

- Use [Blender](https://www.blender.org/) to create or edit 3D models
- Export as GLB with "Draco compression" to reduce file size
- Keep models simple for better performance on mobile devices
- Consider level-of-detail (LODs) for complex models

## Main routes

| Route | Description |
|-------|-------------|
| `/` | Home — Burn-to-Redeem in simulation mode (localStorage) or with context data |
| `/create` | Wizard to create scheme/campaign — submits to Factory (`create_and_deposit`) or saves simulation |
| `/burn/[campaign_id]` | Burn/redeem page for a campaign — Factory data, on-chain burn/redeem |

## Documentation

Documentation (architecture, setup, deploy, platform fee, roadmap) is in [doc/](doc/). Index: [doc/README.md](doc/README.md).

## License

[MIT](LICENSE)

---

*Burn-to-Redeem Tezos · [ctrlshiftOFF](https://github.com/ctrlshiftOFF) · 2026-02-17*
