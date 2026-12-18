// src/screens/HomeScreen.tsx
// Inicio: what the employee came for goes first — ask the reglamento, their
// own numbers (vacation days, unread avisos, open votaciones) — and the
// management tools of the puestos with permissions go in one list below.
import React from 'react';
import { Image, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';
import { EmblemaAvatar } from '../components/Emblema';
import { Fondo } from '../components/Fondo';
import { Icon } from '../components/Icon';
import { Pressable } from '../components/Pressable';
import { escalaTexto } from '../utils/escalaTexto';
import { colors, fontFamily, gradients, radii, sombraVidrio, type, vidrio } from '../theme/tokens';
import { Accesos, SIN_ACCESOS } from '../services/actas';

export type HomeTarget =
  | 'chat'
  | 'directory'
  | 'notifications'
  | 'profile'
  | 'actas'
  | 'vacaciones'
  | 'estructura'
  | 'cuota'
  | 'cct'
  | 'dilos'
  | 'votaciones'
  | 'altas'
  | 'resumen'
  | 'alerta';

export type ChatHistoryItem = {
  id: string;
  question: string;
  createdAt: string;
};

type HomeScreenProps = {
  onOpenTab: (tab: HomeTarget) => void;
  // A recent question: opens the chat and asks it again.
  onAsk: (question: string) => void;
  history: ChatHistoryItem[];
  firstName?: string;
  unreadNotices?: number;
  // Management tiles (Resumen, Actas, Estructura, Cuota sindical, Contratos
  // colectivos, DILOS): by puesto or by the person's own list (services/actas.ts).
  accesos?: Accesos;
  // Open votaciones the employee hasn't voted in yet; null hides the tile
  // (backend not reachable, e.g. offline).
  pendingVotes?: number | null;
  // Approvers (asesor, RH, Gerente): the row, with how many are waiting.
  showAltas?: boolean;
  pendingAltas?: number;
  // Own vacation days left; null while unknown.
  vacationDays?: number | null;
};

// Botón de alerta · CERCA SIEMPRE: opens its own screen (AlertaScreen), a
// report to RH with the name optional.
const PERRITO_ALERTA = require('../../assets/images/perrito-alerta.png');

type Herramienta = { title: string; desc: string; icon: string; target: HomeTarget; badge?: number; destacada?: boolean };

export function HomeScreen({
  onOpenTab,
  onAsk,
  history,
  firstName,
  unreadNotices = 0,
  accesos = SIN_ACCESOS,
  pendingVotes = null,
  showAltas = false,
  pendingAltas = 0,
  vacationDays = null,
}: HomeScreenProps) {
  const estrecho = useWindowDimensions().width < 360;
  // With the iPhone text size turned up the tiles go two per row, so the
  // labels still fit whole words.
  const apilar = escalaTexto > 1.1;
  const herramientas: Herramienta[] = [
    // The most important one: first and highlighted.
    ...(accesos.resumen ? [{ title: 'Resumen de plaza', desc: 'Vacantes, bajas y uso de estructura', icon: 'grid', target: 'resumen' as const, destacada: true }] : []),
    ...(showAltas ? [{ title: 'Altas por aprobar', desc: 'Cuentas nuevas de tu gente', icon: 'user', target: 'altas' as const, badge: pendingAltas }] : []),
    ...(accesos.actas ? [{ title: 'Actas y formatos', desc: 'Levanta, firma y envía a RH', icon: 'clipboard', target: 'actas' as const }] : []),
    ...(accesos.estructura ? [{ title: 'Estructura', desc: 'Ocupadas y vacantes por tienda', icon: 'chart', target: 'estructura' as const }] : []),
    ...(accesos.cuota ? [{ title: 'Cuota sindical', desc: 'Descuentos por mes y tienda', icon: 'shield', target: 'cuota' as const }] : []),
    ...(accesos.cct ? [{ title: 'Contratos colectivos', desc: 'Revisión, aumento y comparativo', icon: 'book', target: 'cct' as const }] : []),
    ...(accesos.dilos ? [{ title: 'Casos DILOS', desc: 'Casos abiertos de la Zona Centro Sur', icon: 'message', target: 'dilos' as const }] : []),
  ];

  const dias = vacationDays === null ? null : Number.isInteger(vacationDays) ? String(vacationDays) : vacationDays.toFixed(1);

  return (
    <View style={styles.screen}>
      <Fondo />

      <SafeAreaView edges={['top']}>
        <View style={styles.header}>
          <EmblemaAvatar size={46} />
          <View style={styles.headerCopy}>
            <Text style={styles.eyebrow}>Conasim · Plaza Oaxaca</Text>
            <Text style={styles.title} numberOfLines={1}>
              {firstName ? `Hola, ${firstName}` : 'Hola'}
            </Text>
          </View>
        </View>
      </SafeAreaView>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        {/* Ask the reglamento: the main thing the app is for. */}
        <Pressable accessibilityRole="button" accessibilityLabel="Preguntar al reglamento" style={styles.ask} onPress={() => onOpenTab('chat')}>
          <Icon name="sparkle" size={21} color={colors.oxRed} fill />
          <Text style={styles.askText} numberOfLines={1}>
            Pregúntale al reglamento…
          </Text>
          <LinearGradient colors={gradients.oxGrad.colors} start={{ x: 0.5, y: 0 }} end={{ x: 0.5, y: 1 }} style={styles.askSend}>
            <Icon name="arrowR" size={18} color={colors.white} strokeWidth={2.2} />
          </LinearGradient>
        </Pressable>

        {history.length ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.recents} style={styles.recentsWrap}>
            {history.slice(0, 5).map((item) => (
              <Pressable accessibilityRole="button" key={item.id} style={styles.recent} onPress={() => onAsk(item.question)}>
                <Icon name="history" size={15} color={colors.ink2} />
                <Text style={styles.recentText} numberOfLines={1}>
                  {item.question}
                </Text>
              </Pressable>
            ))}
          </ScrollView>
        ) : null}

        <Text style={styles.sectionTitle}>Para ti</Text>
        <View style={[styles.tiles, estrecho && styles.tilesEstrecho, apilar && styles.tilesApiladas]}>
          <Tile
            estrecho={estrecho}
            apilar={apilar}
            icon="plane"
            value={dias ?? undefined}
            label={dias === null ? 'Mis vacaciones' : dias === '1' ? 'día de vacaciones' : 'días de vacaciones'}
            onPress={() => onOpenTab('vacaciones')}
          />
          <Tile
            estrecho={estrecho}
            apilar={apilar}
            icon="bell"
            value={String(unreadNotices)}
            label={unreadNotices === 1 ? 'aviso sin leer' : 'avisos sin leer'}
            highlight={unreadNotices > 0}
            onPress={() => onOpenTab('notifications')}
          />
          {pendingVotes !== null ? (
            <Tile
              estrecho={estrecho}
              apilar={apilar}
              icon="check"
              value={String(pendingVotes)}
              label={pendingVotes === 1 ? 'votación por votar' : 'votaciones por votar'}
              highlight={pendingVotes > 0}
              onPress={() => onOpenTab('votaciones')}
            />
          ) : null}
        </View>

        {/* For everyone: the dog peeks over the card's top edge, like on the form. */}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Botón de alerta. ¿Necesitas ayuda? Repórtalo directo y te damos seguimiento"
          style={styles.alerta}
          onPress={() => onOpenTab('alerta')}
        >
          <LinearGradient colors={['#B5101D', '#6E0B15', '#2A0709']} start={{ x: 0, y: 0.3 }} end={{ x: 1, y: 1 }} style={styles.alertaFondo} />
          <View style={[styles.alertaCopy, (estrecho || apilar) && styles.alertaCopyCompacta]}>
            <Text style={styles.alertaEyebrow}>BOTÓN DE ALERTA</Text>
            <Text style={styles.alertaTitle}>¿Necesitas ayuda?</Text>
            <Text style={styles.alertaDesc}>Repórtalo directo y te damos seguimiento.</Text>
          </View>
          <Image source={PERRITO_ALERTA} style={[styles.alertaPerrito, (estrecho || apilar) && styles.alertaPerritoCompacto]} resizeMode="contain" accessibilityIgnoresInvertColors />
        </Pressable>

        {herramientas.length ? (
          <>
            <Text style={styles.sectionTitle}>Gestión</Text>
            <View style={styles.list}>
              {herramientas.map((h, i) => (
                <Pressable
                  accessibilityRole="button"
                  key={h.target}
                  style={[styles.row, i > 0 && styles.rowLine, h.destacada && styles.rowDestacada]}
                  onPress={() => onOpenTab(h.target)}
                >
                  {h.destacada ? (
                    <LinearGradient colors={gradients.oxGrad.colors} start={{ x: 0.5, y: 0 }} end={{ x: 0.5, y: 1 }} style={[styles.rowIcon, styles.rowIconDestacada]}>
                      <Icon name={h.icon} size={22} color={colors.white} strokeWidth={2.1} />
                    </LinearGradient>
                  ) : (
                    <View style={styles.rowIcon}>
                      <Icon name={h.icon} size={20} color={colors.oxRedDark} />
                    </View>
                  )}
                  <View style={styles.rowCopy}>
                    <Text style={[styles.rowTitle, h.destacada && styles.rowTitleDestacada]}>{h.title}</Text>
                    <Text style={styles.rowDesc} numberOfLines={1}>
                      {h.desc}
                    </Text>
                  </View>
                  {h.badge ? (
                    <View style={styles.badge}>
                      <Text style={styles.badgeText}>{h.badge}</Text>
                    </View>
                  ) : null}
                  <Icon name="chevR" size={17} color={colors.ink3} />
                </Pressable>
              ))}
            </View>
          </>
        ) : null}
      </ScrollView>
    </View>
  );
}

