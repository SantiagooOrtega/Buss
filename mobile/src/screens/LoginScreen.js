// ═══════════════════════════════════════════════
// LoginScreen.js — Easy Buss Mobile
// ═══════════════════════════════════════════════
import React, { useState } from "react";
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  Alert, ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView,
} from "react-native";
import { useDispatch, useSelector } from "react-redux";
import { loginThunk } from "../store";
import { COLORS } from "../constants";

export function LoginScreen({ navigation }) {
  const [correo, setCorreo] = useState("");
  const [password, setPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const dispatch = useDispatch();
  const { loading, error } = useSelector((s) => s.auth);

  const handleLogin = async () => {
    if (!correo || !password) {
      Alert.alert("Error", "Por favor ingresa tu correo y contraseña");
      return;
    }
    const result = await dispatch(loginThunk({ correo, password }));
    if (loginThunk.fulfilled.match(result)) {
      navigation.replace("Main");
    } else {
      Alert.alert("Error", result.payload || "Credenciales incorrectas");
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.header}>
          <View style={styles.logoBox}>
            <Text style={styles.logoEmoji}>🚌</Text>
          </View>
          <Text style={styles.appName}>Easy Buss</Text>
          <Text style={styles.appSub}>Pasto, Nariño</Text>
        </View>

        <View style={styles.form}>
          <Text style={styles.title}>Bienvenido</Text>
          <Text style={styles.subtitle}>Inicia sesión para continuar</Text>

          <Text style={styles.label}>Correo electrónico</Text>
          <TextInput
            style={styles.input}
            placeholder="usuario@correo.com"
            value={correo}
            onChangeText={setCorreo}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
          />

          <Text style={styles.label}>Contraseña</Text>
          <View style={styles.passRow}>
            <TextInput
              style={[styles.input, { flex: 1, marginBottom: 0 }]}
              placeholder="••••••••"
              value={password}
              onChangeText={setPassword}
              secureTextEntry={!showPass}
            />
            <TouchableOpacity onPress={() => setShowPass(!showPass)} style={styles.eyeBtn}>
              <Text>{showPass ? "🙈" : "👁️"}</Text>
            </TouchableOpacity>
          </View>

          <TouchableOpacity onPress={() => Alert.alert("Info", "Recuperación de contraseña: contacta al soporte")}>
            <Text style={styles.forgotText}>¿Olvidaste tu contraseña?</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.btnPrimary, loading && styles.btnDisabled]}
            onPress={handleLogin}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color={COLORS.white} />
            ) : (
              <Text style={styles.btnPrimaryText}>Entrar</Text>
            )}
          </TouchableOpacity>

          <View style={styles.divider}>
            <View style={styles.dividerLine} />
            <Text style={styles.dividerText}>o</Text>
            <View style={styles.dividerLine} />
          </View>

          <TouchableOpacity style={styles.btnGoogle}
            onPress={() => Alert.alert("Info", "Google OAuth próximamente")}>
            <Text style={styles.btnGoogleText}>🔵 Continuar con Google</Text>
          </TouchableOpacity>

          <TouchableOpacity onPress={() => navigation.navigate("Register")}>
            <Text style={styles.registerText}>
              ¿No tienes cuenta? <Text style={styles.registerLink}>Regístrate</Text>
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flexGrow: 1, backgroundColor: COLORS.background },
  header: { backgroundColor: COLORS.dark, padding: 40, alignItems: "center" },
  logoBox: { width: 70, height: 70, borderRadius: 18, backgroundColor: COLORS.primary,
    justifyContent: "center", alignItems: "center", marginBottom: 12 },
  logoEmoji: { fontSize: 36 },
  appName: { fontSize: 26, fontWeight: "bold", color: COLORS.white, letterSpacing: -0.5 },
  appSub: { fontSize: 13, color: COLORS.pale, marginTop: 4 },
  form: { padding: 24 },
  title: { fontSize: 22, fontWeight: "bold", color: COLORS.text, marginBottom: 4 },
  subtitle: { fontSize: 13, color: COLORS.textSecondary, marginBottom: 20 },
  label: { fontSize: 11, fontWeight: "600", color: COLORS.textSecondary,
    marginBottom: 4, textTransform: "uppercase", letterSpacing: 0.5 },
  input: { backgroundColor: "#F8F8F8", borderWidth: 1, borderColor: COLORS.border,
    borderRadius: 10, padding: 12, fontSize: 14, color: COLORS.text, marginBottom: 14 },
  passRow: { flexDirection: "row", alignItems: "center", marginBottom: 8 },
  eyeBtn: { padding: 12 },
  forgotText: { color: COLORS.primary, fontSize: 12, textAlign: "right", marginBottom: 20 },
  btnPrimary: { backgroundColor: COLORS.primary, borderRadius: 10, padding: 14,
    alignItems: "center", marginBottom: 12 },
  btnDisabled: { opacity: 0.6 },
  btnPrimaryText: { color: COLORS.white, fontSize: 15, fontWeight: "bold" },
  divider: { flexDirection: "row", alignItems: "center", marginVertical: 12 },
  dividerLine: { flex: 1, height: 1, backgroundColor: COLORS.border },
  dividerText: { marginHorizontal: 12, color: COLORS.textSecondary, fontSize: 13 },
  btnGoogle: { borderWidth: 1, borderColor: COLORS.border, borderRadius: 10,
    padding: 13, alignItems: "center", marginBottom: 20, backgroundColor: COLORS.white },
  btnGoogleText: { fontSize: 14, color: COLORS.text },
  registerText: { textAlign: "center", fontSize: 13, color: COLORS.textSecondary },
  registerLink: { color: COLORS.primary, fontWeight: "bold" },
});
