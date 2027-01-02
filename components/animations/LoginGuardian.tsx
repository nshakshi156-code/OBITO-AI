import React, { useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { MathUtils, type Group } from 'three';
import { Canvas, useFrame } from './GuardianCanvas';

type Focus = 'email' | 'password' | null;
interface Props {
  focus: Focus;
  tracking: number;
  still: boolean;
}

// Keep a vector fox when GL is unavailable or motion has been disabled.
function Crest() {
  return (
    <Svg width="82%" height="82%" viewBox="0 0 160 160">
      <Path
        fill="#ffe8cf"
        d="M16 12L59 39L101 39L144 12L132 82L146 91L80 150L14 91L28 82Z"
      />
      <Path
        fill="#cf2636"
        d="M26 28L50 46L33 61Z M134 28L110 46L127 61Z M80 43L88 59L80 77L72 59Z"
      />
      <Path
        fill="#191524"
        d="M27 68Q52 67 72 94Q39 96 27 68 M133 68Q108 67 88 94Q121 96 133 68 M66 117H94L80 130Z"
      />
      <Path fill="#ff4037" d="M46 77L64 89L47 85Z M114 77L96 89L113 85Z" />
    </Svg>
  );
}

class Guard extends React.Component<
  React.PropsWithChildren,
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? <Crest /> : this.props.children;
  }
}

function Fox({ focus, tracking }: Pick<Props, 'focus' | 'tracking'>) {
  const head = useRef<Group>(null);
  const eyes = useRef<Group>(null);
  const time = useRef(0);
  const irises = useRef<(Group | null)[]>([]);
  useFrame((_, dt) => {
    const h = head.current;
    if (!h || !eyes.current) return;
    const delta = Math.min(dt, 0.05);
    time.current += delta;
    const t = time.current;
    const privacy = focus === 'password';
    const yaw = privacy
      ? -1.85
      : focus === 'email'
        ? tracking
        : Math.sin(t * 0.86) * 0.16;
    h.rotation.y = MathUtils.damp(h.rotation.y, yaw, 8, delta);
    h.rotation.x = MathUtils.damp(
      h.rotation.x,
      focus === 'email' ? 0.32 : 0.04,
      9,
      delta,
    );
    h.rotation.z = Math.sin(t * 1.2) * 0.045;
    h.position.y = Math.sin(t * 2) * 0.047 - 0.12;
    irises.current.forEach((iris, i) => {
      if (iris) iris.rotation.z = (i ? 1 : -1) * t * 1.5;
    });
    const blink = Math.min(1, Math.abs((t % 4.1) - 3.6) * 10);
    eyes.current.scale.y = privacy ? 0.04 : Math.max(0.045, blink);
  });
  return (
    <group ref={head}>
      <mesh scale={[1, 0.88, 0.73]}>
        <icosahedronGeometry args={[1, 1]} />
        <meshStandardMaterial flatShading color="#fff0d9" />
      </mesh>
      {[-1, 1].map((s) => (
        <group key={s}>
          <mesh
            position={[s * 0.67, 0.75, -0.03]}
            rotation={[0, 0.79, s * -0.32]}
            scale={[1, 1, 0.66]}
          >
            <coneGeometry args={[0.51, 1.26, 4]} />
            <meshStandardMaterial flatShading color="#fff3dc" />
          </mesh>
          <mesh
            position={[s * 0.71, 0.83, 0.19]}
            rotation={[0, 0.79, s * -0.32]}
            scale={[1, 1, 0.5]}
          >
            <coneGeometry args={[0.27, 0.82, 4]} />
            <meshStandardMaterial flatShading color="#c22b3b" />
          </mesh>
          <mesh
            position={[s * 0.72, -0.32, 0.17]}
            rotation={[0, 0, s * -0.98]}
            scale={[0.28, 0.51, 0.34]}
          >
            <octahedronGeometry />
            <meshStandardMaterial color="#ffe8d1" />
          </mesh>
          <mesh
            position={[s * 0.76, -0.28, 0.51]}
            rotation={[0, s * 0.45, s * 0.38]}
            scale={[0.22, 0.048, 0.05]}
          >
            <octahedronGeometry />
            <meshBasicMaterial color="#d72137" />
          </mesh>
        </group>
      ))}
      <group ref={eyes} position={[0, 0.005, 0]}>
        {[-1, 1].map((s) => (
          <group
            key={s}
            position={[s * 0.42, 0, 0.61]}
            rotation={[0, s * 0.43, s * 0.29]}
          >
            <mesh scale={[0.39, 0.205, 0.13]}>
              <sphereGeometry args={[1, 20, 12]} />
              <meshStandardMaterial color="#110d1b" roughness={0.25} />
            </mesh>
            <mesh position={[0, 0, 0.125]} scale={[0.21, 0.089, 0.04]}>
              <sphereGeometry args={[1, 16, 10]} />
              <meshBasicMaterial color="#ff2538" />
            </mesh>
            <group
              position={[0, 0, 0.16]}
              ref={(node) => {
                irises.current[s > 0 ? 1 : 0] = node;
              }}
            >
              <mesh>
                <ringGeometry args={[0.06, 0.073, 24, 1, 0, 4.8]} />
                <meshBasicMaterial color="#ffca80" />
              </mesh>
            </group>
            <mesh position={[0, 0, 0.16]} scale={[0.038, 0.074, 0.02]}>
              <sphereGeometry args={[1, 10, 8]} />
              <meshBasicMaterial color="#fff5bc" />
            </mesh>
          </group>
        ))}
      </group>
      <mesh position={[0, 0.46, 0.65]} scale={[0.087, 0.21, 0.08]}>
        <octahedronGeometry />
        <meshBasicMaterial color="#ec243f" />
      </mesh>
      <mesh position={[0, -0.4, 0.58]} scale={[0.45, 0.39, 0.41]}>
        <octahedronGeometry />
        <meshStandardMaterial color="#fff2df" />
      </mesh>
      <mesh position={[0, -0.4, 0.96]} scale={[0.11, 0.074, 0.065]}>
        <octahedronGeometry />
        <meshBasicMaterial color="#211425" />
      </mesh>
    </group>
  );
}

export function LoginGuardian({ still, focus, tracking }: Props) {
  return (
    <View pointerEvents="none" style={styles.box}>
      {still ? (
        <Crest />
      ) : (
        <Guard>
          <View style={StyleSheet.absoluteFill}>
            <Canvas
              camera={{ position: [0, 0, 5], fov: 35 }}
              gl={{ alpha: true, antialias: true }}
            >
              <ambientLight intensity={1.45} />
              <directionalLight position={[-3, 5, 4]} intensity={2.3} />
              <directionalLight
                position={[4, -2, -1]}
                color="#ff213d"
                intensity={4}
              />
              <Fox focus={focus} tracking={tracking} />
            </Canvas>
          </View>
        </Guard>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