// Compact: icon and number on one line, the label below. Without a number
// (vacations not loaded yet) the label is the title. On phones under 360 px
// (iPhone SE) the padding shrinks so "vacaciones" / "votaciones" fit on a
// line instead of being cut mid-word.
function Tile({ icon, value, label, highlight, estrecho, apilar, onPress }: { icon: string; value?: string; label: string; highlight?: boolean; estrecho?: boolean; apilar?: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={value ? `${value} ${label}` : label} style={[styles.tile, estrecho && styles.tileEstrecho, apilar && styles.tileApilada, highlight && styles.tileOn]} onPress={onPress}>
      <View style={styles.tileTop}>
        {highlight ? (
          <LinearGradient colors={gradients.oxGrad.colors} start={{ x: 0.5, y: 0 }} end={{ x: 0.5, y: 1 }} style={styles.tileIcon}>
            <Icon name={icon} size={17} color={colors.white} strokeWidth={2.1} />
          </LinearGradient>
        ) : (
          <View style={[styles.tileIcon, styles.tileIconOff]}>
            <Icon name={icon} size={17} color={colors.ink2} />
          </View>
        )}
        {value ? (
          <Text style={[styles.tileValue, highlight && { color: colors.rojoTexto }]} numberOfLines={1} adjustsFontSizeToFit>
            {value}
          </Text>
        ) : null}
      </View>
      <Text style={[styles.tileLabel, !value && styles.tileLabelSolo, !value && estrecho && styles.tileLabelSoloEstrecho]} numberOfLines={2}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.bg,
    paddingBottom: 108,
  },
  header: {
    paddingHorizontal: 18,
    paddingTop: 12,
    paddingBottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  headerCopy: { flex: 1 },
  // Neutral: red is kept for actions and alerts.
  eyebrow: { ...type.eyebrowSm, color: colors.ink3, marginBottom: 2 },
  title: { fontFamily: fontFamily.titulo, fontSize: 25, lineHeight: 30, letterSpacing: -0.2, color: colors.ink },
  content: { paddingHorizontal: 16, paddingTop: 6, paddingBottom: 20 },
  ask: {
    minHeight: 60,
    borderRadius: 30,
    ...vidrio,
    backgroundColor: 'rgba(255,255,255,.78)',
    paddingLeft: 18,
    paddingRight: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    ...sombraVidrio,
  },
  askText: { flex: 1, fontFamily: fontFamily.semibold, fontSize: 15.5, color: colors.ink2 },
  askSend: { width: 44, height: 44, borderRadius: 22, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  recentsWrap: { marginHorizontal: -16, marginTop: 10 },
  recents: { paddingHorizontal: 16, gap: 8 },
  recent: {
    maxWidth: 240,
    minHeight: 44,
    borderRadius: radii.pill,
    ...vidrio,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  recentText: { flexShrink: 1, fontFamily: fontFamily.semibold, fontSize: 13.5, color: colors.ink },
  sectionTitle: { fontFamily: fontFamily.titulo, fontSize: 17, color: colors.ink, marginTop: 22, marginBottom: 10 },
  tiles: { flexDirection: 'row', gap: 10 },
  tilesEstrecho: { gap: 8 },
  tilesApiladas: { flexWrap: 'wrap' },
  tile: {
    flex: 1,
    minHeight: 86,
    borderRadius: 22,
    ...vidrio,
    backgroundColor: 'rgba(255,255,255,.7)',
    padding: 12,
    ...sombraVidrio,
  },
  tileEstrecho: { paddingHorizontal: 8 },
  tileApilada: { flexBasis: '40%', minWidth: '40%' },
  tileOn: { backgroundColor: 'rgba(255,255,255,.88)' },
  tileTop: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  tileIcon: { width: 32, height: 32, borderRadius: 16, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  tileIconOff: { backgroundColor: 'rgba(36,26,23,.06)' },
  tileValue: { flexShrink: 1, fontFamily: fontFamily.titulo, fontSize: 24, lineHeight: 30, letterSpacing: -0.2, color: colors.ink },
  tileLabel: { fontFamily: fontFamily.semibold, fontSize: 13, lineHeight: 17, color: colors.ink2, marginTop: 8 },
  tileLabelSolo: { fontFamily: fontFamily.bold, fontSize: 14, lineHeight: 18, color: colors.ink },
  tileLabelSoloEstrecho: { fontSize: 13, lineHeight: 17 },
  list: {
    borderRadius: 24,
    ...vidrio,
    backgroundColor: 'rgba(255,255,255,.8)',
    overflow: 'hidden',
  },
  row: { minHeight: 64, paddingHorizontal: 14, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', gap: 12 },
  rowLine: { borderTopWidth: 1, borderTopColor: 'rgba(36,26,23,.07)' },
  rowIcon: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#FFE9E2', alignItems: 'center', justifyContent: 'center' },
  rowCopy: { flex: 1 },
  rowDestacada: { minHeight: 76, backgroundColor: '#FFF1EE', borderLeftWidth: 4, borderLeftColor: colors.oxRed },
  rowIconDestacada: { width: 46, height: 46, borderRadius: 23 },
  rowTitleDestacada: { fontFamily: fontFamily.extrabold, fontSize: 16.5, color: colors.oxRedDark },
  rowTitle: { fontFamily: fontFamily.bold, fontSize: 15, color: colors.ink },
  rowDesc: { fontFamily: fontFamily.medium, fontSize: 13, color: colors.ink2, marginTop: 2 },
  badge: { minWidth: 24, height: 24, borderRadius: 12, paddingHorizontal: 7, backgroundColor: colors.oxRed, alignItems: 'center', justifyContent: 'center' },
  badgeText: { fontFamily: fontFamily.extrabold, fontSize: 12.5, color: colors.white },
  // Room above for the dog's head, which sticks out of the card.
  alerta: { marginTop: 40, minHeight: 108, borderRadius: 24, justifyContent: 'center', ...sombraVidrio },
  alertaFondo: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, borderRadius: 24 },
  alertaCopy: { paddingLeft: 18, paddingRight: 158, paddingVertical: 16 },
  alertaEyebrow: { ...type.eyebrowSm, color: '#FFD2D6' },
  alertaTitle: { fontFamily: fontFamily.titulo, fontSize: 21, lineHeight: 26, color: colors.white, marginTop: 2 },
  // The dog's raised paw sits lower than the title: the line under it stops short.
  alertaDesc: { fontFamily: fontFamily.semibold, fontSize: 13, lineHeight: 18, color: 'rgba(255,255,255,.92)', marginTop: 4, marginRight: 28 },
  // Its bottom edge is cut straight and sits on the card's bottom edge; the head sticks out the top.
  alertaPerrito: { position: 'absolute', right: 12, bottom: 0, width: 163, height: 140 },
  // Narrow phones (iPhone SE) or big text: a smaller dog, so "¿Necesitas" fits whole.
  alertaCopyCompacta: { paddingRight: 108 },
  alertaPerritoCompacto: { right: 6, width: 112, height: 96 },

});
