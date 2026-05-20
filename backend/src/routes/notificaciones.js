// Notificaciones — Easy Buss
const express = require("express");
const router = express.Router();
const { PrismaClient } = require("@prisma/client");
const { authMiddleware } = require("../middleware/auth");
const prisma = new PrismaClient();

router.get("/", authMiddleware, async (req, res, next) => {
  try {
    const notifs = await prisma.notificacion.findMany({
      where: { usuarioId: req.usuario.id },
      orderBy: { createdAt: "desc" },
      take: 30,
      include: { ruta: { select: { nombre: true, numero: true } } },
    });
    res.json({ success: true, data: notifs });
  } catch (err) { next(err); }
});

router.put("/:id/leer", authMiddleware, async (req, res, next) => {
  try {
    await prisma.notificacion.updateMany({
      where: { id: parseInt(req.params.id), usuarioId: req.usuario.id },
      data: { leida: true },
    });
    res.json({ success: true, message: "Notificación marcada como leída" });
  } catch (err) { next(err); }
});

module.exports = router;
