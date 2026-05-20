// RouteDetailScreen.js — Easy Buss Mobile
import React, { useState, useEffect } from "react";
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  ActivityIndicator, Alert, Modal, FlatList,
} from "react-native";
import MapView, { Marker, Polyline } from "react-native-maps";
import { getRuta, addFavorita, delFavorita, registrarViaje, calificarViaje } from "../services/api";
import { COLORS, ESTADO_COLORS } from "../constants";
import { useSelector, useDispatch } from "react-redux";
import { addFav, removeFav } from "../store";

export function RouteDetailScreen({ route, navigation }) {
  const { rutaId } = route.params;
  const dispatch = useDispatch();
  const favoritas = useSelector((s) => s.favoritas.lista);
  const [ruta, setRuta] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showCalificar, setShowCalificar] = useState(false);
  const [viajeId, setViajeId] = useState(null);
  const isFav = favoritas.some((f) => f.rutaId === rutaId);

  useEffect(() => { cargar(); }, [rutaId]);

  const cargar = async () => {
    try {
      const { data } = await getRuta(rutaId);
      setRuta(data.data);
    } catch (err) {
      Alert.alert("Error", "No se pudo cargar la ruta");
      navigation.goBack();
    } finally {
      setLoading(false);
    }
  };

  const toggleFavorita = async () => {
    try {
      if (isFav) {
        await delFavorita(rutaId);
        dispatch(removeFav(rutaId));
      } else {
        const { data } = await addFavorita(rutaId);
        dispatch(addFav(data.data));
      }
    } catch (err) {
      Alert.alert("Error", "No se pudo actualizar favorita");
    }
  };

  const iniciarViaje = async () => {
    try {
      const { data } = await registrarViaje(rutaId);
      setViajeId(data.data.id);
      setTimeout(() => setShowCalificar(true), 3000);
    } catch (err) {
      Alert.alert("Error", "No se pudo registrar el viaje");
    }
  };

  const enviarCalificacion = async (valor) => {
    if (!viajeId) return;
    try {
      await calificarViaje(viajeId, valor);
      setShowCalificar(false);
      Alert.alert("¡Gracias!", "Tu calificación fue registrada");
    } catch (err) {
      console.log("Error calificando:", err);
    }
  };

  if (loading) return (
    <View style={styles.center}><ActivityIndicator size="large" color={COLORS.primary} /></View>
  );
  if (!ruta) return null;

  const estadoColor = ESTADO_COLORS[ruta.estado] || COLORS.primary;
  const coordsRuta  = ruta.paradas?.map((p) => ({ latitude: p.latitud, longitude: p.longitud }));
  const centroPasto = ruta.paradas?.[0]
    ? { latitude: ruta.paradas[0].latitud, longitude: ruta.paradas[0].longitud,
        latitudeDelta: 0.04, longitudeDelta: 0.04 }
    : { latitude: 1.2136, longitude: -77.2811, latitudeDelta: 0.04, longitudeDelta: 0.04 };

  return (
    <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
      {/* Header */}
      <View style={[styles.header, { backgroundColor: COLORS.dark }]}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Text style={styles.backText}>← Volver</Text>
        </TouchableOpacity>
        <View style={styles.headerRow}>
          <Text style={styles.headerTitle}>Ruta {ruta.numero} · {ruta.nombre}</Text>
          <TouchableOpacity onPress={toggleFavorita}>
            <Text style={styles.starIcon}>{isFav ? "⭐" : "☆"}</Text>
          </TouchableOpacity>
        </View>
        <View style={[styles.estadoBadge, { backgroundColor: estadoColor + "30" }]}>
          <Text style={[styles.estadoText, { color: estadoColor }]}>{ruta.estado}</Text>
        </View>
      </View>

      {/* Métricas */}
      <View style={styles.metricsRow}>
        <View style={[styles.metricCard, { backgroundColor: COLORS.light }]}>
          <Text style={[styles.metricNum, { color: COLORS.primary }]}>
            {ruta.tiempoEstimado || "~10"} min
          </Text>
          <Text style={styles.metricLabel}>Próximo bus</Text>
        </View>
        <View style={styles.metricCard}>
          <Text style={styles.metricNum}>${ruta.tarifa?.toLocaleString("es-CO")}</Text>
          <Text style={styles.metricLabel}>Tarifa</Text>
        </View>
        <View style={styles.metricCard}>
          <Text style={styles.metricNum}>{ruta.paradas?.length || 0}</Text>
          <Text style={styles.metricLabel}>Paradas</Text>
        </View>
      </View>

      {/* Mini mapa */}
      <MapView style={styles.miniMap} initialRegion={centroPasto}>
        {coordsRuta?.length >= 2 && (
          <Polyline coordinates={coordsRuta}
            strokeColor={`#${ruta.colorHex}`} strokeWidth={3} />
        )}
        {ruta.paradas?.map((p, i) => (
          <Marker key={p.id}
            coordinate={{ latitude: p.latitud, longitude: p.longitud }}
            title={p.nombre}
            pinColor={i === 0 ? "red" : i === ruta.paradas.length - 1 ? "#1D9E75" : "orange"}
          />
        ))}
      </MapView>

      {/* Paradas */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>PARADAS</Text>
        {ruta.paradas?.map((p, i) => (
          <View key={p.id} style={styles.paradaRow}>
            <View style={[styles.paradaDot, {
              backgroundColor: i === 0 ? COLORS.error : i === ruta.paradas.length - 1
                ? COLORS.primary : COLORS.warning,
            }]} />
            <Text style={styles.paradaNombre}>{p.nombre}</Text>
            <Text style={styles.paradaOrden}>{i === 0 ? "Origen" : `${i + 1}ª parada`}</Text>
          </View>
        ))}
      </View>

      {/* Calificación */}
      {ruta.totalCalificaciones > 0 && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>CALIFICACIÓN</Text>
          <Text style={styles.calText}>
            ⭐ {ruta.calificacionPromedio}/5.0
            <Text style={styles.calCount}> ({ruta.totalCalificaciones} valoraciones)</Text>
          </Text>
        </View>
      )}

      {/* Botón tomar ruta */}
      <TouchableOpacity style={styles.btnTomar} onPress={iniciarViaje}>
        <Text style={styles.btnTomarText}>🚌 Tomar esta ruta</Text>
      </TouchableOpacity>

      {/* Modal calificación */}
      <Modal visible={showCalificar} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>¿Cómo fue tu viaje?</Text>
            <Text style={styles.modalSub}>Califica la ruta {ruta.numero}</Text>
            <View style={styles.starsRow}>
              {[1,2,3,4,5].map((v) => (
                <TouchableOpacity key={v} onPress={() => enviarCalificacion(v)}>
                  <Text style={styles.starBtn}>⭐</Text>
                </TouchableOpacity>
              ))}
            </View>
            <TouchableOpacity onPress={() => setShowCalificar(false)}>
              <Text style={styles.skipText}>Omitir</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  center: { flex: 1, justifyContent: "center", alignItems: "center" },
  header: { padding: 20, paddingTop: 55 },
  backBtn: { marginBottom: 10 },
  backText: { color: COLORS.pale, fontSize: 14 },
  headerRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  headerTitle: { fontSize: 16, fontWeight: "bold", color: COLORS.white, flex: 1 },
  starIcon: { fontSize: 24 },
  estadoBadge: { alignSelf: "flex-start", paddingHorizontal: 10, paddingVertical: 3,
    borderRadius: 20, marginTop: 8 },
  estadoText: { fontSize: 11, fontWeight: "700" },
  metricsRow: { flexDirection: "row", gap: 8, padding: 14 },
  metricCard: { flex: 1, backgroundColor: COLORS.white, borderRadius: 10, padding: 12,
    alignItems: "center", borderWidth: 1, borderColor: "#EEE" },
  metricNum: { fontSize: 20, fontWeight: "bold", color: COLORS.text },
  metricLabel: { fontSize: 10, color: COLORS.textSecondary, marginTop: 2 },
  miniMap: { height: 140, marginHorizontal: 14, borderRadius: 12, overflow: "hidden", marginBottom: 10 },
  section: { backgroundColor: COLORS.white, marginHorizontal: 14, borderRadius: 12,
    padding: 14, marginBottom: 10, borderWidth: 1, borderColor: "#EEE" },
  sectionTitle: { fontSize: 10, fontWeight: "700", color: COLORS.textSecondary,
    letterSpacing: 0.8, marginBottom: 10 },
  paradaRow: { flexDirection: "row", alignItems: "center", paddingVertical: 8,
    borderBottomWidth: 0.5, borderBottomColor: "#F0F0F0" },
  paradaDot: { width: 10, height: 10, borderRadius: 5, marginRight: 10 },
  paradaNombre: { flex: 1, fontSize: 13, color: COLORS.text },
  paradaOrden: { fontSize: 11, color: COLORS.textSecondary },
  calText: { fontSize: 18, fontWeight: "bold", color: COLORS.text },
  calCount: { fontSize: 12, color: COLORS.textSecondary, fontWeight: "normal" },
  btnTomar: { backgroundColor: COLORS.primary, margin: 14, borderRadius: 12,
    padding: 16, alignItems: "center", marginBottom: 30 },
  btnTomarText: { color: COLORS.white, fontSize: 16, fontWeight: "bold" },
  modalOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.5)", justifyContent: "flex-end" },
  modalCard: { backgroundColor: COLORS.white, borderTopLeftRadius: 24, borderTopRightRadius: 24,
    padding: 30, alignItems: "center" },
  modalTitle: { fontSize: 20, fontWeight: "bold", color: COLORS.text, marginBottom: 6 },
  modalSub: { fontSize: 13, color: COLORS.textSecondary, marginBottom: 20 },
  starsRow: { flexDirection: "row", gap: 12, marginBottom: 20 },
  starBtn: { fontSize: 36 },
  skipText: { color: COLORS.textSecondary, fontSize: 13 },
});
