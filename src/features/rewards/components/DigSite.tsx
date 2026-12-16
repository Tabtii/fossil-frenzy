import { memo } from 'react';
import { Image, StyleSheet, View } from 'react-native';

import { colors, radii } from '@/ui';

// Two equally tall panoramas share one atlas. Keep the seam outside the frame.
export function SiteScene({ camp = false }: { camp?: boolean }) {
  return (
    <View style={styles.root} accessible={camp} accessibilityRole="image"
      accessibilityLabel={camp ? 'Ein Lagerfeuer unter dem Sternenhimmel' : undefined}>
      <Image source={require('../../../../assets/field/sites.png')} resizeMode="stretch" accessible={false}
        style={[styles.atlas, camp ? styles.top : styles.bottom]} />
    </View>
  );
}

export const DigSite = memo(function DigSite() {
  return <SiteScene />;
});

const styles = StyleSheet.create({
  root: { width: '100%', aspectRatio: 3.05, overflow: 'hidden', borderRadius: radii.md, borderWidth: 1, borderColor: colors.borderStrong },
  atlas: { position: 'absolute', width: '100%', height: '203%' },
  top: { top: 0 },
  bottom: { bottom: 0 },
});
