// src/screens/AlertaScreen.tsx
// Botón de alerta · CERCA SIEMPRE inside the app: the same report as the
// DashboardsOxxo web form (/alerta/), mailed to RH by the Apps Script
// (services/alerta.ts). Only the topic and the store are required; the store
// starts with the one in the profile, and the name stays empty unless the
// person chooses to put it: the report can be anonymous.
import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Image, Linking, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { LinearGradient } from 'expo-linear-gradient';
import { Encabezado } from '../components/Encabezado';
import { Fondo } from '../components/Fondo';
import { Icon } from '../components/Icon';
import { Pressable } from '../components/Pressable';
import { enviarAlerta, MAX_DESCRIPCION_ALERTA, MAX_FOTOS_ALERTA, TIPOS_ALERTA } from '../services/alerta';
import { getJson, storageKeys } from '../services/appStorage';
import { ImagenNueva, prepararImagen } from '../services/notices';
import { buscarTienda, cargarTiendas, sugerirTiendas, Tienda } from '../services/tiendas';
import { colors, fontFamily, gradients, radii, shadows, type, oscuro } from '../theme/tokens';

const PERRITO = require('../../assets/images/perrito-alerta.png');

type Sesion = { nombre?: string; tienda?: string } | null;

export function AlertaScreen({ onBack }: { onBack: () => void }) {
  const [tipo, setTipo] = useState('');
  const [tienda, setTienda] = useState('');
  const [elegida, setElegida] = useState<Tienda | null>(null);
  const [tiendas, setTiendas] = useState<Tienda[]>([]);
  const [catalogoListo, setCatalogoListo] = useState(false);
  const [descripcion, setDescripcion] = useState('');
  const [fotos, setFotos] = useState<ImagenNueva[]>([]);
  const [preparando, setPreparando] = useState(false);
  const [nombre, setNombre] = useState('');
  const [telefono, setTelefono] = useState('');
  const [miNombre, setMiNombre] = useState('');
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [enviado, setEnviado] = useState(false);

  useEffect(() => {
    let activo = true;
    Promise.all([getJson<Sesion>(storageKeys.session, null), cargarTiendas().catch(() => [] as Tienda[])]).then(([s, lista]) => {
      if (!activo) return;
      setMiNombre(s?.nombre?.trim() ?? '');
      setTiendas(lista);
      setCatalogoListo(true);
      // The profile's store as a starting value, only when it is in the catalog
      // (someone from the office starts with the field empty).
      const suya = buscarTienda(lista, s?.tienda);
      if (suya) {
        setTienda(suya.tienda);
        setElegida(suya);
      }
    });
    return () => {
      activo = false;
    };
  }, []);

  const sugerencias = useMemo(() => (elegida ? [] : sugerirTiendas(tiendas, tienda)), [tiendas, tienda, elegida]);
  const sinCatalogo = catalogoListo && !tiendas.length;

  const cambiarTienda = (v: string) => {
    setTienda(v);
    setElegida(null);
    setError('');
  };
  const elegirTienda = (t: Tienda) => {
    setTienda(t.tienda);
    setElegida(t);
    setError('');
  };

  const agregarFotos = async () => {
    setError('');
    const r = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: 'images',
      allowsMultipleSelection: true,
      selectionLimit: MAX_FOTOS_ALERTA - fotos.length,
      quality: 1,
    });
    if (r.canceled || !r.assets?.length) return;
    setPreparando(true);
    try {
      const nuevas: ImagenNueva[] = [];
      for (const a of r.assets.slice(0, MAX_FOTOS_ALERTA - fotos.length)) nuevas.push(await prepararImagen(a.uri, a.width, a.height));
      setFotos((xs) => [...xs, ...nuevas].slice(0, MAX_FOTOS_ALERTA));
    } catch {
      setError('No pudimos preparar una de las fotos. Prueba con otra.');
    } finally {
      setPreparando(false);
    }
  };

  const enviar = async () => {
    if (enviando) return;
    if (!tipo) return setError('Elige qué quieres reportar.');
    if (!tienda.trim()) return setError('Escribe tu tienda y elígela de la lista.');
    if (!elegida && !sinCatalogo) return setError('Elige tu tienda de la lista (búscala por nombre o por CR).');
    if (!nombre.trim()) return setError('Escribe tu nombre.');
    if (telefono.replace(/\D/g, '').length < 10) return setError('Escribe tu teléfono a 10 dígitos.');
    setError('');
    setEnviando(true);
    try {
      await enviarAlerta({ tipo, tienda: elegida?.tienda ?? tienda, cr: elegida?.cr, descripcion, nombre, telefono, fotos });
      setEnviado(true);
    } catch (e) {
      const motivo = String((e as Error)?.message ?? '');
      setError(/fetch|network|red/i.test(motivo) ? 'Sin conexión. Revisa tu señal e intenta de nuevo.' : `No se pudo enviar: ${motivo}`);
    } finally {
      setEnviando(false);
    }
  };

  const otroReporte = () => {
    setTipo('');
    setDescripcion('');
    setFotos([]);
    setNombre('');
    setTelefono('');
    setEnviado(false);
  };

  if (enviado) {
    return (
      <View style={styles.screen}>
        <Fondo />
        <Encabezado titulo="Botón de alerta" eyebrow="Cerca siempre" onBack={onBack} />
        <View style={styles.content}>
          <View style={[styles.card, styles.listo]} accessibilityLiveRegion="polite">
            <View style={styles.listoIcono}>
              <Icon name="check" size={30} color={colors.white} strokeWidth={2.6} />
            </View>
            <Text style={styles.listoTitulo}>Reporte enviado</Text>
            <Text style={styles.listoTexto}>Ya recibimos tu reporte y le daremos seguimiento.</Text>
            <Pressable accessibilityRole="button" style={styles.botonSecundario} onPress={otroReporte}>
              <Text style={styles.botonSecundarioText}>Enviar otro reporte</Text>
            </Pressable>
            <Pressable accessibilityRole="button" style={styles.enlace} onPress={onBack}>
              <Text style={styles.enlaceText}>Volver a Inicio</Text>
            </Pressable>
          </View>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <Fondo />
      <Encabezado titulo="Botón de alerta" eyebrow="Cerca siempre" onBack={onBack} />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        {/* Intro: the dog peeks over the red card, like on Inicio. */}
        <View style={styles.intro}>
          <LinearGradient colors={['#B5101D', '#6E0B15', '#2A0709']} start={{ x: 0, y: 0.3 }} end={{ x: 1, y: 1 }} style={styles.introFondo} />
          <View style={styles.introCopy}>
            <Text style={styles.introTitulo}>¿Necesitas ayuda?</Text>
            <Text style={styles.introTexto}>Repórtalo directo y te damos seguimiento.</Text>
          </View>
          <Image source={PERRITO} style={styles.introPerrito} resizeMode="contain" accessibilityIgnoresInvertColors />
        </View>

        {/* An emergency is not a report: 911 first, in sight and easy to tap. */}
        <Pressable accessibilityRole="button" accessibilityLabel="Peligro inmediato: llamar al 911" style={styles.emergencia} onPress={() => Linking.openURL('tel:911').catch(() => {})}>
          <View style={styles.emergenciaIcono}>
            <Icon name="phone" size={18} color={colors.white} />
          </View>
          <Text style={styles.emergenciaTexto}>
            ¿Peligro inmediato? <Text style={styles.emergenciaFuerte}>Llama al 911</Text>
          </Text>
          <Icon name="chevR" size={18} color={colors.rojoTexto} />
        </Pressable>

        <View style={styles.card}>
          <Paso n={1} titulo="¿Qué quieres reportar?" />
          <View style={styles.tipos} accessibilityRole="radiogroup">
            {TIPOS_ALERTA.map((t) => {
              const activo = tipo === t.valor;
              return (
                <Pressable
                  key={t.valor}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: activo }}
                  style={[styles.tipo, activo && styles.tipoActivo]}
                  onPress={() => {
                    setTipo(t.valor);
                    setError('');
                  }}
                >
                  <Image source={t.icono} style={[styles.tipoIcono, oscuro && styles.tipoIconoOscuro]} accessibilityIgnoresInvertColors />
                  <Text style={[styles.tipoTexto, activo && styles.tipoTextoActivo]}>{t.valor}</Text>
                  <View style={[styles.radio, activo && styles.radioActivo]}>{activo ? <Icon name="check" size={14} color={colors.white} strokeWidth={3} /> : null}</View>
                </Pressable>
              );
            })}
          </View>
        </View>

        <View style={styles.card}>
          <Paso n={2} titulo="¿En qué tienda?" />
          <View style={styles.inputWrap}>
            <TextInput
              style={styles.input}
              value={tienda}
              onChangeText={cambiarTienda}
              accessibilityLabel="Tienda"
              placeholder="Escribe el nombre o el CR"
              placeholderTextColor={colors.placeholder}
              autoCapitalize="words"
              autoCorrect={false}
            />
          </View>
          {sugerencias.map((t) => (
            <Pressable key={t.cr} style={styles.sugerencia} onPress={() => elegirTienda(t)} accessibilityRole="button">
              <Icon name="pin" size={17} color={colors.oxRed} />
              <View style={{ flex: 1 }}>
                <Text style={styles.sugerenciaTienda}>{t.tienda}</Text>
                <Text style={styles.sugerenciaMeta}>{t.cr}</Text>
              </View>
            </Pressable>
          ))}
          <Text style={styles.ayuda} accessibilityLiveRegion="polite">
            {elegida
              ? `CR ${elegida.cr}`
              : !catalogoListo
                ? 'Cargando las tiendas…'
                : sinCatalogo
                  ? 'Sin lista de tiendas (sin conexión): escribe el nombre de tu tienda.'
                  : sugerencias.length
                    ? 'Elige tu tienda de la lista.'
                    : tienda.trim()
                      ? 'Esa tienda no está en la lista. Búscala por nombre o por CR.'
                      : 'Escribe el nombre o el CR y elige tu tienda de la lista.'}
          </Text>
        </View>

        <View style={styles.card}>
          <Paso n={3} titulo="Cuéntanos más" opcional />
          <View style={[styles.inputWrap, styles.inputWrapLargo]}>
            <TextInput
              style={[styles.input, styles.inputLargo]}
              value={descripcion}
              onChangeText={setDescripcion}
              accessibilityLabel="Descripción"
              placeholder="¿Qué pasó, cuándo y quiénes estuvieron involucrados?"
              placeholderTextColor={colors.placeholder}
              multiline
              maxLength={MAX_DESCRIPCION_ALERTA}
            />
          </View>
          {fotos.length ? (
            <View style={styles.fotos}>
              {fotos.map((f, i) => (
                <View key={f.uri + i} style={styles.foto}>
                  <Image source={{ uri: `data:${f.mime};base64,${f.data}` }} style={styles.fotoImg} resizeMode="cover" />
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Quitar la foto ${i + 1}`}
                    style={styles.fotoQuitar}
                    onPress={() => setFotos((xs) => xs.filter((_, j) => j !== i))}
                  >
                    <Icon name="close" size={14} color={colors.white} strokeWidth={2.6} />
                  </Pressable>
                </View>
              ))}
            </View>
          ) : null}
          {fotos.length < MAX_FOTOS_ALERTA ? (
            <Pressable accessibilityRole="button" style={styles.botonSecundario} onPress={agregarFotos} disabled={preparando}>
              {preparando ? <ActivityIndicator color={colors.oxRed} /> : <Icon name="clip" size={18} color={colors.oxRedDark} />}
              <Text style={styles.botonSecundarioText}>{fotos.length ? 'Agregar otra foto' : 'Agregar fotos como evidencia'}</Text>
            </Pressable>
          ) : null}
          <Text style={styles.ayuda}>Hasta {MAX_FOTOS_ALERTA} fotos.</Text>
        </View>

        <View style={styles.card}>
          <Paso n={4} titulo="Tus datos" />
          <Text style={styles.label}>Nombre</Text>
          <View style={styles.inputWrap}>
            <TextInput
              style={styles.input}
              value={nombre}
              onChangeText={setNombre}
              accessibilityLabel="Nombre"
              placeholder="Tu nombre completo"
              placeholderTextColor={colors.placeholder}
              autoCapitalize="words"
              autoCorrect={false}
              maxLength={80}
            />
          </View>
          {miNombre && !nombre ? (
            <Pressable accessibilityRole="button" style={styles.usarNombre} onPress={() => setNombre(miNombre)}>
              <Icon name="user" size={15} color={colors.oxRedDark} />
              <Text style={styles.usarNombreText}>Poner mi nombre</Text>
            </Pressable>
          ) : null}
          <Text style={[styles.label, { marginTop: 12 }]}>
            Teléfono <Text style={styles.labelNota}>(para llamarte)</Text>
          </Text>
          <View style={styles.inputWrap}>
            <TextInput
              style={styles.input}
              value={telefono}
              onChangeText={setTelefono}
              accessibilityLabel="Teléfono"
              placeholder="10 dígitos"
              placeholderTextColor={colors.placeholder}
              keyboardType="phone-pad"
              maxLength={20}
            />
          </View>
          <Text style={styles.ayuda}>Te llamaremos a este número para darte seguimiento.</Text>
        </View>

        {error ? (
          <Text style={styles.error} accessibilityRole="alert">
            {error}
          </Text>
        ) : null}
        <Pressable accessibilityRole="button" onPress={enviar} disabled={enviando} style={({ pressed }) => [pressed && { opacity: 0.85 }]}>
          <LinearGradient colors={gradients.oxGrad.colors} start={gradients.oxGrad.start} end={gradients.oxGrad.end} style={[styles.enviar, enviando && { opacity: 0.7 }]}>
            {enviando ? <ActivityIndicator color={colors.white} /> : <Icon name="send" size={19} color={colors.white} strokeWidth={2.2} />}
            <Text style={styles.enviarText}>{enviando ? 'Enviando…' : 'Enviar reporte'}</Text>
          </LinearGradient>
        </Pressable>
        <Text style={styles.pie}>Solo el tema y la tienda son obligatorios.</Text>
      </ScrollView>
    </View>
  );
}

function Paso({ n, titulo, opcional }: { n: number; titulo: string; opcional?: boolean }) {
  return (
    <View style={styles.paso}>
      <View style={styles.pasoN}>
        <Text style={styles.pasoNText}>{n}</Text>
      </View>
      <Text style={styles.pasoTitulo} accessibilityRole="header">
        {titulo}
        {opcional ? <Text style={styles.labelNota}> (opcional)</Text> : null}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 32, gap: 14 },
  intro: { marginTop: 30, minHeight: 92, borderRadius: 22, justifyContent: 'center' },
  introFondo: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, borderRadius: 22 },
  introCopy: { paddingLeft: 18, paddingRight: 128, paddingVertical: 14 },
  introTitulo: { fontFamily: fontFamily.titulo, fontSize: 20, lineHeight: 25, color: colors.white },
  introTexto: { fontFamily: fontFamily.semibold, fontSize: 13, lineHeight: 18, color: 'rgba(255,255,255,.92)', marginTop: 3 },
  introPerrito: { position: 'absolute', right: 10, bottom: 0, width: 133, height: 114 },
  card: { borderRadius: radii.xl, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, padding: 16, ...shadows.card },
  paso: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 12 },
  pasoN: { width: 28, height: 28, borderRadius: 14, backgroundColor: colors.oxRed, alignItems: 'center', justifyContent: 'center' },
  pasoNText: { fontFamily: fontFamily.extrabold, fontSize: 13.5, color: colors.white },
  pasoTitulo: { flex: 1, fontFamily: fontFamily.titulo, fontSize: 18, lineHeight: 23, color: colors.ink },
  tipos: { gap: 8 },
  tipo: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 64, padding: 8, paddingRight: 12, borderRadius: radii.lg, borderWidth: 1.5, borderColor: colors.line2, backgroundColor: colors.card },
  tipoActivo: { borderColor: colors.oxRed, backgroundColor: '#FFF1EE' },
  tipoIcono: { width: 48, height: 48, borderRadius: 12 },
  // The drawings have a white square: dimmed a little in dark mode so they do not glare.
  tipoIconoOscuro: { opacity: 0.78 },
  tipoTexto: { flex: 1, fontFamily: fontFamily.bold, fontSize: 14.5, lineHeight: 19, color: colors.ink },
  tipoTextoActivo: { color: colors.oxRedDark },
  radio: { width: 24, height: 24, borderRadius: 12, borderWidth: 2, borderColor: colors.line2, alignItems: 'center', justifyContent: 'center' },
  radioActivo: { backgroundColor: colors.oxRed, borderColor: colors.oxRed },
  label: { ...type.label, color: colors.ink, marginBottom: 6 },
  labelNota: { fontFamily: fontFamily.medium, fontSize: 13, color: colors.ink3 },
  inputWrap: { flexDirection: 'row', alignItems: 'center', borderWidth: 1.5, borderColor: colors.line2, borderRadius: radii.md, backgroundColor: colors.card, paddingHorizontal: 14, minHeight: 50 },
  inputWrapLargo: { alignItems: 'flex-start', paddingVertical: 10 },
  input: { flex: 1, alignSelf: 'stretch', minHeight: 46, fontFamily: fontFamily.semibold, fontSize: 16, color: colors.ink, paddingVertical: 10 },
  inputLargo: { minHeight: 110, textAlignVertical: 'top', paddingVertical: 0 },
  sugerencia: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 6, paddingHorizontal: 12, paddingVertical: 10, borderRadius: radii.md, backgroundColor: colors.field },
  sugerenciaTienda: { fontFamily: fontFamily.bold, fontSize: 14, color: colors.ink },
  sugerenciaMeta: { fontFamily: fontFamily.semibold, fontSize: 12, color: colors.ink3 },
  ayuda: { ...type.caption, fontSize: 12.5, lineHeight: 18, color: colors.ink3, marginTop: 6 },
  fotos: { flexDirection: 'row', gap: 10, marginTop: 12 },
  foto: { width: 84, height: 84 },
  fotoImg: { width: 84, height: 84, borderRadius: radii.md },
  fotoQuitar: { position: 'absolute', top: -6, right: -6, width: 26, height: 26, borderRadius: 13, backgroundColor: colors.ink, alignItems: 'center', justifyContent: 'center' },
  botonSecundario: { minHeight: 48, marginTop: 12, borderRadius: radii.pill, borderWidth: 1.5, borderColor: colors.line2, backgroundColor: colors.card, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 16 },
  botonSecundarioText: { fontFamily: fontFamily.bold, fontSize: 14.5, color: colors.oxRedDark },
  usarNombre: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 8, paddingHorizontal: 14, minHeight: 44, borderRadius: radii.pill, backgroundColor: colors.field },
  usarNombreText: { fontFamily: fontFamily.bold, fontSize: 13, color: colors.oxRedDark },
  error: { fontFamily: fontFamily.bold, fontSize: 13.5, lineHeight: 19, color: '#B5121B', backgroundColor: '#FFF0EE', borderRadius: radii.md, padding: 12 },
  enviar: { minHeight: 56, borderRadius: radii.pill, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, ...shadows.button },
  enviarText: { ...type.button, color: colors.white },
  pie: { ...type.caption, fontSize: 12.5, textAlign: 'center', color: colors.ink3, marginTop: -4 },
  emergencia: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52, paddingHorizontal: 14, borderRadius: radii.lg, borderWidth: 1.5, borderColor: colors.rojoTexto, backgroundColor: colors.card },
  emergenciaIcono: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.oxRed },
  emergenciaTexto: { flex: 1, fontFamily: fontFamily.semibold, fontSize: 14.5, color: colors.ink },
  emergenciaFuerte: { fontFamily: fontFamily.extrabold, color: colors.rojoTexto },
  listo: { alignItems: 'center', paddingVertical: 28, marginTop: 12 },
  listoIcono: { width: 64, height: 64, borderRadius: 32, backgroundColor: colors.ok, alignItems: 'center', justifyContent: 'center' },
  listoTitulo: { fontFamily: fontFamily.titulo, fontSize: 24, color: colors.ink, marginTop: 14 },
  listoTexto: { ...type.body, textAlign: 'center', color: colors.ink2, marginTop: 6, maxWidth: 300 },
  enlace: { marginTop: 10, paddingVertical: 10, paddingHorizontal: 16 },
  enlaceText: { fontFamily: fontFamily.bold, fontSize: 14.5, color: colors.ink2 },
});
