// Pruebas unitarias — Easy Buss Backend
const request = require("supertest");
const app = require("../src/index");
const jwt = require("jsonwebtoken");
const bcrypt = require("bcryptjs");

process.env.JWT_SECRET = "test_secret_easy_buss";
process.env.JWT_REFRESH_SECRET = "test_refresh_secret";
process.env.DATABASE_URL = "postgresql://test:test@localhost:5432/test";

// ── Haversine distance (TEST-GEO-01) ──────────────────
function haversine(lat1, lon1, lat2, lon2) {
  const R = 6371000;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
    Math.cos((lat2 * Math.PI) / 180) *
    Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

describe("TEST-GEO — Geolocalización (Haversine)", () => {
  test("TEST-GEO-01: distancia entre dos puntos conocidos de Pasto", () => {
    // Terminal Pasto → Parque Nariño ≈ 1.4 km
    const dist = haversine(1.2009, -77.28, 1.2136, -77.2811);
    expect(dist).toBeGreaterThan(1000);
    expect(dist).toBeLessThan(2000);
  });

  test("TEST-GEO-02: distancia cero entre el mismo punto", () => {
    const dist = haversine(1.2136, -77.2811, 1.2136, -77.2811);
    expect(dist).toBeLessThan(1);
  });
});

// ── JWT (TEST-AUTH-01/02/03) ───────────────────────────
describe("TEST-AUTH — Autenticación JWT", () => {
  const payload = { id: 1, correo: "test@easybuss.com", rol: "PASAJERO" };

  test("TEST-AUTH-01: Token generado correctamente", () => {
    const token = jwt.sign(payload, process.env.JWT_SECRET, { expiresIn: "24h" });
    expect(token).toBeTruthy();
    expect(typeof token).toBe("string");
  });

  test("TEST-AUTH-02: Token validado correctamente", () => {
    const token = jwt.sign(payload, process.env.JWT_SECRET, { expiresIn: "24h" });
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    expect(decoded.id).toBe(1);
    expect(decoded.correo).toBe("test@easybuss.com");
  });

  test("TEST-AUTH-03: Token expirado lanza error", () => {
    const token = jwt.sign(payload, process.env.JWT_SECRET, { expiresIn: "0s" });
    expect(() => jwt.verify(token, process.env.JWT_SECRET)).toThrow("jwt expired");
  });

  test("TEST-AUTH-04: Token con secret incorrecto lanza error", () => {
    const token = jwt.sign(payload, "wrong_secret");
    expect(() => jwt.verify(token, process.env.JWT_SECRET)).toThrow();
  });
});

// ── Bcrypt (TEST-SEC-01) ───────────────────────────────
describe("TEST-SEC — Seguridad de contraseñas", () => {
  test("TEST-SEC-01: bcrypt hashea y verifica contraseña correctamente", async () => {
    const pass = "MiContraseña123";
    const hash = await bcrypt.hash(pass, 12);
    const valido = await bcrypt.compare(pass, hash);
    expect(valido).toBe(true);
  });

  test("TEST-SEC-02: bcrypt rechaza contraseña incorrecta", async () => {
    const hash = await bcrypt.hash("correcta", 12);
    const valido = await bcrypt.compare("incorrecta", hash);
    expect(valido).toBe(false);
  });
});

// ── Calificación (TEST-CAL-01) ────────────────────────
describe("TEST-CAL — Validación de calificaciones", () => {
  const validateCalificacion = (val) => Number.isInteger(val) && val >= 1 && val <= 5;

  test("TEST-CAL-01: calificación válida (5)", () => {
    expect(validateCalificacion(5)).toBe(true);
  });

  test("TEST-CAL-02: calificación inválida (6)", () => {
    expect(validateCalificacion(6)).toBe(false);
  });

  test("TEST-CAL-03: calificación inválida (0)", () => {
    expect(validateCalificacion(0)).toBe(false);
  });

  test("TEST-CAL-04: calificación decimal inválida", () => {
    expect(validateCalificacion(3.5)).toBe(false);
  });
});

// ── GPS Input validation (TEST-SF-01) ─────────────────
describe("TEST-SF — Safety: validación de coordenadas GPS", () => {
  const validarCoords = (lat, lng) =>
    !isNaN(lat) && !isNaN(lng) && lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180;

  test("TEST-SF-01: coordenadas válidas de Pasto", () => {
    expect(validarCoords(1.2136, -77.2811)).toBe(true);
  });

  test("TEST-SF-02: coordenadas inválidas (lat 999)", () => {
    expect(validarCoords(999, -77.2811)).toBe(false);
  });

  test("TEST-SF-03: coordenadas NaN", () => {
    expect(validarCoords(NaN, NaN)).toBe(false);
  });
});

// ── SQL Injection sanitization (TEST-SE-01) ───────────
describe("TEST-SE — Seguridad: sanitización de inputs", () => {
  const sanitize = (input) => input.replace(/['";\-\-]/g, "");

  test("TEST-SE-01: SQL injection bloqueado", () => {
    const malicious = "'; DROP TABLE rutas; --";
    const clean = sanitize(malicious);
    expect(clean).not.toContain("DROP");
    expect(clean).not.toContain(";");
    expect(clean).not.toContain("'");
  });

  test("TEST-SE-02: input limpio pasa sin modificación relevante", () => {
    const safe = "Centro Pasto";
    const clean = sanitize(safe);
    expect(clean).toBe("Centro Pasto");
  });
});

// ── Health check endpoint ─────────────────────────────
describe("TEST-API — Endpoints básicos", () => {
  test("GET /health retorna 200", async () => {
    const res = await request(app).get("/health");
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  test("GET /api/ruta-inexistente retorna 404", async () => {
    const res = await request(app).get("/api/ruta-inexistente");
    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
  });
});
