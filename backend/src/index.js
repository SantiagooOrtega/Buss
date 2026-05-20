// Easy Buss — Backend API REST
require("dotenv").config();
const express = require("express");
const helmet = require("helmet");
const cors = require("cors");
const morgan = require("morgan");
const rateLimit = require("express-rate-limit");
const path = require("path");

const authRoutes         = require("./routes/auth");
const rutasRoutes        = require("./routes/rutas");
const paradasRoutes      = require("./routes/paradas");
const favoritasRoutes    = require("./routes/favoritas");
const viajesRoutes       = require("./routes/viajes");
const notifRoutes        = require("./routes/notificaciones");
const perfilRoutes       = require("./routes/perfil");
const recommendRoutes    = require("./routes/recommend");
const adminRoutes        = require("./routes/admin");
const quejasRoutes       = require("./routes/quejas");

const app = express();

// ── Seguridad ──────────────────────────────────────────
app.use(helmet({
  crossOriginResourcePolicy: { policy: "cross-origin" },
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      imgSrc: ["'self'", "data:", "https:"],
    },
  },
}));

// ── Rate limiting ──────────────────────────────────────
const limiter = rateLimit({
  windowMs: 60 * 1000,        // 1 minuto
  max: 100,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, error: "Demasiadas peticiones. Intenta en un minuto." },
});
app.use("/api/", limiter);

// Límite más estricto para auth
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,   // 15 minutos
  max: 20,
  message: { success: false, error: "Demasiados intentos de login. Intenta en 15 minutos." },
});
app.use("/api/auth/login",    authLimiter);
app.use("/api/auth/register", authLimiter);

// ── Middleware general ────────────────────────────────
app.use(cors({ origin: process.env.CORS_ORIGIN || "*", credentials: true }));
app.use(express.json({ limit: "5mb" }));
app.use(express.urlencoded({ extended: true }));
app.use(morgan("dev"));
app.use("/uploads", express.static(path.join(__dirname, "../uploads")));

// ── Rutas de la API ───────────────────────────────────
app.use("/api/auth",           authRoutes);
app.use("/api/rutas",          rutasRoutes);
app.use("/api/paradas",        paradasRoutes);
app.use("/api/favoritas",      favoritasRoutes);
app.use("/api/viajes",         viajesRoutes);
app.use("/api/notificaciones", notifRoutes);
app.use("/api/perfil",         perfilRoutes);
app.use("/api/recommend",      recommendRoutes);
app.use("/api/admin",          adminRoutes);
app.use("/api/quejas",         quejasRoutes);

// ── Health check ──────────────────────────────────────
app.get("/health", (req, res) => {
  res.json({ success: true, message: "Easy Buss API funcionando", timestamp: new Date() });
});

// ── 404 ───────────────────────────────────────────────
app.use((req, res) => {
  res.status(404).json({ success: false, error: "Endpoint no encontrado" });
});

// ── Error handler global ──────────────────────────────
app.use((err, req, res, next) => {
  console.error("Error:", err.message);
  const status = err.status || 500;
  res.status(status).json({
    success: false,
    error: process.env.NODE_ENV === "production" ? "Error interno del servidor" : err.message,
  });
});

// ── Iniciar servidor ──────────────────────────────────
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`🚌 Easy Buss API corriendo en puerto ${PORT}`);
});

module.exports = app;
