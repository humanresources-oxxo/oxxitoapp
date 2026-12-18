// src/screens/SplashScreen.tsx
// App-open animation. The Conasim emblem drops in over a warm sun glow and
// keeps floating, a few glints twinkle around it, and the name comes up under
// it; a thin bar at the bottom fills while the app gets ready. With "reduce motion" on, everything is shown in
// place, without movement.
import React, { useEffect, useRef } from 'react';
import { View, Image, Text, StyleSheet, Animated, Easing, AccessibilityInfo, Platform } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { EMBLEMA_IMG } from '../components/Emblema';
import { Icon } from '../components/Icon';
import { gradients, colors, fontFamily, radii, oscuro } from '../theme/tokens';

const BRILLO = require('../../assets/images/splash-brillo.png');
const SOMBRA = require('../../assets/images/splash-sombra.png');

// The first time the whole show (2.8 s); after that, the same animation at
// about half the time (1.3 s), so opening the app every day is not a wait.
const VISTO = 'oxxito:splashVisto';
const RAPIDO = (() => {
  try {
    const ls = (globalThis as { localStorage?: Storage }).localStorage;
    if (!ls) return false;
    const visto = ls.getItem(VISTO) === '1';
    ls.setItem(VISTO, '1');
    return visto;
  } catch {
    return false;
  }
})();
const T = RAPIDO ? 0.45 : 1;
const ms = (n: number) => Math.round(n * T);
const SALIDA = ms(2300);
const FIN = ms(2820);
const ANCHO_BARRA = 132;

// Stars around the emblem: where, how big and when each one starts.
// In the emblem's colors: ray orange, arrow blue and sphere red.
const [NARANJA, AZUL, ROJO] = oscuro ? ['#FFC24A', '#5BB8F2', '#FF7A5C'] : ['#F59E0B', '#1C8BD6', '#EF4130'];
const ESTRELLAS = [
  { top: 14, left: 30, size: 28, color: NARANJA, delay: ms(650) },
  { top: 116, right: 14, size: 20, color: AZUL, delay: ms(950) },
  { top: 166, left: 36, size: 16, color: ROJO, delay: ms(1250) },
];

