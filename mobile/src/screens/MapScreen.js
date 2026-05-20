// MapScreen.js — Easy Buss Mobile
import React, { useState, useEffect, useRef } from "react";
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  FlatList, ActivityIndicator, Alert, Platform,
} from "react-native";
import MapView, { Marker, Polyline } from "react-native-maps";
import * as Location from "expo-location";
import { useDispatch, useSelector } from "react-redux";
import { setRutas, setCercanas } from "../store";
import { getRutas, getRutasCercanas } from "../services/api";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { COLORS, PASTO_COORDS, CACHE_EXPIRY_HOURS, ESTADO_COLORS } from "../constants";

export function MapScreen({ navigation }) {
  const dispatch   = useDispatch();
  const { lista: rutas, cercanas } = useSelector((s) => s.rutas);
  const [search, setSearch]   = useState("");
  const [loading, setLoading] = useState(false);
  const [offline, setOffline] = useState(false);
  const [userLoc, setUserLoc] = useState(null);
  const [region, setRegion]   = useState({ ...PASTO_COORDS });
  const mapRef = useRef(null);

  useEffect(() => { inicializar(); }, []);

  const inicializar = async () => {
    setLoading(true);
    // Pedir permiso GPS
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status === "granted") {
      const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      const pos = { latitude: loc.coords.latitude, longitude: loc.coords.longitude };
      setUserLoc(pos);
      setRegion({ ...pos, latitudeDelta: 0.04, longitudeDelta: 0.04 });
      cargarRutasCercanas(pos.latitude, pos.longitude);
    }
    await cargarRutas();
    setLoading(false);
  };

  const cargarRutas = async () => {
    try {
      const { data } = await getRutas();
      dispatch(setRutas(data.data));
      await AsyncStorage.setItem("rutasCache", JSON.stringify({
        data: data.data, timestamp: Date.now(),
      }));
    } catch (err) {
      // Modo offline: usar cache
      const raw = await AsyncStorage.getItem("rutasCache");
      if (raw) {
        const cache = JSON.parse(raw);
        const horas = (Date.now() - cache.timestamp) / 3600000;
        dispatch(setRutas(cache.data));
        if (horas > CACHE_EXPIRY_HOURS) setOffline(true);
        else setOffline(horas > 0);
      }
    }
  };

  const cargarRutasCercanas = async (lat, lng) => {
    try {
      const { data } = await getRutasCercanas(lat, lng);
      dispatch(setCercanas(data.data));
    } catch (err) {
      console.log("Sin rutas cercanas:", err.message);
    }
  };

  const rutasFiltradas = search.trim()
    ? rutas.filter((r) =>
        r.nombre.toLowerCase().includes(search.toLowerCase()) ||
        r.numero.includes(search) ||
        r.origen.toLowerCase().includes(search.toLowerCase()) ||
        r.destino.toLowerCase().includes(search.toLowerCase()))
    : cercanas.length > 0 ? cercanas : rutas;

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.logoRow}>
          <Text style={styles.logoText}>🚌 Easy Buss</Text>
          <View style={styles.badgePasto}><Text style={styles.badgeText}>Pasto</Text></View>
        </View>
      </View>

      {/* Banner offline */}
      {offline && (
        <View style={styles.offlineBanner}>
          <Text style={styles.offlineText}>📶 Modo sin conexión — datos en caché</Text>
        </View>
      )}

      {/* Buscador */}
      <View style={styles.searchBar}>
        <Text style={styles.searchIcon}>🔍</Text>
        <TextInput
          style={styles.searchInput}
          placeholder="¿A dónde vas hoy?"
          placeholderTextColor={COLORS.textSecondary}
          value={search}
          onChangeText={setSearch}
        />
        {search.length > 0 && (
          <TouchableOpacity onPress={() => setSearch("")}>
            <Text style={{ color: COLORS.textSecondary, fontSize: 18 }}>✕</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Mapa */}
      <MapView ref={mapRef} style={styles.map} region={region}
        showsUserLocation showsMyLocationButton>
        {rutas.map((ruta) =>
          ruta.paradas?.map((p) => (
            <Marker key={`${ruta.id}-${p.id}`}
              coordinate={{ latitude: p.latitud, longitude: p.longitud }}
              title={p.nombre}
              description={`Ruta ${ruta.numero}`}
              pinColor={`#${ruta.colorHex}`}
            />
          ))
        )}
        {rutas.map((ruta) =>
          ruta.paradas?.length >= 2 ? (
            <Polyline key={`poly-${ruta.id}`}
              coordinates={ruta.paradas.map((p) => ({
                latitude: p.latitud, longitude: p.longitud,
              }))}
              strokeColor={`#${ruta.colorHex}`}
              strokeWidth={3}
            />
          ) : null
        )}
      </MapView>

      {/* Lista de rutas */}
      <View style={styles.listContainer}>
        <Text style={styles.listTitle}>
          {search ? "Resultados de búsqueda" : cercanas.length > 0 ? "Rutas cercanas" : "Todas las rutas"}
        </Text>
        {loading ? (
          <ActivityIndicator color={COLORS.primary} style={{ marginTop: 20 }} />
        ) : (
          <FlatList
            data={rutasFiltradas.slice(0, 10)}
            keyExtractor={(item) => String(item.id)}
            horizontal={false}
            showsVerticalScrollIndicator={false}
            renderItem={({ item }) => (
              <TouchableOpacity style={styles.routeCard}
                onPress={() => navigation.navigate("RouteDetail", { rutaId: item.id })}>
                <View style={[styles.routeBadge, { backgroundColor: `#${item.colorHex}20` }]}>
                  <Text style={[styles.routeBadgeText, { color: `#${item.colorHex}` }]}>
                    R{item.numero}
                  </Text>
                </View>
                <View style={styles.routeInfo}>
                  <Text style={styles.routeName} numberOfLines={1}>{item.nombre}</Text>
                  <Text style={styles.routeSub}>
                    {item.paradas?.length || "?"} paradas · {ESTADO_COLORS[item.estado] ? item.estado : "Activo"}
                  </Text>
                </View>
                <Text style={styles.routeTime}>
                  {item.tiempoEstimado || Math.floor(Math.random() * 16) + 5} min
                </Text>
              </TouchableOpacity>
            )}
            ListEmptyComponent={
              <Text style={styles.emptyText}>No se encontraron rutas para tu búsqueda</Text>
            }
          />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  header: { backgroundColor: COLORS.dark, paddingTop: 50, paddingBottom: 12, paddingHorizontal: 16 },
  logoRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  logoText: { fontSize: 18, fontWeight: "bold", color: COLORS.white },
  badgePasto: { backgroundColor: COLORS.primary, borderRadius: 6, paddingHorizontal: 10, paddingVertical: 3 },
  badgeText: { color: COLORS.pale, fontSize: 11, fontWeight: "600" },
  offlineBanner: { backgroundColor: COLORS.warningLight, padding: 8, alignItems: "center" },
  offlineText: { color: COLORS.warning, fontSize: 12, fontWeight: "500" },
  searchBar: { flexDirection: "row", alignItems: "center", margin: 12,
    backgroundColor: COLORS.white, borderRadius: 10, borderWidth: 1,
    borderColor: COLORS.border, paddingHorizontal: 12, paddingVertical: 8 },
  searchIcon: { marginRight: 8, fontSize: 16 },
  searchInput: { flex: 1, fontSize: 14, color: COLORS.text },
  map: { height: 200, marginHorizontal: 12, borderRadius: 12, overflow: "hidden" },
  listContainer: { flex: 1, paddingHorizontal: 12, paddingTop: 10 },
  listTitle: { fontSize: 11, fontWeight: "700", color: COLORS.textSecondary,
    textTransform: "uppercase", letterSpacing: 0.8, marginBottom: 8 },
  routeCard: { flexDirection: "row", alignItems: "center", backgroundColor: COLORS.white,
    borderRadius: 12, padding: 12, marginBottom: 8, borderWidth: 1, borderColor: "#EEE" },
  routeBadge: { width: 42, height: 42, borderRadius: 10, justifyContent: "center",
    alignItems: "center", marginRight: 10 },
  routeBadgeText: { fontSize: 12, fontWeight: "700" },
  routeInfo: { flex: 1 },
  routeName: { fontSize: 13, fontWeight: "600", color: COLORS.text },
  routeSub: { fontSize: 11, color: COLORS.textSecondary, marginTop: 2 },
  routeTime: { fontSize: 13, fontWeight: "700", color: COLORS.primary },
  emptyText: { textAlign: "center", color: COLORS.textSecondary, marginTop: 30, fontSize: 14 },
});
