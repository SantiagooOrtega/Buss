// Paradas — Easy Buss
const express = require("express");
const router = express.Router();
const { PrismaClient } = require("@prisma/client");
const { authMiddleware, adminMiddleware } = require("../middleware/auth");
const prisma = new PrismaClient();

router.get("/", async (req, res, next) => {
  try {
    const { rutaId } = req.query;
    const where = rutaId ? { rutaId: parseInt(rutaId) } : {};
    const paradas = await prisma.parada.findMany({
      where, orderBy: [{ rutaId: "asc" }, { orden: "asc" }],
    });
    res.json({ success: true, data: paradas });
  } catch (err) { next(err); }
});

router.post("/", authMiddleware, adminMiddleware, async (req, res, next) => {
  try {
    const { nombre, latitud, longitud, orden, rutaId } = req.body;
    const parada = await prisma.parada.create({
      data: { nombre, latitud: parseFloat(latitud), longitud: parseFloat(longitud),
        orden: parseInt(orden), rutaId: parseInt(rutaId) },
    });
    res.status(201).json({ success: true, data: parada });
  } catch (err) { next(err); }
});

router.put("/:id", authMiddleware, adminMiddleware, async (req, res, next) => {
  try {
    const { nombre, latitud, longitud, orden } = req.body;
    const parada = await prisma.parada.update({
      where: { id: parseInt(req.params.id) },
      data: { nombre, latitud: parseFloat(latitud), longitud: parseFloat(longitud),
        orden: parseInt(orden) },
    });
    res.json({ success: true, data: parada });
  } catch (err) { next(err); }
});

router.delete("/:id", authMiddleware, adminMiddleware, async (req, res, next) => {
  try {
    await prisma.parada.delete({ where: { id: parseInt(req.params.id) } });
    res.json({ success: true, message: "Parada eliminada" });
  } catch (err) { next(err); }
});

module.exports = router;
