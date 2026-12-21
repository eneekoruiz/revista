'use client'

import { Canvas } from '@react-three/fiber'
import { Component, Suspense, type ReactNode } from 'react'
import { Environment, Lightformer } from '@react-three/drei'
import { EffectComposer, Bloom, Vignette, ChromaticAberration } from '@react-three/postprocessing'
import { BlendFunction } from 'postprocessing'
import Airplane from './Airplane'

// El 3D es decorativo: si falla (sin WebGL, modelo no disponible) la portada sigue en pie
class SceneBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    return this.state.failed ? null : this.props.children
  }
}

function Scene() {
  return (
    <div className="fixed inset-0 w-screen h-screen z-10 pointer-events-none overflow-hidden">
      <Canvas
        camera={{ position: [0, 0, 8], fov: 45 }}
        gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
      >
        <ambientLight intensity={0.8} />
        <directionalLight 
          position={[10, 10, 10]} 
          intensity={3} 
          color="#ffffff" 
        />
        <pointLight position={[-5, -5, -5]} intensity={2} color="#FC352E" />
        <pointLight position={[5, 2, -2]} intensity={2.0} color="#ffffff" />

        {/* Reflejos generados en local: sin descargas de servidores externos */}
        <Environment resolution={256} background={false}>
          <Lightformer intensity={2} position={[0, 4, 3]} scale={[8, 2, 1]} />
          <Lightformer intensity={1.2} position={[-5, 0, 2]} rotation-y={Math.PI / 2} scale={[6, 3, 1]} />
          <Lightformer intensity={1.2} position={[5, 1, 2]} rotation-y={-Math.PI / 2} scale={[6, 3, 1]} />
          <Lightformer intensity={0.8} color="#FC352E" position={[0, -4, 2]} scale={[8, 2, 1]} />
        </Environment>

        <EffectComposer multisampling={4}>
          <Bloom 
            luminanceThreshold={0.5} 
            luminanceSmoothing={0.9} 
            intensity={1.5} 
            mipmapBlur
          />
          <ChromaticAberration 
            blendFunction={BlendFunction.NORMAL} 
            offset={[0.004, 0.004] as unknown as [number, number]}
          />
          <Vignette eskil={false} offset={0.2} darkness={0.9} />
        </EffectComposer>

        <Suspense fallback={null}>
          <Airplane />
        </Suspense>
      </Canvas>
    </div>
  )
}

export default function BrutalistCanvas() {
  return (
    <SceneBoundary>
      <Scene />
    </SceneBoundary>
  )
}
