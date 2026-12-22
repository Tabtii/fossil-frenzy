import { Image, type StyleProp, StyleSheet, Text, type TextStyle } from 'react-native';

import { FOSSIL_ARTWORK } from '../artwork';

import actions4 from '../illustrations/actions4.json';
import paths4 from '../illustrations/paths4.json';
import actions3 from '../illustrations/actions3.json';
import paths3 from '../illustrations/paths3.json';
import paths from '../illustrations/evolution.json';
import morePaths from '../illustrations/evolution2.json';
import firstScenes from '../illustrations/actions.json';
import secondScenes from '../illustrations/actions2.json';

const scenes: Readonly<Record<string, string>> = { ...firstScenes, ...secondScenes, ...paths, ...morePaths, ...actions3, ...paths3, ...actions4, ...paths4 };

export function hasFossilArtwork(fossilId: string | undefined): boolean {
  return fossilId !== undefined && Object.prototype.hasOwnProperty.call(FOSSIL_ARTWORK, fossilId);
}

/** Artwork never changes card effects or fossil discovery. */
export function FossilArtwork({ cardId, fossilId, emoji, emojiStyle, frame }: {
  cardId?: string; fossilId?: string; emoji: string; emojiStyle?: StyleProp<TextStyle>; frame?: { width: number; height: number };
}) {
  const scene = cardId && scenes[cardId];
  if (scene) return <Image accessible={false} source={{ uri: scene }} resizeMode="cover" style={StyleSheet.absoluteFill} />;
  const art = fossilId !== undefined && hasFossilArtwork(fossilId) ? FOSSIL_ARTWORK[fossilId] : undefined;
  if (!art) return <Text style={emojiStyle} allowFontScaling={false} accessible={false}>{emoji}</Text>;
  // The bundled portraits are square. Crop around each creature's head instead
  // of its feet when a card's art window is much wider than it is tall.
  const framed = frame ? {
    width: frame.width,
    height: Math.max(frame.width, frame.height),
    top: -(Math.max(frame.width, frame.height) - frame.height) * art.focusY,
  } : null;
  return <Image source={art.source} resizeMode="cover" style={[StyleSheet.absoluteFill, styles.image, framed]} accessible={false} />;
}

const styles = StyleSheet.create({ image: { width: '100%', height: '100%' } });
