import { Image, StyleSheet, View } from 'react-native';

import { radii } from '../theme';

const plates = {
  primary: require('../../../assets/field/amber.png'),
  secondary: require('../../../assets/field/cedar.png'),
};

// Anchor all four edges to the button. Yoga resolves percentage dimensions
// inside its padding, so only the unpadded artwork wrapper may use them.
export function ButtonPlate({ variant, large = false }: { variant: keyof typeof plates; large?: boolean }) {
  return (
    <View pointerEvents="none" accessible={false} style={[styles.frame, large && styles.large]}>
      <Image accessible={false} source={plates[variant]} resizeMode="stretch" style={styles.art} />
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { ...StyleSheet.absoluteFill, overflow: 'hidden', borderRadius: radii.md },
  large: { borderRadius: radii.lg },
  art: { width: '100%', height: '100%' },
});
