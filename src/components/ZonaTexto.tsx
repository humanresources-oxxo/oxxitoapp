// src/components/ZonaTexto.tsx
// The text part of the login / registration screens. On a short screen it
// scrolls, so the keypad always fits above the Continuar button, and it stays
// scrolled to the end: the field being typed (always the last one) is visible.
// On a short screen (iPhone SE) the screens also use `bajo` to drop the
// kicker and shrink the title, so the title is not scrolled out of sight.
import React, { useRef } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions } from 'react-native';
import { escalaTexto } from '../utils/escalaTexto';

export function usePantallaBaja() {
  return useWindowDimensions().height < 700;
}

// Short screen and the iPhone text size turned up: there is only room for
// the title and the field, so login and registration also drop the subtitle
// (the field label already says what to type). Verify keeps it: its errors
// go there.
export function useSinSubtitulo() {
  return usePantallaBaja() && escalaTexto > 1.1;
}

export const bajo = StyleSheet.create({
  head: { paddingTop: 4 },
  title: { fontSize: 24, lineHeight: 28 },
  sub: { marginTop: 4 },
  fields: { paddingTop: 10, gap: 10 },
});

export function ZonaTexto({ children }: { children: React.ReactNode }) {
  const ref = useRef<ScrollView>(null);
  return (
    <ScrollView
      ref={ref}
      style={{ flex: 1 }}
      contentContainerStyle={{ paddingBottom: 8 }}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
      onContentSizeChange={() => ref.current?.scrollToEnd({ animated: false })}
      onLayout={() => ref.current?.scrollToEnd({ animated: false })}
    >
      {children}
    </ScrollView>
  );
}
