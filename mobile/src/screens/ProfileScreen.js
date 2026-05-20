// ProfileScreen.js — Easy Buss Mobile
import React, { useState, useEffect } from "react";
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  ActivityIndicator, Alert, Image,
} from "react-native";
import { useDispatch, useSelector } from "react-redux";
import { logoutThunk } from "../store";
import { getPerfil, getFavoritas } from "../services/api";
import { setFavoritas } from "../store";
import { COLORS } from "../constants";

export function ProfileScreen({ navigation }) {
  const dispatch = useDispatch();
  const { usuario } = useSelector((s) => s.auth);
  const { lista: favoritas } = useSelector((s) => s.favoritas);
  const [perfil, setPerfil] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => { cargar(); }, []);

  const cargar = async () => {
    try {
      const [perfilRes, favsRes] = await Promise.all([getPerfil(), getFavoritas()]);
      setPerfil(perfilRes.data.data);
      dispatch(setFavoritas(favsRes.data.data));
    } catch (err) {
      console.log("Error cargando perfil:", err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    Alert.alert("Cerrar sesión", "¿Deseas cerrar tu sesión?", [
      { text: "Cancelar", style: "cancel" },
      { text: "Sí, salir", style: "destructive",
        onPress: async () => {
          await dispatch(logoutThunk());
          navigation.replace("Auth");
        },
      },
    ]);
  };

  if (loading) return (
    <View style={styles.center}><ActivityIndicator size="large" color={COLORS.primary} /></View>
  );

  const initials = (perfil?.nombre || usuario?.nombre || "U")
    .split(" ").map((n) => n[0]).join("").slice(0, 2).toUpperCase();

  return (
    <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
      {/* Header verde con avatar */}
      <View style={styles.header}>
        <View style={styles.headerTop}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{initials}</Text>
          </View>
          <View style={styles.userInfo}>
            <Text style={styles.userName}>{perfil?.nombre || usuario?.nombre}</Text>
            <Text style={styles.userCity}>Pasto · Pasajero frecuente</Text>
          </View>
          <TouchableOpacity onPress={handleLogout} style={styles.logoutBtn}>
            <Text style={styles.logoutIcon}>⇠</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Stats */}
      <View style={styles.statsRow}>
        <View style={styles.statCard}>
          <Text style={styles.statNum}>{perfil?.totalViajes || 0}</Text>
          <Text style={styles.statLabel}>Viajes</Text>
        </View>
        <View style={styles.statCard}>
          <Text style={styles.statNum}>{perfil?.totalFavoritas || favoritas.length}</Text>
          <Text style={styles.statLabel}>Favoritas</Text>
        </View>
        <View style={[styles.statCard, { backgroundColor: COLORS.light }]}>
          <Text style={[styles.statNum, { color: COLORS.primary }]}>
            {perfil?.calificacionPromedio || "—"}
          </Text>
          <Text style={[styles.statLabel, { color: COLORS.dark }]}>Calificación</Text>
        </View>
      </View>

      {/* Rutas favoritas */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>RUTAS FAVORITAS</Text>
        {favoritas.length === 0 ? (
          <Text style={styles.emptyText}>Aún no tienes rutas favoritas. ¡Agrega una desde el mapa!</Text>
        ) : (
          favoritas.map((fav) => (
            <TouchableOpacity
              key={fav.id}
              style={styles.favCard}
              onPress={() => navigation.navigate("RouteDetail", { rutaId: fav.rutaId })}
            >
              <View style={[styles.routeBadge,
                { backgroundColor: `#${fav.ruta?.colorHex || "1D9E75"}20` }]}>
                <Text style={[styles.routeBadgeText,
                  { color: `#${fav.ruta?.colorHex || "1D9E75"}` }]}>
                  R{fav.ruta?.numero}
                </Text>
              </View>
              <View style={styles.favInfo}>
                <Text style={styles.favName}>{fav.ruta?.nombre}</Text>
                <Text style={styles.favSub}>Guardada</Text>
              </View>
              <Text style={styles.starIcon}>⭐</Text>
            </TouchableOpacity>
          ))
        )}
      </View>

      {/* Opciones de perfil */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>MI CUENTA</Text>
        {[
          { icon: "✏️", label: "Editar perfil", action: () => Alert.alert("Info", "Próximamente") },
          { icon: "🔔", label: "Notificaciones", action: () => navigation.navigate("Notifications") },
          { icon: "🛡️", label: "Privacidad y datos", action: () => Alert.alert("Info", "Tus datos están protegidos con TLS 1.3") },
          { icon: "ℹ️", label: "Acerca de Easy Buss v1.0", action: () => Alert.alert("Easy Buss", "App de rutas de bus · Pasto, Nariño\nVersión 1.0.0") },
        ].map((item, i) => (
          <TouchableOpacity key={i} style={styles.menuItem} onPress={item.action}>
            <Text style={styles.menuIcon}>{item.icon}</Text>
            <Text style={styles.menuLabel}>{item.label}</Text>
            <Text style={styles.menuArrow}>›</Text>
          </TouchableOpacity>
        ))}
      </View>

      <TouchableOpacity style={styles.logoutFull} onPress={handleLogout}>
        <Text style={styles.logoutText}>Cerrar sesión</Text>
      </TouchableOpacity>
      <View style={{ height: 40 }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  center: { flex: 1, justifyContent: "center", alignItems: "center" },
  header: { backgroundColor: COLORS.dark, paddingTop: 55, paddingBottom: 24, paddingHorizontal: 16 },
  headerTop: { flexDirection: "row", alignItems: "center" },
  avatar: { width: 48, height: 48, borderRadius: 24, backgroundColor: COLORS.mint,
    justifyContent: "center", alignItems: "center" },
  avatarText: { fontSize: 18, fontWeight: "bold", color: COLORS.dark },
  userInfo: { flex: 1, marginLeft: 12 },
  userName: { fontSize: 16, fontWeight: "bold", color: COLORS.white },
  userCity: { fontSize: 11, color: COLORS.pale, marginTop: 2 },
  logoutBtn: { padding: 8 },
  logoutIcon: { fontSize: 22, color: COLORS.pale },
  statsRow: { flexDirection: "row", gap: 10, padding: 14 },
  statCard: { flex: 1, backgroundColor: COLORS.white, borderRadius: 10,
    padding: 12, alignItems: "center", borderWidth: 1, borderColor: "#EEE" },
  statNum: { fontSize: 22, fontWeight: "bold", color: COLORS.text },
  statLabel: { fontSize: 10, color: COLORS.textSecondary, marginTop: 2 },
  section: { backgroundColor: COLORS.white, marginHorizontal: 14, borderRadius: 12,
    padding: 14, marginBottom: 12, borderWidth: 1, borderColor: "#EEE" },
  sectionTitle: { fontSize: 10, fontWeight: "700", color: COLORS.textSecondary,
    letterSpacing: 0.8, marginBottom: 10 },
  emptyText: { fontSize: 13, color: COLORS.textSecondary, textAlign: "center", paddingVertical: 10 },
  favCard: { flexDirection: "row", alignItems: "center", paddingVertical: 8,
    borderBottomWidth: 0.5, borderBottomColor: "#F0F0F0" },
  routeBadge: { width: 36, height: 36, borderRadius: 8,
    justifyContent: "center", alignItems: "center", marginRight: 10 },
  routeBadgeText: { fontSize: 11, fontWeight: "700" },
  favInfo: { flex: 1 },
  favName: { fontSize: 13, fontWeight: "600", color: COLORS.text },
  favSub: { fontSize: 11, color: COLORS.textSecondary },
  starIcon: { fontSize: 16 },
  menuItem: { flexDirection: "row", alignItems: "center", paddingVertical: 12,
    borderBottomWidth: 0.5, borderBottomColor: "#F5F5F5" },
  menuIcon: { fontSize: 18, marginRight: 12, width: 26 },
  menuLabel: { flex: 1, fontSize: 14, color: COLORS.text },
  menuArrow: { fontSize: 20, color: COLORS.textSecondary },
  logoutFull: { margin: 14, borderWidth: 1, borderColor: COLORS.error,
    borderRadius: 12, padding: 14, alignItems: "center" },
  logoutText: { color: COLORS.error, fontSize: 15, fontWeight: "600" },
});
