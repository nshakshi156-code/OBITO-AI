import React from 'react';
import {StyleSheet,View} from 'react-native';
import Svg,{ Path } from 'react-native-svg';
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


export function LoginGuardian(_props: Props) {
  return <View pointerEvents="none" style={styles.box}><Crest /></View>;
}
const styles = StyleSheet.create({
  box: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
