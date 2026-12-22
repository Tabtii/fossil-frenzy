import { memo, useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { colors, glow } from '@/ui';

import { SiteScene } from './DigSite';

const FLICKER_MS = 900;

/** Campfire scene with a gently flickering flame (static with reduced motion). */
export const Campfire = memo(function Campfire({ reduceMotion }: { reduceMotion: boolean }) {
  const flicker = useSharedValue(0);

  useEffect(() => {
    if (reduceMotion) {
      cancelAnimation(flicker);
      flicker.set(0);
      return;
    }
    flicker.set(withRepeat(withTiming(1, { duration: FLICKER_MS, easing: Easing.inOut(Easing.sin) }), -1, true));
    return () => cancelAnimation(flicker);
  }, [reduceMotion, flicker]);

  const glowStyle = useAnimatedStyle(() => ({ opacity: 0.06 + 0.12 * flicker.get() }));
  return (
    <View style={styles.root}>
      <SiteScene camp />
      <Animated.View pointerEvents="none" style={[styles.glow, glowStyle]} />
    </View>
  );
});

const styles = StyleSheet.create({
  root: { alignItems: 'center', justifyContent: 'center' },
  glow: { position: 'absolute', top: '39%', width: 52, height: 52, borderRadius: 26, backgroundColor: colors.accent, ...glow(colors.accent, 24) },
});
