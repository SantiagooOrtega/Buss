// Servicio API — Easy Buss Mobile
import axios from "axios";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { API_URL } from "../constants";

const api = axios.create({ baseURL: API_URL, timeout: 10000 });

// Interceptor: agregar token JWT a cada petición
api.interceptors.request.use(async (config) => {
  const token = await AsyncStorage.getItem("accessToken");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Interceptor: refrescar token si expiró (401)
api.interceptors.response.use(
  (res) => res,
  async (err) => {
    const original = err.config;
    if (err.response?.status === 401 && !original._retry) {
      original._retry = true;
      try {
        const refresh = await AsyncStorage.getItem("refreshToken");
        const { data } = await axios.post(`${API_URL}/auth/refresh`, { refreshToken: refresh });
        await AsyncStorage.setItem("accessToken",  data.data.accessToken);
        await AsyncStorage.setItem("refreshToken", data.data.refreshToken);
        original.headers.Authorization = `Bearer ${data.data.accessToken}`;
        return api(original);
      } catch {
        await AsyncStorage.multiRemove(["accessToken", "refreshToken", "usuario"]);
      }
    }
    return Promise.reject(err);
  }
);

// ── Auth ────────────────────────────────────────────
export const login = (correo, password) =>
  api.post("/auth/login", { correo, password });

export const register = (nombre, correo, password) =>
  api.post("/auth/register", { nombre, correo, password });

export const logout = () => api.post("/auth/logout");

// ── Rutas ────────────────────────────────────────────
export const getRutas = (params = {}) =>
  api.get("/rutas", { params });

export const getRuta = (id) => api.get(`/rutas/${id}`);

export const getRutasCercanas = (lat, lng, radio = 500) =>
  api.get("/rutas/cercanas", { params: { lat, lng, radio } });

// ── Favoritas ────────────────────────────────────────
export const getFavoritas = () => api.get("/favoritas");
export const addFavorita  = (rutaId) => api.post("/favoritas", { rutaId });
export const delFavorita  = (rutaId) => api.delete(`/favoritas/${rutaId}`);

// ── Viajes ────────────────────────────────────────────
export const getViajes      = () => api.get("/viajes");
export const registrarViaje = (rutaId) => api.post("/viajes", { rutaId });
export const calificarViaje = (id, valor) =>
  api.put(`/viajes/${id}/calificacion`, { valor });

// ── Notificaciones ────────────────────────────────────
export const getNotificaciones = () => api.get("/notificaciones");
export const leerNotificacion  = (id) => api.put(`/notificaciones/${id}/leer`);

// ── Perfil ────────────────────────────────────────────
export const getPerfil     = () => api.get("/perfil");
export const updatePerfil  = (data) => api.put("/perfil", data);
export const updateFcmToken = (fcmToken) => api.put("/perfil/fcm-token", { fcmToken });

// ── IA ────────────────────────────────────────────────
export const getRecomendacion = (origen_lat, origen_lng, destino_lat, destino_lng) =>
  api.post("/recommend", { origen_lat, origen_lng, destino_lat, destino_lng });

export default api;
