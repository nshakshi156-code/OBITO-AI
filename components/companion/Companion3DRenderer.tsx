import React, { Suspense, useEffect, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { Canvas, useFrame, useLoader } from '@react-three/fiber/native';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import * as THREE from 'three';

// Metro loads GLB files as static assets through require().
// eslint-disable-next-line @typescript-eslint/no-require-imports
const MODEL = require('@/assets/companion3d/models/companion_medium.glb');

interface Props {
  state: string;
  reducedMotion: boolean;
  batterySaver: boolean;
}

function Character({ state, reducedMotion, batterySaver }: Props) {
  const loaded = useLoader(GLTFLoader, MODEL);
  const gltf = Array.isArray(loaded) ? loaded[0] : loaded;
  const mixer = useMemo(
    () => new THREE.AnimationMixer(gltf.scene),
    [gltf.scene]
  );

  useEffect(() => {
    const keyword =
      state === 'SPEAKING' ? 'speak' :
      state === 'LISTENING' ? 'listen' :
      state === 'THINKING' ? 'think' : 'idle';

    const clip =
      gltf.animations.find(a =>
        a.name.toLowerCase().includes(keyword)
      ) ??
      gltf.animations.find(a =>
        a.name.toLowerCase().includes('idle')
      ) ??
      gltf.animations[0];

    if (!clip) return;

    const action = mixer.clipAction(clip);
    action.reset().fadeIn(0.25).play();

    return () => {
      action.stop();
    };
  }, [state, mixer, gltf.animations]);

  useFrame((_, delta) => {
    if (!reducedMotion && !batterySaver && state !== 'PAUSED') {
      mixer.update(Math.min(delta, 0.05));
    }
  });

  return <primitive object={gltf.scene} />;
}

class RendererBoundary extends React.Component<
  React.PropsWithChildren,
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    return this.state.failed ? null : this.props.children;
  }
}

export function Companion3DRenderer(props: Props) {
  return (
    <RendererBoundary>
      <View style={styles.container} pointerEvents="none">
        <Canvas
          camera={{ position: [0, 1.4, 4], fov: 42 }}
          gl={{ alpha: true, antialias: false }}
          frameloop={props.batterySaver ? 'demand' : 'always'}
        >
          <ambientLight intensity={1.4} />
          <directionalLight position={[3, 5, 4]} intensity={2} />
          <pointLight position={[-3, 2, 1]} color="#8B5CF6" intensity={8} />

          <Suspense fallback={null}>
            <Character {...props} />
          </Suspense>
        </Canvas>
      </View>
    </RendererBoundary>
  );
}

const styles = StyleSheet.create({
  container: {
    ...StyleSheet.absoluteFill,
  },
});

