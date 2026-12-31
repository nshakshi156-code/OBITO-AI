import React from 'react';
import Svg, { Circle, Line, Path, Rect } from 'react-native-svg';

import type { EquipmentVisualKey } from './equipmentCatalog';

export function EquipmentSvg({
  visualKey,
  color,
  size = 36,
}: {
  visualKey: EquipmentVisualKey;
  color: string;
  size?: number;
}) {
  return (
    <Svg width={size} height={size} viewBox="0 0 36 36">
      {visualKey === 'beaker' ? (
        <>
          <Path d="M9 7 L27 7 L27 28 Q27 31 24 31 L12 31 Q9 31 9 28 Z" fill={`${color}26`} stroke={color} strokeWidth={1.8} />
          <Rect x={10} y={18} width={16} height={11} rx={2} fill={`${color}55`} />
          <Line x1={12} y1={13} x2={16} y2={13} stroke={color} strokeWidth={1.2} />
          <Line x1={12} y1={22} x2={18} y2={22} stroke="#F5F1FA" strokeWidth={1} opacity={0.7} />
        </>
      ) : null}

      {visualKey === 'flask' ? (
        <>
          <Path d="M14 6 L22 6 L22 13 L30 29 Q30 31 27 31 L9 31 Q6 31 6 29 L14 13 Z" fill={`${color}28`} stroke={color} strokeWidth={1.8} />
          <Path d="M9 24 L27 24 L29 29 L7 29 Z" fill={`${color}55`} />
        </>
      ) : null}

      {visualKey === 'test_tube' ? (
        <>
          <Rect x={13} y={5} width={10} height={26} rx={5} fill={`${color}28`} stroke={color} strokeWidth={1.8} />
          <Rect x={14.5} y={17} width={7} height={12.5} rx={3.5} fill={`${color}60`} />
        </>
      ) : null}

      {visualKey === 'cylinder' ? (
        <>
          <Rect x={13} y={5} width={10} height={24} rx={2} fill={`${color}26`} stroke={color} strokeWidth={1.8} />
          <Line x1={9} y1={31} x2={27} y2={31} stroke={color} strokeWidth={2.2} />
          <Line x1={15} y1={12} x2={21} y2={12} stroke={color} strokeWidth={1.2} />
          <Line x1={15} y1={18} x2={21} y2={18} stroke={color} strokeWidth={1.2} />
          <Line x1={15} y1={24} x2={21} y2={24} stroke={color} strokeWidth={1.2} />
        </>
      ) : null}

      {visualKey === 'pendulum' ? (
        <>
          <Line x1={9} y1={6} x2={27} y2={6} stroke={color} strokeWidth={2} />
          <Line x1={18} y1={6} x2={24} y2={24} stroke="#DCD4EA" strokeWidth={1.5} />
          <Circle cx={24} cy={26} r={5.5} fill={`${color}66`} stroke={color} strokeWidth={1.8} />
        </>
      ) : null}

      {visualKey === 'spring' ? (
        <>
          <Line x1={11} y1={5} x2={25} y2={5} stroke={color} strokeWidth={2} />
          <Path d="M18 5 L23 9 L13 13 L23 17 L13 21 L18 24" stroke={color} strokeWidth={1.8} fill="none" />
          <Rect x={12} y={24} width={12} height={7} rx={2} fill={`${color}55`} stroke={color} strokeWidth={1.5} />
        </>
      ) : null}

      {visualKey === 'lens' ? (
        <>
          <Path d="M18 4 C26 11, 26 25, 18 32 C10 25, 10 11, 18 4 Z" fill={`${color}35`} stroke={color} strokeWidth={1.8} />
          <Line x1={18} y1={4} x2={18} y2={32} stroke="#F5F1FA" strokeWidth={0.9} opacity={0.55} />
        </>
      ) : null}

      {visualKey === 'mirror' ? (
        <>
          <Path d="M23 5 Q11 18 23 31" stroke={color} strokeWidth={2.6} fill="none" />
          <Line x1={24} y1={9} x2={27} y2={7} stroke={color} strokeWidth={1.2} />
          <Line x1={20} y1={18} x2={24} y2={18} stroke={color} strokeWidth={1.2} />
          <Line x1={24} y1={27} x2={27} y2={29} stroke={color} strokeWidth={1.2} />
        </>
      ) : null}

      {visualKey === 'battery' ? (
        <>
          <Rect x={7} y={10} width={20} height={16} rx={3} fill={`${color}33`} stroke={color} strokeWidth={1.8} />
          <Rect x={27} y={14} width={3} height={8} rx={1} fill={color} />
          <Line x1={12} y1={18} x2={18} y2={18} stroke="#F5F1FA" strokeWidth={1.6} />
          <Line x1={15} y1={15} x2={15} y2={21} stroke="#F5F1FA" strokeWidth={1.6} />
        </>
      ) : null}

      {visualKey === 'resistor' ? (
        <>
          <Line x1={3} y1={18} x2={9} y2={18} stroke="#DCD4EA" strokeWidth={1.8} />
          <Rect x={9} y={13} width={18} height={10} rx={3} fill={`${color}33`} stroke={color} strokeWidth={1.8} />
          <Line x1={14} y1={13} x2={14} y2={23} stroke={color} strokeWidth={2} />
          <Line x1={20} y1={13} x2={20} y2={23} stroke="#FF174F" strokeWidth={2} />
          <Line x1={27} y1={18} x2={33} y2={18} stroke="#DCD4EA" strokeWidth={1.8} />
        </>
      ) : null}

      {visualKey === 'capacitor' ? (
        <>
          <Line x1={4} y1={18} x2={15} y2={18} stroke="#DCD4EA" strokeWidth={1.8} />
          <Line x1={15} y1={9} x2={15} y2={27} stroke={color} strokeWidth={2.5} />
          <Line x1={21} y1={9} x2={21} y2={27} stroke={color} strokeWidth={2.5} />
          <Line x1={21} y1={18} x2={32} y2={18} stroke="#DCD4EA" strokeWidth={1.8} />
        </>
      ) : null}

      {visualKey === 'led' ? (
        <>
          <Path d="M12 22 L12 14 A6 6 0 0 1 24 14 L24 22 Z" fill={`${color}55`} stroke={color} strokeWidth={1.8} />
          <Line x1={15} y1={22} x2={15} y2={31} stroke="#DCD4EA" strokeWidth={1.8} />
          <Line x1={21} y1={22} x2={21} y2={29} stroke="#DCD4EA" strokeWidth={1.8} />
        </>
      ) : null}

      {visualKey === 'motor' ? (
        <>
          <Circle cx={18} cy={18} r={11} fill={`${color}30`} stroke={color} strokeWidth={1.8} />
          <Circle cx={18} cy={18} r={4} fill={color} />
        </>
      ) : null}

      {visualKey === 'sensor' ? (
        <>
          <Rect x={4} y={11} width={28} height={14} rx={3} fill={`${color}28`} stroke={color} strokeWidth={1.8} />
          <Circle cx={12} cy={18} r={4} fill={`${color}55`} stroke={color} strokeWidth={1.5} />
          <Circle cx={24} cy={18} r={4} fill={`${color}55`} stroke={color} strokeWidth={1.5} />
        </>
      ) : null}

      {visualKey === 'microscope' ? (
        <>
          <Line x1={10} y1={30} x2={26} y2={30} stroke={color} strokeWidth={2.4} />
          <Path d="M22 30 Q26 20 20 12" stroke={color} strokeWidth={2} fill="none" />
          <Line x1={13} y1={9} x2={21} y2={19} stroke="#DCD4EA" strokeWidth={3} />
          <Line x1={10} y1={23} x2={22} y2={23} stroke={color} strokeWidth={1.8} />
        </>
      ) : null}

      {visualKey === 'slide' ? (
        <>
          <Rect x={4} y={12} width={28} height={12} rx={2} fill={`${color}24`} stroke={color} strokeWidth={1.6} />
          <Circle cx={18} cy={18} r={3.5} fill={`${color}70`} />
        </>
      ) : null}

      {visualKey === 'dna' ? (
        <>
          <Path d="M11 6 Q25 12 11 18 Q25 24 11 30" stroke={color} strokeWidth={1.8} fill="none" />
          <Path d="M25 6 Q11 12 25 18 Q11 24 25 30" stroke="#38BDF8" strokeWidth={1.8} fill="none" />
          <Line x1={14} y1={12} x2={22} y2={12} stroke="#FBBF24" strokeWidth={1.2} />
          <Line x1={14} y1={24} x2={22} y2={24} stroke="#FBBF24" strokeWidth={1.2} />
        </>
      ) : null}

      {visualKey === 'chassis' ? (
        <>
          <Rect x={5} y={12} width={26} height={12} rx={4} fill={`${color}30`} stroke={color} strokeWidth={1.8} />
          <Circle cx={10} cy={26} r={3.5} fill="#DCD4EA" />
          <Circle cx={26} cy={26} r={3.5} fill="#DCD4EA" />
        </>
      ) : null}
    </Svg>
  );
}
