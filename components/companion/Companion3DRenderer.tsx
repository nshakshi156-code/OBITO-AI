/* eslint-disable react/no-unknown-property -- React Three Fiber native scene properties */
import React, { Suspense, useEffect, useMemo, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { Canvas, useFrame, useLoader, useThree } from '@react-three/fiber/native';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import * as THREE from 'three';

// eslint-disable-next-line @typescript-eslint/no-require-imports -- Metro bundled GLB asset
const MODEL = require('@/assets/companion3d/models/companion_medium.glb');

interface Props {
  state: string;
  reducedMotion: boolean;
  batterySaver: boolean;
  onReady?: () => void;
}

function Character({ state, reducedMotion, batterySaver, onReady }: Props) {
  const loaded = useLoader(GLTFLoader, MODEL);
  const gltf = Array.isArray(loaded) ? loaded[0] : loaded;
  const { camera, size, invalidate } = useThree();
  useEffect(() => { onReady?.(); }, [onReady]);
  useEffect(() => {
    const bounds = new THREE.Box3().setFromObject(gltf.scene);
    if (bounds.isEmpty() || !(camera instanceof THREE.PerspectiveCamera)) return;
    const center = bounds.getCenter(new THREE.Vector3());
    const extent = bounds.getSize(new THREE.Vector3());
    const aspect = Math.max(size.width / Math.max(size.height, 1), 0.1);
    const tangent = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const distance = Math.max(extent.y / (2 * tangent), extent.x / (2 * tangent * aspect), 0.1) * 1.25 + extent.z / 2;
    camera.position.set(center.x, center.y, center.z + distance);
    camera.near = Math.max(distance / 1000, 0.001);
    camera.far = Math.max(distance * 20, 100);
    camera.lookAt(center);
    camera.updateProjectionMatrix();
    invalidate();
  }, [camera, gltf.scene, size.width, size.height, invalidate]);
  const mixer = useMemo(
    () => new THREE.AnimationMixer(gltf.scene),
    [gltf.scene]
  );

  const previousAction = useRef<THREE.AnimationAction | null>(null);
  useEffect(() => () => {
    mixer.stopAllAction();
    previousAction.current = null;
  }, [mixer]);

  useEffect(() => {
    const keyword =
      state === 'SPEAKING' ? 'speak' :
      ['LISTENING', 'REQUESTING_PERMISSION'].includes(state) ? 'listen' :
      ['THINKING', 'GENERATING', 'TRANSCRIBING'].includes(state) ? 'think' : 'idle';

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
    const previous = previousAction.current;
    if (previous === action) return;
    action.reset().setEffectiveWeight(1).setEffectiveTimeScale(1).play();
    if (previous) {
      if (reducedMotion || batterySaver) previous.stop();
      else previous.crossFadeTo(action, 0.3, false);
    }
    previousAction.current = action;
    mixer.update(0);
    invalidate();
  }, [state, mixer, gltf.animations, reducedMotion, batterySaver, invalidate]);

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