export function SplashScreen({ onDone }: { onDone: () => void }) {
  const v = useRef({
    entra: new Animated.Value(0), // emblem: 0 below and small -> 1 in place
    halo: new Animated.Value(0),
    flota: new Animated.Value(0), // idle float, 0 <-> 1
    logo: new Animated.Value(0),
    lema: new Animated.Value(0),
    barra: new Animated.Value(0),
    sale: new Animated.Value(0),
    estrellas: ESTRELLAS.map(() => new Animated.Value(0)),
  }).current;

  useEffect(() => {
    let vivo = true;
    const timers: ReturnType<typeof setTimeout>[] = [];
    const bucles: Animated.CompositeAnimation[] = [];
    const luego = (ms: number, fn: () => void) => timers.push(setTimeout(() => vivo && fn(), ms));
    const nativo = { useNativeDriver: true };

    const animar = () => {
      // Emblem: springs up into place over its halo.
      Animated.spring(v.entra, { toValue: 1, damping: 9, stiffness: 110, mass: 0.8, ...nativo }).start();
      Animated.timing(v.halo, { toValue: 1, duration: ms(520), easing: Easing.out(Easing.back(1.4)), ...nativo }).start();

      // Then it floats gently for as long as the splash is up.
      luego(ms(650), () => {
        const flotar = Animated.loop(
          Animated.sequence([
            Animated.timing(v.flota, { toValue: 1, duration: 850, easing: Easing.inOut(Easing.sin), ...nativo }),
            Animated.timing(v.flota, { toValue: 0, duration: 850, easing: Easing.inOut(Easing.sin), ...nativo }),
          ])
        );
        bucles.push(flotar);
        flotar.start();
      });

      // Stars twinkle, one after another.
      ESTRELLAS.forEach((e, i) =>
        luego(e.delay, () => {
          const brillar = Animated.loop(
            Animated.sequence([
              Animated.timing(v.estrellas[i], { toValue: 1, duration: 420, easing: Easing.out(Easing.quad), ...nativo }),
              Animated.timing(v.estrellas[i], { toValue: 0, duration: 520, easing: Easing.in(Easing.quad), ...nativo }),
              Animated.delay(260),
            ])
          );
          bucles.push(brillar);
          brillar.start();
        })
      );

      // Logo, then its line, then the bar that fills until the app opens.
      luego(ms(450), () => Animated.timing(v.logo, { toValue: 1, duration: ms(480), easing: Easing.out(Easing.cubic), ...nativo }).start());
      luego(ms(800), () => Animated.timing(v.lema, { toValue: 1, duration: ms(380), easing: Easing.out(Easing.cubic), ...nativo }).start());
      luego(ms(500), () => Animated.timing(v.barra, { toValue: 1, duration: SALIDA - ms(600), easing: Easing.inOut(Easing.cubic), ...nativo }).start());

      luego(SALIDA, () => Animated.timing(v.sale, { toValue: 1, duration: ms(420), easing: Easing.in(Easing.cubic), ...nativo }).start());
      luego(FIN, onDone);
    };

    const quieto = () => {
      [v.entra, v.halo, v.logo, v.lema, v.barra].forEach((x) => x.setValue(1));
      luego(ms(1500), onDone);
    };

    const consulta = AccessibilityInfo.isReduceMotionEnabled?.();
    if (consulta) consulta.then((reducir) => vivo && (reducir ? quieto() : animar())).catch(() => vivo && animar());
    else animar();

    return () => {
      vivo = false;
      timers.forEach(clearTimeout);
      bucles.forEach((b) => b.stop());
    };
  }, []);

  const rango = (x: Animated.Value, de: number, a: number) => x.interpolate({ inputRange: [0, 1], outputRange: [de, a] });

  return (
    <Animated.View style={[styles.fill, { opacity: rango(v.sale, 1, 0) }]}>
      <LinearGradient
        colors={gradients.splash.colors}
        locations={gradients.splash.locations}
        start={gradients.splash.start}
        end={gradients.splash.end}
        style={styles.fill}
      >
        <Animated.View style={[styles.stage, { transform: [{ translateY: rango(v.sale, 0, -18) }] }]}>
          <View style={styles.escena}>
            <Animated.Image
              source={BRILLO}
              style={[styles.brillo, { opacity: Animated.multiply(v.halo, oscuro ? 0.5 : 0.7), transform: [{ scale: Animated.add(rango(v.halo, 0.6, 1), rango(v.flota, 0, 0.06)) }] }]}
            />

            {ESTRELLAS.map(({ size, color, delay, ...pos }, i) => (
              <Animated.View
                key={i}
                style={[
                  styles.estrella,
                  pos,
                  {
                    opacity: v.estrellas[i],
                    transform: [{ scale: rango(v.estrellas[i], 0.3, 1) }, { rotate: v.estrellas[i].interpolate({ inputRange: [0, 1], outputRange: ['-30deg', '20deg'] }) }],
                  },
                ]}
              >
                <Icon name="sparkle" size={size} color={color} fill />
              </Animated.View>
            ))}

            <Animated.View
              style={{
                opacity: v.entra.interpolate({ inputRange: [0, 0.25, 1], outputRange: [0, 1, 1], extrapolate: 'clamp' }),
                transform: [{ translateY: Animated.add(rango(v.entra, 70, 0), rango(v.flota, 0, -7)) }, { scale: rango(v.entra, 0.4, 1) }],
              }}
            >
              <Image source={EMBLEMA_IMG} style={styles.emblema} resizeMode="contain" accessibilityLabel="Conasim" />
            </Animated.View>

            {/* Its soft shadow shrinks a little when it floats up. */}
            <Animated.Image source={SOMBRA} style={[styles.sombra, { opacity: Animated.multiply(v.entra, oscuro ? 0.9 : 0.55), transform: [{ scaleX: rango(v.flota, 1, 0.84) }] }]} />
          </View>

          <Animated.View style={[styles.marca, { opacity: v.logo, transform: [{ translateY: rango(v.logo, 20, 0) }, { scale: rango(v.logo, 0.92, 1) }] }]}>
            <Text style={[styles.nombre, NOMBRE_WEB]} accessibilityRole="header">Conasim</Text>
            <Animated.Text style={[styles.tagline, { opacity: v.lema }]}>Tu asistente del reglamento</Animated.Text>
          </Animated.View>
        </Animated.View>

        <Animated.View style={[styles.barra, { opacity: v.lema }]} accessibilityRole="progressbar" accessibilityLabel="Abriendo Conasim">
          <Animated.View style={[styles.barraLlena, { transform: [{ translateX: rango(v.barra, -ANCHO_BARRA, 0) }] }]} />
        </Animated.View>
      </LinearGradient>
    </Animated.View>
  );
}

// On the web the name takes the emblem's red gradient (clipped to the
// letters); elsewhere it stays the plain logo red.
const NOMBRE_WEB = (Platform.OS === 'web'
  ? {
      backgroundImage: oscuro ? 'linear-gradient(180deg, #FF6B5C, #F02A1F)' : 'linear-gradient(180deg, #F0483A, #C8000F)',
      WebkitBackgroundClip: 'text',
      backgroundClip: 'text',
      color: 'transparent',
    }
  : {}) as object;

const styles = StyleSheet.create({
  fill: {
    ...StyleSheet.absoluteFill,
    overflow: 'hidden',
  },
  // Emblem, name and line as one block, a little above the middle.
  stage: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingBottom: 70,
  },
  escena: {
    width: 280,
    height: 250,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brillo: {
    position: 'absolute',
    top: -50,
    left: -20,
    width: 320,
    height: 320,
  },
  estrella: { position: 'absolute' },
  emblema: {
    width: 196,
    height: 196,
  },
  sombra: {
    width: 112,
    height: 20,
    marginTop: 8,
  },
  marca: {
    alignItems: 'center',
    marginTop: 14,
  },
  nombre: {
    fontFamily: fontFamily.marca,
    fontSize: 60,
    lineHeight: 70,
    letterSpacing: -0.8,
    color: oscuro ? '#FF5A4B' : colors.oxRed,
  },
  tagline: {
    fontFamily: fontFamily.bold,
    fontSize: 13.5,
    letterSpacing: 1.3,
    textTransform: 'uppercase',
    color: colors.ink2,
    marginTop: 8,
  },
  barra: {
    position: 'absolute',
    bottom: '9%',
    alignSelf: 'center',
    width: ANCHO_BARRA,
    height: 5,
    borderRadius: radii.pill,
    backgroundColor: oscuro ? 'rgba(255,255,255,.12)' : 'rgba(190,110,20,.16)',
    overflow: 'hidden',
  },
  barraLlena: {
    width: ANCHO_BARRA,
    height: 5,
    borderRadius: radii.pill,
    backgroundColor: colors.oxRed,
  },
});
