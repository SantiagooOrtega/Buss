// Redux Store — Easy Buss Mobile
import { configureStore, createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as api from "../services/api";

// ── Auth Slice ─────────────────────────────────────────
export const loginThunk = createAsyncThunk("auth/login", async ({ correo, password }, { rejectWithValue }) => {
  try {
    const { data } = await api.login(correo, password);
    await AsyncStorage.setItem("accessToken",  data.data.accessToken);
    await AsyncStorage.setItem("refreshToken", data.data.refreshToken);
    await AsyncStorage.setItem("usuario", JSON.stringify(data.data.usuario));
    return data.data;
  } catch (err) {
    return rejectWithValue(err.response?.data?.error || "Error al iniciar sesión");
  }
});

export const logoutThunk = createAsyncThunk("auth/logout", async () => {
  await api.logout().catch(() => {});
  await AsyncStorage.multiRemove(["accessToken", "refreshToken", "usuario"]);
});

const authSlice = createSlice({
  name: "auth",
  initialState: { usuario: null, loading: false, error: null },
  reducers: {
    setUsuario: (state, action) => { state.usuario = action.payload; },
    clearError:  (state) => { state.error = null; },
  },
  extraReducers: (builder) => {
    builder
      .addCase(loginThunk.pending,   (s) => { s.loading = true; s.error = null; })
      .addCase(loginThunk.fulfilled, (s, a) => { s.loading = false; s.usuario = a.payload.usuario; })
      .addCase(loginThunk.rejected,  (s, a) => { s.loading = false; s.error = a.payload; })
      .addCase(logoutThunk.fulfilled,(s) => { s.usuario = null; });
  },
});

// ── Rutas Slice ────────────────────────────────────────
const rutasSlice = createSlice({
  name: "rutas",
  initialState: { lista: [], cercanas: [], detalle: null, loading: false, error: null, cached: null },
  reducers: {
    setRutas:    (state, a) => { state.lista = a.payload; state.cached = Date.now(); },
    setCercanas: (state, a) => { state.cercanas = a.payload; },
    setDetalle:  (state, a) => { state.detalle = a.payload; },
    setLoading:  (state, a) => { state.loading = a.payload; },
    setError:    (state, a) => { state.error = a.payload; },
  },
});

// ── Favoritas Slice ────────────────────────────────────
const favoritasSlice = createSlice({
  name: "favoritas",
  initialState: { lista: [], loading: false },
  reducers: {
    setFavoritas: (state, a) => { state.lista = a.payload; },
    addFav:  (state, a) => { state.lista.push(a.payload); },
    removeFav: (state, a) => {
      state.lista = state.lista.filter((f) => f.rutaId !== a.payload);
    },
  },
});

// ── Store ──────────────────────────────────────────────
const store = configureStore({
  reducer: {
    auth:      authSlice.reducer,
    rutas:     rutasSlice.reducer,
    favoritas: favoritasSlice.reducer,
  },
});

export const { setUsuario, clearError } = authSlice.actions;
export const { setRutas, setCercanas, setDetalle, setLoading, setError } = rutasSlice.actions;
export const { setFavoritas, addFav, removeFav } = favoritasSlice.actions;
export default store;
