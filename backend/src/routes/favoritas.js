// Favoritas — Easy Buss
const express = require("express");
const router = express.Router();
const { PrismaClient } = require("@prisma/client");
const { authMiddleware } = require("../middleware/auth");
const prisma = new PrismaClient();

// GET /api/favoritas
router.get("/", authMiddleware, async (req, res, next) => {
  try {
    const favs = await prisma.favorita.findMany({
      where: { usuarioId: req.usuario.id },
      include: { ruta: { include: { paradas: { orderBy: { orden: "asc" } } } } },
      orderBy: { createdAt: "desc" },
    });
    res.json({ success: true, data: favs });
  } catch (err) { next(err); }
});

// POST /api/favoritas
router.post("/", authMiddleware, async (req, res, next) => {
  try {
    const { rutaId } = req.body;
    if (!rutaId) return res.status(400).json({ success: false, error: "rutaId requerido" });
    const fav = await prisma.favorita.upsert({
      where: { usuarioId_rutaId: { usuarioId: req.usuario.id, rutaId: parseInt(rutaId) } },
      update: {},
      create: { usuarioId: req.usuario.id, rutaId: parseInt(rutaId) },
      include: { ruta: true },
    });
    res.status(201).json({ success: true, data: fav });
  } catch (err) { next(err); }
});

// DELETE /api/favoritas/:rutaId
router.delete("/:rutaId", authMiddleware, async (req, res, next) => {
  try {
    await prisma.favorita.deleteMany({
      where: { usuarioId: req.usuario.id, rutaId: parseInt(req.params.rutaId) },
    });
    res.json({ success: true, message: "Favorita eliminada" });
  } catch (err) { next(err); }
});

module.exports = router;
