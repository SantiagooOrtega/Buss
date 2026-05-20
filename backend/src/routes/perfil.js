// Perfil de usuario — Easy Buss
const express = require("express");
const router = express.Router();
const { PrismaClient } = require("@prisma/client");
const { authMiddleware } = require("../middleware/auth");
const multer = require("multer");
const path = require("path");
const prisma = new PrismaClient();

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, "uploads/"),
  filename: (req, file, cb) => cb(null, `${req.usuario.id}_${Date.now()}${path.extname(file.originalname)}`),
});
const upload = multer({ storage, limits: { fileSize: 2 * 1024 * 1024 } });

// GET /api/perfil
router.get("/", authMiddleware, async (req, res, next) => {
  try {
    const usuario = await prisma.usuario.findUnique({
      where: { id: req.usuario.id },
      select: { id: true, nombre: true, correo: true, rol: true, foto: true, createdAt: true },
    });
    const totalViajes = await prisma.viaje.count({ where: { usuarioId: req.usuario.id } });
    const totalFavoritas = await prisma.favorita.count({ where: { usuarioId: req.usuario.id } });
    const calAgg = await prisma.viaje.aggregate({
      where: { usuarioId: req.usuario.id, calificacion: { gt: 0 } },
      _avg: { calificacion: true },
    });
    res.json({
      success: true,
      data: {
        ...usuario,
        totalViajes,
        totalFavoritas,
        calificacionPromedio: calAgg._avg.calificacion
          ? Math.round(calAgg._avg.calificacion * 10) / 10 : 0,
      },
    });
  } catch (err) { next(err); }
});

// PUT /api/perfil
router.put("/", authMiddleware, async (req, res, next) => {
  try {
    const { nombre } = req.body;
    const actualizado = await prisma.usuario.update({
      where: { id: req.usuario.id },
      data: { nombre },
      select: { id: true, nombre: true, correo: true, rol: true, foto: true },
    });
    res.json({ success: true, data: actualizado });
  } catch (err) { next(err); }
});

// POST /api/perfil/foto
router.post("/foto", authMiddleware, upload.single("foto"), async (req, res, next) => {
  try {
    if (!req.file) return res.status(400).json({ success: false, error: "Imagen requerida" });
    const fotoUrl = `/uploads/${req.file.filename}`;
    await prisma.usuario.update({ where: { id: req.usuario.id }, data: { foto: fotoUrl } });
    res.json({ success: true, data: { foto: fotoUrl } });
  } catch (err) { next(err); }
});

// PUT /api/perfil/fcm-token
router.put("/fcm-token", authMiddleware, async (req, res, next) => {
  try {
    const { fcmToken } = req.body;
    await prisma.usuario.update({ where: { id: req.usuario.id }, data: { fcmToken } });
    res.json({ success: true, message: "Token FCM actualizado" });
  } catch (err) { next(err); }
});

module.exports = router;
