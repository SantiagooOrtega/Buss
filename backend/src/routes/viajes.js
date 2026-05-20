// Viajes — Easy Buss
const express = require("express");
const router = express.Router();
const { PrismaClient } = require("@prisma/client");
const { authMiddleware } = require("../middleware/auth");
const prisma = new PrismaClient();

// GET /api/viajes — Historial del usuario
router.get("/", authMiddleware, async (req, res, next) => {
  try {
    const viajes = await prisma.viaje.findMany({
      where: { usuarioId: req.usuario.id },
      include: { ruta: { select: { id: true, nombre: true, numero: true, colorHex: true } } },
      orderBy: { fechaHora: "desc" },
      take: 20,
    });
    res.json({ success: true, data: viajes });
  } catch (err) { next(err); }
});

// POST /api/viajes — Registrar viaje
router.post("/", authMiddleware, async (req, res, next) => {
  try {
    const { rutaId } = req.body;
    if (!rutaId) return res.status(400).json({ success: false, error: "rutaId requerido" });
    const viaje = await prisma.viaje.create({
      data: { usuarioId: req.usuario.id, rutaId: parseInt(rutaId) },
      include: { ruta: true },
    });
    res.status(201).json({ success: true, data: viaje });
  } catch (err) { next(err); }
});

// PUT /api/viajes/:id/calificacion — Calificar viaje
router.put("/:id/calificacion", authMiddleware, async (req, res, next) => {
  try {
    const { valor } = req.body;
    if (!valor || valor < 1 || valor > 5) {
      return res.status(400).json({ success: false, error: "La calificación debe ser entre 1 y 5" });
    }
    const viaje = await prisma.viaje.findFirst({
      where: { id: parseInt(req.params.id), usuarioId: req.usuario.id },
    });
    if (!viaje) return res.status(404).json({ success: false, error: "Viaje no encontrado" });
    const actualizado = await prisma.viaje.update({
      where: { id: viaje.id },
      data: { calificacion: parseInt(valor) },
    });
    res.json({ success: true, data: actualizado });
  } catch (err) { next(err); }
});

module.exports = router;
