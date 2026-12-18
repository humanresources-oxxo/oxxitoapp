// src/screens/RegisterScreen.tsx
// First-login PIN creation for an employee already in the real roster
// (no free-text name entry — the name comes from the roster lookup). Asks
// the birth date first so nobody else can claim the account.
import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, Platform, ActivityIndicator, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StepsHeader } from '../components/StepsHeader';
import { bajo, usePantallaBaja, useSinSubtitulo, ZonaTexto } from '../components/ZonaTexto';
import { Emblema } from '../components/Emblema';
import { OxField, OxLabel, OxHint } from '../components/OxField';
import { PinDots } from '../components/PinDots';
import { OxKeypad } from '../components/OxKeypad';
import { OxButton } from '../components/OxButton';
import { Icon } from '../components/Icon';
import { useOnboarding } from '../context/OnboardingContext';
import { registerPin, verificarFecha } from '../services/auth';
import { obtenerLlave } from '../services/sesion';
import { colors, fontFamily, radii, type } from '../theme/tokens';

const MENSAJES: Record<string, string> = {
  pin_already_set: 'Este número ya tiene un PIN. Usa "Inicia sesión".',
  weak_pin: 'Ese PIN es muy fácil de adivinar (como 1234 o 0000). Elige otro.',
  rh_asigna_pin: 'Por tu puesto, Recursos Humanos te asigna tu primer PIN. Pídeselo a RH.',
  fecha_incorrecta: 'La fecha no coincide con la que tiene RH. Revísala e intenta de nuevo.',
  rate_limited: 'Demasiados intentos. Espera un rato o pide a RH tu primer PIN.',
  not_found: 'No encontramos tu número de empleado.',
};

// 8 typed digits -> "DD/MM/AAAA" while typing, and 'AAAA-MM-DD' when valid.
function mostrarFecha(d: string) {
  const s = d.padEnd(8, '_');
  return `${s.slice(0, 2)}/${s.slice(2, 4)}/${s.slice(4, 8)}`;
}
function fechaIso(d: string): string | null {
  if (d.length !== 8) return null;
  const dia = +d.slice(0, 2), mes = +d.slice(2, 4), anio = +d.slice(4, 8);
  const f = new Date(Date.UTC(anio, mes - 1, dia));
  const hoy = new Date().getUTCFullYear();
  if (f.getUTCDate() !== dia || f.getUTCMonth() !== mes - 1 || anio < 1930 || anio > hoy - 14) return null;
  return `${d.slice(4, 8)}-${d.slice(2, 4)}-${d.slice(0, 2)}`;
}

