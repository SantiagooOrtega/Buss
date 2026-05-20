// SplashScreen.js — Easy Buss Mobile
import React, { useEffect } from "react";
import { View, Text, StyleSheet, TouchableOpacity, Image } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useDispatch } from "react-redux";
import { setUsuario } from "../store";
import { COLORS } from "../constants";

export function SplashScreen({ navigation }) {
  const dispatch = useDispatch();

  useEffect(() => {
    // Auto-login si hay sesión guardada
    const checkSession = async () => {
      const token   = await AsyncStorage.getItem("accessToken");
      const userStr = await AsyncStorage.getItem("usuario");
      if (token && userStr) {
        dispatch(setUsuario(JSON.parse(userStr)));
        navigation.replace("Main");
      }
    };
    setTimeout(checkSession, 1500);
  }, []);

  return (
    <View style={styles.container}>
      <View style={styles.logoSection}>
        <View style={styles.logoBox}>
          <Text style={styles.busEmoji}>🚌</Text>
        </View>
        <Text style={styles.appName}>Easy Buss</Text>
        <Text style={styles.appSub}>Tu guía de rutas de bus{"\n"}en Pasto, Nariño</Text>
      </View>

      <View style={styles.buttonsSection}>
        <TouchableOpacity
          style={styles.btnPrimary}
          onPress={() => navigation.navigate("Register")}
        >
          <Text style={styles.btnPrimaryText}>Crear cuenta</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.btnOutline}
          onPress={() => navigation.navigate("Login")}
        >
          <Text style={styles.btnOutlineText}>Ya tengo cuenta</Text>
        </TouchableOpacity>

        <TouchableOpacity onPress={() => navigation.replace("Main")}>
          <Text style={styles.skipText}>Continuar sin cuenta →</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.primary,
    justifyContent: "space-between", paddingVertical: 60, paddingHorizontal: 30 },
  logoSection: { flex: 1, alignItems: "center", justifyContent: "center" },
  logoBox: { width: 90, height: 90, borderRadius: 24, backgroundColor: COLORS.dark,
    justifyContent: "center", alignItems: "center", marginBottom: 20 },
  busEmoji: { fontSize: 48 },
  appName: { fontSize: 36, fontWeight: "bold", color: COLORS.white,
    letterSpacing: -1, marginBottom: 8 },
  appSub: { fontSize: 15, color: COLORS.pale, textAlign: "center", lineHeight: 22 },
  buttonsSection: { gap: 12 },
  btnPrimary: { backgroundColor: COLORS.dark, borderRadius: 14,
    padding: 16, alignItems: "center" },
  btnPrimaryText: { color: COLORS.white, fontSize: 16, fontWeight: "bold" },
  btnOutline: { borderWidth: 2, borderColor: COLORS.pale, borderRadius: 14,
    padding: 15, alignItems: "center" },
  btnOutlineText: { color: COLORS.pale, fontSize: 16, fontWeight: "600" },
  skipText: { color: COLORS.pale, fontSize: 13, textAlign: "center",
    marginTop: 4, opacity: 0.8 },
});

// ─────────────────────────────────────────────────────
// RegisterScreen.js
// ─────────────────────────────────────────────────────
import React, { useState } from "react";
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  Alert, ActivityIndicator, KeyboardAvoidingView, ScrollView, Platform,
} from "react-native";
import { useDispatch } from "react-redux";
import * as apiSvc from "../services/api";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { setUsuario } from "../store";

