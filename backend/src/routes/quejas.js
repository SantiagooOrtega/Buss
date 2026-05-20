// Quejas — Easy Buss
const express = require("express");
const router = express.Router();
const { PrismaClient } = require("@prisma/client");
const { authMiddleware } = require("../middleware/auth");
const prisma = new PrismaClient();

// POST /api/quejas — Enviar queja (usuario autenticado)
router.post("/", authMiddleware, async (req, res, next) => {
  try {
    const { rutaId, tipo, descripcion } = req.body;
    if (!rutaId || !descripcion)
      return res.status(400).json({ success: false, error: "rutaId y descripción son requeridos" });
    const queja = await prisma.queja.create({
      data: {
        usuarioId:   req.usuario.id,
        rutaId:      parseInt(rutaId),
        tipo:        tipo || "OTRO",
        descripcion,
      },
    });
    res.status(201).json({ success: true, data: queja });
  } catch (err) { next(err); }
});

// GET /api/quejas/mis-quejas — Quejas del usuario autenticado
router.get("/mis-quejas", authMiddleware, async (req, res, next) => {
  try {
    const quejas = await prisma.queja.findMany({
      where: { usuarioId: req.usuario.id },
      orderBy: { createdAt: "desc" },
      include: { ruta: { select: { numero: true, nombre: true } } },
    });
    res.json({ success: true, data: quejas });
  } catch (err) { next(err); }
});

module.exports = router;
