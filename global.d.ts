/// <reference types="@react-three/fiber" />

import { Object3DNode } from '@react-three/fiber'
import * as THREE from 'three'

declare global {
  namespace JSX {
    interface IntrinsicElements {
      group: Object3DNode<THREE.Group, typeof THREE.Group>
      mesh: Object3DNode<THREE.Mesh, typeof THREE.Mesh>
      planeGeometry: Object3DNode<THREE.PlaneGeometry, typeof THREE.PlaneGeometry>
      boxGeometry: Object3DNode<THREE.BoxGeometry, typeof THREE.BoxGeometry>
      sphereGeometry: Object3DNode<THREE.SphereGeometry, typeof THREE.SphereGeometry>
      cylinderGeometry: Object3DNode<THREE.CylinderGeometry, typeof THREE.CylinderGeometry>
      meshStandardMaterial: Object3DNode<THREE.MeshStandardMaterial, typeof THREE.MeshStandardMaterial>
      shadowMaterial: Object3DNode<THREE.ShadowMaterial, typeof THREE.ShadowMaterial>
      ambientLight: Object3DNode<THREE.AmbientLight, typeof THREE.AmbientLight>
      spotLight: Object3DNode<THREE.SpotLight, typeof THREE.SpotLight>
      directionalLight: Object3DNode<THREE.DirectionalLight, typeof THREE.DirectionalLight>
      pointLight: Object3DNode<THREE.PointLight, typeof THREE.PointLight>
      fog: Object3DNode<THREE.Fog, typeof THREE.Fog>
      color: { attach: string; args: any[] }
      primitive: { object: any; [key: string]: any }
    }
  }
} 