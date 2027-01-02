import React, { useEffect } from 'react';
import {
  Animated,
  Easing,
  StyleSheet,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, {
  Circle,
  Defs,
  Path,
  RadialGradient,
  Stop,
} from 'react-native-svg';

export function AcademySky({
  still,
  count,
}: {
  still: boolean;
  count: number;
}) {
  const [cycle] = React.useState(() => new Animated.Value(0));
  useEffect(() => {
    if (still) return;
    cycle.setValue(0);
    const loop = Animated.loop(
      Animated.timing(cycle, {
        toValue: 1,
        duration: 8000,
        easing: Easing.linear,
        useNativeDriver: true,
        isInteraction: false,
      }),
    );
    loop.start();
    return () => loop.stop();
  }, [cycle, still]);
  const drift = cycle.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: [-20, 20, -20],
  });
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <LinearGradient
        colors={['#210d22', '#100d1d', '#070710']}
        style={StyleSheet.absoluteFill}
      />
      <Svg
        width="100%"
        height="100%"
        viewBox="0 0 400 850"
        preserveAspectRatio="xMidYMin slice"
        style={StyleSheet.absoluteFill}
      >
        <Defs>
          <RadialGradient id="dawn" cx="50%" cy="50%" rx="50%" ry="50%">
            <Stop offset="0" stopColor="#ff4d30" />
            <Stop offset=".42" stopColor="#aa1935" />
            <Stop offset="1" stopColor="#6c0729" stopOpacity="0" />
          </RadialGradient>
        </Defs>
        <Circle cx="200" cy="143" r="255" fill="url(#dawn)" />
        <Path
          fill="#190f20"
          d="M0 151L43 176L62 172L123 216L155 209L198 237L257 206L280 210L344 155L356 160L400 117V380H0Z"
        />
        <Path
          fill="#100b18"
          d="M0 196L50 210L120 260L200 278L304 234L328 238L400 184V450H0Z"
        />
        <Path fill="#090913" d="M0 238L98 275L189 352L319 272L400 227V850H0Z" />
      </Svg>
      <Animated.View
        style={[styles.cloud, { transform: [{ translateX: drift }] }]}
      >
        <Svg
          width="100%"
          height="100%"
          viewBox="0 0 500 300"
          preserveAspectRatio="none"
        >
          <Path
            fill="#130c20"
            opacity=".56"
            d="M0 42Q50 20 78 62Q120 50 151 86L220 95H0ZM500 95Q435 78 424 103Q386 92 350 131L277 142H500Z"
          />
          <Path
            fill="#ff7868"
            opacity=".18"
            d="M0 114L154 119L83 123H0ZM500 157L320 151L382 159Z"
          />
        </Svg>
      </Animated.View>
      {!still && (
        <Animated.View
          style={[
            StyleSheet.absoluteFill,
            {
              opacity: cycle.interpolate({
                inputRange: [0, 0.31, 0.34, 0.4, 1],
                outputRange: [0, 0, 0.68, 0, 0],
              }),
            },
          ]}
        >
          <Svg width="100%" height="300" viewBox="0 0 400 300">
            <Path
              fill="#ff8077"
              d="M332 0L306 58L319 54L276 132L335 43L318 47L340 0Z"
            />
          </Svg>
        </Animated.View>
      )}
      {Array.from({ length: count }, (_, i) => {
        const offset = ((i * 37) % 100) / 100;
        const frames = [0, 0.25, 0.5, 0.75, 1];
        const phase = frames.map((t) => (t + offset) % 1);
        return (
          <Animated.View
            key={i}
            style={[
              styles.ember,
              {
                left: `${(i * 47) % 100}%`,
                top: `${(i * 31) % 95}%`,
                opacity: still
                  ? 0.38
                  : cycle.interpolate({
                      inputRange: frames,
                      outputRange: phase.map(
                        (t) => 0.08 + 0.8 * Math.sin(Math.PI * t) ** 2,
                      ),
                    }),
                transform: [
                  {
                    translateY: still
                      ? 0
                      : cycle.interpolate({
                          inputRange: frames,
                          outputRange: phase.map(
                            (t) => -42 * Math.sin(2 * Math.PI * t),
                          ),
                        }),
                  },
                  { rotate: '28deg' },
                ],
              },
            ]}
          />
        );
      })}
    </View>
  );
}

export function Halo({ still }: { still: boolean }) {
  const [spin] = React.useState(() => new Animated.Value(0));
  useEffect(() => {
    if (still) return;
    spin.setValue(0);
    const loop = Animated.loop(
      Animated.timing(spin, {
        toValue: 1,
        duration: 24000,
        easing: Easing.linear,
        useNativeDriver: true,
        isInteraction: false,
      }),
    );
    loop.start();
    return () => loop.stop();
  }, [spin, still]);
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        StyleSheet.absoluteFill,
        {
          transform: [
            {
              rotate: spin.interpolate({
                inputRange: [0, 1],
                outputRange: ['0deg', '360deg'],
              }),
            },
          ],
        },
      ]}
    >
      <Svg width="100%" height="100%" viewBox="0 0 200 200">
        <Circle
          cx="100"
          cy="100"
          r="98"
          stroke="#ffb8a0"
          opacity=".55"
          fill="none"
        />
        <Circle
          cx="100"
          cy="100"
          r="91"
          stroke="#ffd6ae"
          strokeWidth="3"
          strokeDasharray="2 11"
          opacity=".6"
          fill="none"
        />
        <Circle
          cx="100"
          cy="100"
          r="83"
          stroke="#ff6447"
          strokeWidth="3"
          fill="#480f26"
        />
        <Circle
          cx="100"
          cy="100"
          r="82"
          stroke="#ffdfbb"
          strokeWidth="2"
          strokeDasharray="110 62"
          fill="none"
        />
      </Svg>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  cloud: { position: 'absolute', left: '-12%', width: '124%', height: 300 },
  ember: {
    position: 'absolute',
    width: 2,
    height: 5,
    borderRadius: 3,
    backgroundColor: '#ff9757',
  },
});
