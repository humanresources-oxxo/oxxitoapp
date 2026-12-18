// src/components/Emblema.tsx
// The Conasim emblem (the round logo of the app icon), where the bear mascot
// used to be: Welcome, registration, Verify, Inicio, Chat and Perfil.
import React from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { colors } from '../theme/tokens';

// 300 px copy of assets/images/conoxxo-emblem.png (the 512 px one is for the icons).
export const EMBLEMA_IMG = require('../../assets/images/conoxxo-emblema-chico.png');

/** Large emblem with a soft glow behind it: Welcome and registration. */
export function Emblema({ size = 180, glow = 'rgba(255,255,255,.55)' }: { size?: number; glow?: string }) {
  const lado = size * 0.78;
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <View style={[styles.glow, { width: size * 0.96, height: size * 0.96, borderRadius: (size * 0.96) / 2, backgroundColor: glow }]} />
      <Image source={EMBLEMA_IMG} style={{ width: lado, height: lado }} resizeMode="contain" accessibilityIgnoresInvertColors />
    </View>
  );
}

/** Round avatar: top headers, chat bubbles, Verify and Perfil. */
// The emblem is itself a round badge, so it fills the circle (no white ring).
export function EmblemaAvatar({ size = 38, bg = colors.white }: { size?: number; bg?: string }) {
  const lado = size;
  return (
    <View style={[styles.avatar, { width: size, height: size, borderRadius: size / 2, backgroundColor: bg }]}>
      <Image source={EMBLEMA_IMG} style={{ width: lado, height: lado }} resizeMode="contain" accessibilityIgnoresInvertColors />
    </View>
  );
}

const styles = StyleSheet.create({
  glow: { position: 'absolute', opacity: 0.9 },
  avatar: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
});
