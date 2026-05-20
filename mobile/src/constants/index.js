// Constantes globales — Easy Buss Mobile
export const COLORS = {
  primary:    "#1D9E75",
  dark:       "#0F6E56",
  light:      "#E1F5EE",
  mint:       "#5DCAA5",
  pale:       "#9FE1CB",
  white:      "#FFFFFF",
  background: "#F4FAF8",
  text:       "#1A1A1A",
  textSecondary: "#5F5E5A",
  error:      "#A32D2D",
  errorLight: "#FCEBEB",
  warning:    "#BA7517",
  warningLight:"#FAEEDA",
  blue:       "#185FA5",
  blueLight:  "#E6F1FB",
  gray:       "#CCCCCC",
  border:     "#E0E0E0",
};

export const API_URL = process.env.EXPO_PUBLIC_API_URL || "http://localhost:3000/api";
export const MAPS_API_KEY = process.env.EXPO_PUBLIC_MAPS_KEY || "";

// Coordenadas del centro de Pasto, Nariño
export const PASTO_COORDS = {
  latitude: 1.2136,
  longitude: -77.2811,
  latitudeDelta: 0.05,
  longitudeDelta: 0.05,
};

export const ESTADO_COLORS = {
  ACTIVA:     "#1D9E75",
  DEMORADA:   "#BA7517",
  SUSPENDIDA: "#A32D2D",
  INACTIVA:   "#CCCCCC",
};

export const CACHE_EXPIRY_HOURS = 24;