// First login: the birth date when RH loaded it (checked against it,
// migration 38) and then the new PIN. Both are sent together at the end.
// Without a loaded date it goes straight to the PIN.
export function RegisterScreen({
  onBack,
  onContinue,
}: {
  onBack: () => void;
  onContinue: () => void;
}) {
  const baja = usePantallaBaja();
  const sinSub = useSinSubtitulo();
  const { empNum, verifiedName, regPin, setRegPin, pideFecha } = useOnboarding();
  const [paso, setPaso] = useState<'fecha' | 'pin'>(pideFecha ? 'fecha' : 'pin');
  const [fecha, setFecha] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  // Registered: the account now waits for its asesor / RH (migration 39).
  const [enEspera, setEnEspera] = useState(false);
  // Puestos whose first PIN comes from RH (migration 39): said right away,
  // not after typing a PIN. Without a birth date loaded this check counts
  // nothing (migration 62); with one, the date step answers the same.
  const [rhAsigna, setRhAsigna] = useState(false);
  useEffect(() => {
    if (pideFecha) return;
    verificarFecha(empNum, '')
      .then((st) => st === 'rh_asigna_pin' && setRhAsigna(true))
      .catch(() => {});
  }, [empNum, pideFecha]);
  const len = regPin.length;
  const iso = fechaIso(fecha);
  const ready = paso === 'fecha' ? !!iso : len === 4;

  const onKey = (k: string) => {
    setError('');
    if (paso === 'fecha') {
      if (fecha.length < 8) setFecha(fecha + k);
    } else if (len < 4) setRegPin(regPin + k);
  };
  const onDel = () => (paso === 'fecha' ? setFecha(fecha.slice(0, -1)) : setRegPin(regPin.slice(0, -1)));

  const back = () => {
    if (paso === 'pin' && pideFecha) {
      setPaso('fecha');
      setRegPin('');
      setError('');
    } else onBack();
  };

  const handleContinue = async () => {
    if (!ready || loading) return;
    if (paso === 'fecha') {
      // Checked right away (migration 62), so a wrong date never reaches the PIN.
      setLoading(true);
      setError('');
      const st = await verificarFecha(empNum, iso ?? '').catch(() => null);
      setLoading(false);
      if (st === null || st === 'ok') {
        setPaso('pin');
        return;
      }
      if (st === 'rh_asigna_pin') {
        setRhAsigna(true);
        return;
      }
      setError(MENSAJES[st] || 'No pudimos revisar tu fecha. Intenta de nuevo.');
      if (st === 'fecha_incorrecta') setFecha('');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const st = await registerPin(empNum, iso ?? '', regPin);
      if (st === 'pendiente') {
        setRegPin('');
        setEnEspera(true);
        return;
      }
      if (st === 'ok') {
        obtenerLlave(empNum, regPin).catch(() => {});
        onContinue();
        return;
      }
      setError(MENSAJES[st] || 'No pudimos crear tu PIN. Intenta de nuevo.');
      setRegPin('');
      if (st === 'fecha_incorrecta') {
        setFecha('');
        setPaso('fecha');
      }
    } catch {
      setError('No pudimos crear tu PIN. Intenta de nuevo.');
      setRegPin('');
    } finally {
      setLoading(false);
    }
  };

  if (rhAsigna) {
    return (
      <View style={styles.screen}>
        <View style={[styles.body, { paddingTop: Platform.OS === 'ios' ? 8 : 4 }]}>
          <StepsHeader active={1} onBack={onBack} />
          <ScrollView contentContainerStyle={styles.esperaScroll} showsVerticalScrollIndicator={false}>
            <View style={styles.espera}>
              <View style={styles.esperaOso}>
                <Emblema size={92} glow="rgba(227,6,19,.10)" />
              </View>
              <Text style={[styles.title, styles.centro]}>Tu PIN te lo da RH</Text>
              <Text style={[styles.sub, styles.centro]}>
                Por tu puesto, Recursos Humanos te asigna tu primer PIN. Pídeselo y entra con tu número {empNum} y ese PIN; la
                app te pedirá cambiarlo por uno tuyo.
              </Text>
            </View>
          </ScrollView>
        </View>
        <SafeAreaView edges={['bottom']} style={styles.cta}>
          <OxButton onPress={onBack} icon={<Icon name="check" size={19} color={colors.white} />}>
            Entendido
          </OxButton>
        </SafeAreaView>
      </View>
    );
  }

  if (enEspera) {
    // Centered, with the mascot and what happens next, so the screen does not
    // look empty while the account waits for approval.
    const pasos = [
      { texto: 'Guardamos tu PIN', estado: 'hecho' as const },
      { texto: 'Tu asesor o RH aprueba tu cuenta', estado: 'ahora' as const },
      { texto: 'Entras con tu número y tu PIN', estado: 'luego' as const },
    ];
    return (
      <View style={styles.screen}>
        <View style={[styles.body, { paddingTop: Platform.OS === 'ios' ? 8 : 4 }]}>
          <StepsHeader active={1} onBack={onBack} />
          <ScrollView contentContainerStyle={styles.esperaScroll} showsVerticalScrollIndicator={false}>
            <View style={styles.espera}>
              <View style={styles.esperaOso}>
                <Emblema size={92} glow="rgba(227,6,19,.10)" />
              </View>
              <Text style={[styles.title, styles.centro]}>¡Listo! Falta un paso</Text>
              <Text style={[styles.sub, styles.centro]}>Para cuidar tu cuenta, tu asesor o Recursos Humanos tiene que aprobarla.</Text>
              <View style={styles.pasos}>
                {pasos.map((p, i) => (
                  <View key={p.texto} style={[styles.paso, i > 0 && styles.pasoLinea]}>
                    <View style={[styles.pasoNum, p.estado === 'hecho' && styles.pasoHecho, p.estado === 'ahora' && styles.pasoAhora]}>
                      {p.estado === 'hecho' ? (
                        <Icon name="check" size={15} color={colors.white} />
                      ) : (
                        <Text style={[styles.pasoNumTexto, p.estado === 'ahora' && { color: colors.white }]}>{i + 1}</Text>
                      )}
                    </View>
                    <Text style={[styles.pasoTexto, p.estado === 'luego' && { color: colors.ink3 }]}>{p.texto}</Text>
                    {p.estado === 'ahora' ? <Text style={styles.pasoEtiqueta}>En revisión</Text> : null}
                  </View>
                ))}
              </View>
              <Text style={[styles.nota, styles.centro]}>Número {empNum}. Si tarda, avísale a tu asesor que ya te registraste.</Text>
            </View>
          </ScrollView>
        </View>
        <SafeAreaView edges={['bottom']} style={styles.cta}>
          <OxButton onPress={onBack} icon={<Icon name="check" size={19} color={colors.white} />}>
            Entendido
          </OxButton>
        </SafeAreaView>
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <View style={[styles.body, { paddingTop: Platform.OS === 'ios' ? 8 : 4 }]}>
        <StepsHeader active={1} onBack={back} />

        {/* Text scrolls on short screens; the keypad always fits above the button. */}
        <ZonaTexto>
          <View style={[styles.head, baja && bajo.head]}>
            {baja ? null : <Text style={styles.kicker}>Primer ingreso</Text>}
            <Text style={[styles.title, baja && bajo.title]}>{paso === 'fecha' ? 'Confirma que eres tú' : 'Crea tu PIN'}</Text>
            {sinSub ? null : (
              <Text style={[styles.sub, baja && bajo.sub]}>
                {verifiedName ? `Hola, ${verifiedName}. ` : ''}
                {paso === 'fecha'
                  ? 'Para proteger tu cuenta, escribe tu fecha de nacimiento.'
                  : 'Crea un PIN de 4 dígitos para entrar a Conasim.'}
              </Text>
            )}
          </View>

          <View style={[styles.fields, baja && bajo.fields]}>
            <OxField icon="badge" label="Número de empleado" value={empNum} locked tail="Verificado" />
            {paso === 'fecha' ? (
              <View>
                <OxField icon="calendar" label="Fecha de nacimiento" value={mostrarFecha(fecha)} focused tail="DD/MM/AAAA" />
                {fecha.length === 8 && !iso ? <OxHint>Revisa la fecha: día, mes y año completos.</OxHint> : null}
                {error ? <OxHint>{error}</OxHint> : null}
              </View>
            ) : (
              <View>
                <OxLabel>Crea tu PIN de acceso</OxLabel>
                <View style={{ paddingVertical: 6, paddingHorizontal: 2 }}>
                  <PinDots length={len} total={4} />
                </View>
                <OxHint>Usarás este PIN cada vez que ingreses a Conasim. Evita 1234, 0000 y similares.</OxHint>
                {error ? <OxHint>{error}</OxHint> : null}
              </View>
            )}
          </View>
        </ZonaTexto>

        <OxKeypad onKey={onKey} onDel={onDel} />
      </View>

      <SafeAreaView edges={['bottom']} style={styles.cta}>
        <OxButton
          disabled={!ready || loading}
          onPress={handleContinue}
          icon={loading ? <ActivityIndicator color={colors.white} /> : <Icon name="arrowR" size={19} color={colors.white} />}
        >
          {paso === 'fecha' ? 'Continuar' : 'Crear PIN'}
        </OxButton>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  body: {
    flex: 1,
  },
  head: {
    paddingHorizontal: 24,
    paddingTop: 22,
    paddingBottom: 6,
  },
  kicker: {
    ...type.eyebrow,
    color: colors.oxRed,
    marginBottom: 10,
  },
  title: {
    ...type.title,
    color: colors.ink,
  },
  sub: {
    ...type.body,
    color: colors.ink2,
    marginTop: 10,
    maxWidth: 300,
  },
  esperaScroll: { flexGrow: 1, justifyContent: 'center', paddingVertical: 12 },
  espera: { alignItems: 'center', paddingHorizontal: 24, gap: 8 },
  esperaOso: { marginBottom: 6 },
  centro: { textAlign: 'center', alignSelf: 'center' },
  pasos: { alignSelf: 'stretch', marginTop: 14, borderRadius: radii.xl, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.white, paddingHorizontal: 14 },
  paso: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 13 },
  pasoLinea: { borderTopWidth: 1, borderTopColor: colors.line },
  pasoNum: { width: 28, height: 28, borderRadius: 14, backgroundColor: colors.field, alignItems: 'center', justifyContent: 'center' },
  pasoHecho: { backgroundColor: colors.ok },
  pasoAhora: { backgroundColor: colors.oxRed },
  pasoNumTexto: { fontFamily: fontFamily.extrabold, fontSize: 13, color: colors.ink2 },
  pasoTexto: { flex: 1, fontFamily: fontFamily.semibold, fontSize: 14.5, color: colors.ink },
  pasoEtiqueta: { fontFamily: fontFamily.bold, fontSize: 11.5, color: colors.oxRed, backgroundColor: '#FDE7E6', borderRadius: radii.pill, paddingHorizontal: 9, paddingVertical: 3, overflow: 'hidden' },
  nota: { marginTop: 10, fontFamily: fontFamily.medium, fontSize: 13, lineHeight: 19, color: colors.ink2, maxWidth: 300 },
  fields: {
    paddingHorizontal: 24,
    paddingTop: 18,
    gap: 16,
  },
  cta: {
    paddingHorizontal: 24,
    paddingTop: 16,
  },

});