export function RegisterScreen({ navigation }) {
  const dispatch = useDispatch();
  const [form, setForm] = useState({ nombre: "", correo: "", password: "", confirm: "" });
  const [loading, setLoading] = useState(false);

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const handleRegister = async () => {
    if (!form.nombre || !form.correo || !form.password) {
      return Alert.alert("Error", "Completa todos los campos");
    }
    if (form.password !== form.confirm) {
      return Alert.alert("Error", "Las contraseñas no coinciden");
    }
    if (form.password.length < 8) {
      return Alert.alert("Error", "La contraseña debe tener mínimo 8 caracteres");
    }
    setLoading(true);
    try {
      const { data } = await apiSvc.register(form.nombre, form.correo, form.password);
      await AsyncStorage.setItem("accessToken",  data.data.accessToken);
      await AsyncStorage.setItem("refreshToken", data.data.refreshToken);
      await AsyncStorage.setItem("usuario", JSON.stringify(data.data.usuario));
      dispatch(setUsuario(data.data.usuario));
      navigation.replace("Main");
    } catch (err) {
      Alert.alert("Error", err.response?.data?.error || "No se pudo crear la cuenta");
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView contentContainerStyle={stylesR.container}>
        <View style={stylesR.header}>
          <TouchableOpacity onPress={() => navigation.goBack()}>
            <Text style={stylesR.back}>← Volver</Text>
          </TouchableOpacity>
          <Text style={stylesR.title}>Crear cuenta</Text>
          <Text style={stylesR.sub}>Únete a Easy Buss y viaja mejor</Text>
        </View>

        <View style={stylesR.form}>
          {[
            { key: "nombre",   label: "Nombre completo", placeholder: "Tu nombre", type: "default" },
            { key: "correo",   label: "Correo electrónico", placeholder: "tu@correo.com", type: "email-address" },
            { key: "password", label: "Contraseña", placeholder: "Mínimo 8 caracteres", secure: true },
            { key: "confirm",  label: "Confirmar contraseña", placeholder: "Repite tu contraseña", secure: true },
          ].map((f) => (
            <View key={f.key}>
              <Text style={stylesR.label}>{f.label}</Text>
              <TextInput
                style={stylesR.input}
                placeholder={f.placeholder}
                value={form[f.key]}
                onChangeText={(v) => set(f.key, v)}
                keyboardType={f.type || "default"}
                secureTextEntry={!!f.secure}
                autoCapitalize={f.key === "nombre" ? "words" : "none"}
              />
            </View>
          ))}

          <TouchableOpacity
            style={[stylesR.btn, loading && { opacity: 0.6 }]}
            onPress={handleRegister} disabled={loading}
          >
            {loading
              ? <ActivityIndicator color="#FFF" />
              : <Text style={stylesR.btnText}>Crear cuenta</Text>
            }
          </TouchableOpacity>

          <TouchableOpacity onPress={() => navigation.navigate("Login")}>
            <Text style={stylesR.loginLink}>
              ¿Ya tienes cuenta? <Text style={{ color: COLORS.primary }}>Inicia sesión</Text>
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const stylesR = StyleSheet.create({
  container: { flexGrow: 1, backgroundColor: COLORS.background },
  header: { backgroundColor: COLORS.dark, padding: 24, paddingTop: 55 },
  back: { color: COLORS.pale, marginBottom: 12, fontSize: 14 },
  title: { fontSize: 26, fontWeight: "bold", color: COLORS.white },
  sub: { fontSize: 13, color: COLORS.pale, marginTop: 4 },
  form: { padding: 24 },
  label: { fontSize: 11, fontWeight: "600", color: COLORS.textSecondary,
    marginBottom: 4, textTransform: "uppercase", letterSpacing: 0.5 },
  input: { backgroundColor: "#F8F8F8", borderWidth: 1, borderColor: COLORS.border,
    borderRadius: 10, padding: 12, fontSize: 14, color: COLORS.text, marginBottom: 14 },
  btn: { backgroundColor: COLORS.primary, borderRadius: 12, padding: 15,
    alignItems: "center", marginTop: 4, marginBottom: 16 },
  btnText: { color: COLORS.white, fontSize: 15, fontWeight: "bold" },
  loginLink: { textAlign: "center", fontSize: 13, color: COLORS.textSecondary },
});
