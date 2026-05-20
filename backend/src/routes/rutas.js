// Rutas de buses — Easy Buss
const express = require("express");
const router = express.Router();
const { body, validationResult } = require("express-validator");
const { PrismaClient } = require("@prisma/client");
const { authMiddleware } = require("../middleware/auth");
const prisma = new PrismaClient();

// GET /api/rutas — Listar todas las rutas activas
router.get("/", async (req, res, next) => {
  try {
    const { estado, search } = req.query;
    const where = {};
    if (estado) where.estado = estado.toUpperCase();
    else where.estado = { not: "INACTIVA" };
    if (search) {
      where.OR = [
        { nombre:  { contains: search, mode: "insensitive" } },
        { numero:  { contains: search, mode: "insensitive" } },
        { origen:  { contains: search, mode: "insensitive" } },
        { destino: { contains: search, mode: "insensitive" } },
      ];
    }
    const rutas = await prisma.ruta.findMany({
      where,
      include: { paradas: { orderBy: { orden: "asc" } } },
      orderBy: { numero: "asc" },
    });
    // Calcular calificación promedio y tiempo estimado
    const rutasConMeta = await Promise.all(rutas.map(async (r) => {
      const agg = await prisma.viaje.aggregate({
        where: { rutaId: r.id, calificacion: { gt: 0 } },
        _avg: { calificacion: true },
        _count: { calificacion: true },
      });
      return {
        ...r,
        calificacionPromedio: agg._avg.calificacion
          ? Math.round(agg._avg.calificacion * 10) / 10 : 0,
        totalCalificaciones: agg._count.calificacion,
        tiempoEstimado: Math.floor(Math.random() * 16) + 5, // 5–20 min (simulado)
      };
    }));
    res.json({ success: true, data: rutasConMeta });
  } catch (err) { next(err); }
});

// GET /api/rutas/cercanas — Rutas cercanas por GPS
router.get("/cercanas", authMiddleware, async (req, res, next) => {
  try {
    const { lat, lng, radio = 500 } = req.query;
    if (!lat || !lng) {
      return res.status(400).json({ success: false,
        error: "Activa el GPS para ver rutas cercanas" });
    }
    const latF = parseFloat(lat), lngF = parseFloat(lng);
    if (isNaN(latF) || isNaN(lngF) || latF < -90 || latF > 90 || lngF < -180 || lngF > 180) {
      return res.status(400).json({ success: false,
        error: "Coordenadas GPS inválidas" });
    }
    // Haversine en SQL via raw query
    const rutas = await prisma.$queryRaw`
      SELECT DISTINCT r.id, r.numero, r.nombre, r.origen, r.destino,
             r.tarifa, r.estado, r."colorHex",
             MIN(
               6371000 * acos(
                 cos(radians(${latF})) * cos(radians(p.latitud)) *
                 cos(radians(p.longitud) - radians(${lngF})) +
                 sin(radians(${latF})) * sin(radians(p.latitud))
               )
             ) AS distancia_metros
      FROM "Ruta" r
      JOIN "Parada" p ON p."rutaId" = r.id
      WHERE r.estado != 'INACTIVA'
      GROUP BY r.id, r.numero, r.nombre, r.origen, r.destino,
               r.tarifa, r.estado, r."colorHex"
      HAVING MIN(
        6371000 * acos(
          cos(radians(${latF})) * cos(radians(p.latitud)) *
          cos(radians(p.longitud) - radians(${lngF})) +
          sin(radians(${latF})) * sin(radians(p.latitud))
        )
      ) <= ${parseInt(radio)}
      ORDER BY distancia_metros ASC
      LIMIT 10
    `;
    res.json({ success: true, data: rutas });
  } catch (err) { next(err); }
});

// GET /api/rutas/:id — Detalle de una ruta
router.get("/:id", async (req, res, next) => {
  try {
    const ruta = await prisma.ruta.findUnique({
      where: { id: parseInt(req.params.id) },
      include: { paradas: { orderBy: { orden: "asc" } } },
    });
    if (!ruta) return res.status(404).json({ success: false, error: "Ruta no encontrada" });
    const agg = await prisma.viaje.aggregate({
      where: { rutaId: ruta.id, calificacion: { gt: 0 } },
      _avg: { calificacion: true },
      _count: { calificacion: true },
    });
    res.json({
      success: true,
      data: {
        ...ruta,
        calificacionPromedio: agg._avg.calificacion
          ? Math.round(agg._avg.calificacion * 10) / 10 : 0,
        totalCalificaciones: agg._count.calificacion,
        tiempoEstimado: Math.floor(Math.random() * 16) + 5,
      },
    });
  } catch (err) { next(err); }
});

module.exports = router;
