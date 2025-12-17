import React, { useEffect, useRef } from 'react';
import { View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

interface AudioVisualizerProps {
  inputVolume: number;
  outputVolume: number;
  isActive: boolean;
}

export default function AudioVisualizer({
  inputVolume,
  outputVolume,
  isActive,
}: AudioVisualizerProps) {
  const offsetRef = useRef(0);
  const pathRef = useRef('');

  const width = 300;
  const height = 100;

  const buildWavePath = () => {
    const midY = height / 2;

    if (!isActive) {
      return `M0 ${midY} L${width} ${midY}`;
    }

    const activeVolume = Math.max(inputVolume, outputVolume);
    const amplitude = Math.min(midY, activeVolume * height * 4);

    let d = `M0 ${midY}`;
    for (let x = 0; x <= width; x += 4) {
      const y = midY + Math.sin(x * 0.08 + offsetRef.current) * amplitude * Math.sin(x * 0.04);
      d += ` L${x} ${y}`;
    }

    offsetRef.current += 0.2;
    return d;
  };

  const [, forceUpdate] = React.useReducer((x) => x + 1, 0);

  useEffect(() => {
    let raf: number;

    const animate = () => {
      pathRef.current = buildWavePath();
      forceUpdate();
      raf = requestAnimationFrame(animate);
    };

    animate();
    return () => cancelAnimationFrame(raf);
  }, [isActive, inputVolume, outputVolume]);

  const isSpeaking = outputVolume > 0.01;
  const strokeColor = !isActive ? '#475569' : isSpeaking ? '#6366f1' : '#f43f5e';

  return (
    <View className="h-24 w-full overflow-hidden rounded-lg border border-slate-700/50 bg-slate-950/50">
      <Svg width="100%" height="100%" viewBox={`0 0 ${width} ${height}`}>
        <Path d={pathRef.current} stroke={strokeColor} strokeWidth={3} fill="none" />
      </Svg>
    </View>
  );
}
