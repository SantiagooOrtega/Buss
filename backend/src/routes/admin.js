// Panel de administración — Easy Buss
const express = require("express");
const router = express.Router();
const { PrismaClient } = require("@prisma/client");
const { authMiddleware, adminMiddleware } = require("../middleware/auth");
const axios = require("axios");
const prisma = new PrismaClient();

router.use(authMiddleware, adminMiddleware);

// GET /api/admin/dashboard — Métricas generales
router.get("/dashboard", async (req, res, next) => {
  try {
    const [totalUsuarios, totalRutas, totalViajes, rutasActivas] = await Promise.all([
      prisma.usuario.count(),
      prisma.ruta.count(),
      prisma.viaje.count(),
      prisma.ruta.count({ where: { estado: "ACTIVA" } }),
    ]);
    // Top 5 rutas más usadas
    const topRutas = await prisma.viaje.groupBy({
      by: ["rutaId"],
      _count: { rutaId: true },
      orderBy: { _count: { rutaId: "desc" } },
      take: 5,
    });
    const topRutasConNombre = await Promise.all(topRutas.map(async (r) => {
      const ruta = await prisma.ruta.findUnique({
        where: { id: r.rutaId }, select: { nombre: true, numero: true },
      });
      return { ...ruta, totalViajes: r._count.rutaId };
    }));
    res.json({
      success: true,
      data: { totalUsuarios, totalRutas, totalViajes, rutasActivas, topRutas: topRutasConNombre },
    });
  } catch (err) { next(err); }
});

// GET /api/admin/rutas — Todas las rutas (incluye inactivas)
router.get("/rutas", async (req, res, next) => {
  try {
    const rutas = await prisma.ruta.findMany({
      include: { paradas: { orderBy: { orden: "asc" } }, _count: { select: { viajes: true } } },
      orderBy: { numero: "asc" },
    });
    res.json({ success: true, data: rutas });
  } catch (err) { next(err); }
});

// POST /api/admin/rutas — Crear ruta
router.post("/rutas", async (req, res, next) => {
  try {
    const { numero, nombre, origen, destino, tarifa, colorHex, descripcion } = req.body;
    const ruta = await prisma.ruta.create({
      data: { numero, nombre, origen, destino,
        tarifa: parseFloat(tarifa) || 2800,
        colorHex: colorHex || "1D9E75",
        descripcion },
    });
    await prisma.auditoria.create({
      data: { usuarioId: req.usuario.id, accion: "CREAR_RUTA",
        detalle: `Ruta ${numero} - ${nombre}` },
    });
    res.status(201).json({ success: true, data: ruta });
  } catch (err) { next(err); }
});

// PUT /api/admin/rutas/:id — Actualizar ruta
router.put("/rutas/:id", async (req, res, next) => {
  try {
    const { numero, nombre, origen, destino, tarifa, estado, colorHex, descripcion } = req.body;
    const rutaAntes = await prisma.ruta.findUnique({ where: { id: parseInt(req.params.id) } });
    const ruta = await prisma.ruta.update({
      where: { id: parseInt(req.params.id) },
      data: { numero, nombre, origen, destino,
        tarifa: tarifa ? parseFloat(tarifa) : undefined,
        estado: estado || undefined, colorHex, descripcion },
      include: { paradas: true },
    });
    // Si el estado cambió a DEMORADA o SUSPENDIDA, notificar usuarios con esa ruta favorita
    if (rutaAntes.estado !== ruta.estado &&
        (ruta.estado === "DEMORADA" || ruta.estado === "SUSPENDIDA")) {
      const favs = await prisma.favorita.findMany({
        where: { rutaId: ruta.id },
        include: { usuario: { select: { id: true, fcmToken: true } } },
      });
      const emoji = ruta.estado === "DEMORADA" ? "⚠️" : "🚫";
      const msg = ruta.estado === "DEMORADA"
        ? `La ruta ${ruta.numero} tiene demoras`
        : `La ruta ${ruta.numero} está suspendida`;
      await Promise.all(favs.map(async (f) => {
        await prisma.notificacion.create({
          data: { usuarioId: f.usuarioId, rutaId: ruta.id,
            tipo: ruta.estado, mensaje: `${emoji} ${msg}` },
        });
        // En producción aquí se envía la notificación push con Firebase
      }));
    }
    await prisma.auditoria.create({
      data: { usuarioId: req.usuario.id, accion: "ACTUALIZAR_RUTA",
        detalle: `Ruta ${ruta.numero} → estado: ${ruta.estado}` },
    });
    res.json({ success: true, data: ruta });
  } catch (err) { next(err); }
});

// DELETE /api/admin/rutas/:id — Desactivar ruta
router.delete("/rutas/:id", async (req, res, next) => {
  try {
    const ruta = await prisma.ruta.update({
      where: { id: parseInt(req.params.id) },
      data: { estado: "INACTIVA" },
    });
    await prisma.auditoria.create({
      data: { usuarioId: req.usuario.id, accion: "DESACTIVAR_RUTA",
        detalle: `Ruta ${ruta.numero}` },
    });
    res.json({ success: true, message: "Ruta desactivada correctamente" });
  } catch (err) { next(err); }
});

// GET /api/admin/usuarios
router.get("/usuarios", async (req, res, next) => {
  try {
    const usuarios = await prisma.usuario.findMany({
      select: { id: true, nombre: true, correo: true, rol: true,
        bloqueado: true, createdAt: true,
        _count: { select: { viajes: true, favoritas: true } } },
      orderBy: { createdAt: "desc" },
    });
    res.json({ success: true, data: usuarios });
  } catch (err) { next(err); }
});

// POST /api/admin/usuarios — Crear usuario
router.post("/usuarios", async (req, res, next) => {
  try {
    const bcrypt = require("bcryptjs");
    const { nombre, correo, password, rol } = req.body;
    if (!nombre || !correo || !password)
      return res.status(400).json({ success: false, error: "Nombre, correo y contraseña son requeridos" });
    const existe = await prisma.usuario.findUnique({ where: { correo } });
    if (existe) return res.status(400).json({ success: false, error: "El correo ya está registrado" });
    const hash = await bcrypt.hash(password, 12);
    const usuario = await prisma.usuario.create({
      data: { nombre, correo, password: hash, rol: rol || "PASAJERO" },
    });
    await prisma.auditoria.create({
      data: { usuarioId: req.usuario.id, accion: "CREAR_USUARIO", detalle: `${nombre} (${correo})` },
    });
    res.status(201).json({ success: true, data: { id: usuario.id, nombre: usuario.nombre, correo: usuario.correo, rol: usuario.rol } });
  } catch (err) { next(err); }
});

// PUT /api/admin/usuarios/:id — Actualizar / bloquear usuario
router.put("/usuarios/:id", async (req, res, next) => {
  try {
    const { nombre, correo, rol, bloqueado } = req.body;
    const usuario = await prisma.usuario.update({
      where: { id: parseInt(req.params.id) },
      data: {
        ...(nombre    !== undefined && { nombre }),
        ...(correo    !== undefined && { correo }),
        ...(rol       !== undefined && { rol }),
        ...(bloqueado !== undefined && { bloqueado }),
      },
    });
    await prisma.auditoria.create({
      data: { usuarioId: req.usuario.id, accion: bloqueado ? "BLOQUEAR_USUARIO" : "ACTUALIZAR_USUARIO",
        detalle: `Usuario ${usuario.nombre} (${usuario.correo})` },
    });
    res.json({ success: true, data: usuario });
  } catch (err) { next(err); }
});

// DELETE /api/admin/usuarios/:id — Eliminar usuario
router.delete("/usuarios/:id", async (req, res, next) => {
  try {
    const id = parseInt(req.params.id);
    if (id === req.usuario.id)
      return res.status(400).json({ success: false, error: "No puedes eliminarte a ti mismo" });
    const usuario = await prisma.usuario.findUnique({ where: { id } });
    await prisma.auditoria.create({
      data: { usuarioId: req.usuario.id, accion: "ELIMINAR_USUARIO",
        detalle: `${usuario.nombre} (${usuario.correo})` },
    });
    await prisma.usuario.delete({ where: { id } });
    res.json({ success: true, message: "Usuario eliminado" });
  } catch (err) { next(err); }
});

// GET /api/admin/quejas — Listar quejas
router.get("/quejas", async (req, res, next) => {
  try {
    const quejas = await prisma.queja.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        usuario: { select: { nombre: true, correo: true } },
        ruta:    { select: { numero: true, nombre: true } },
      },
    });
    res.json({ success: true, data: quejas });
  } catch (err) { next(err); }
});

// PUT /api/admin/quejas/:id — Cambiar estado de queja
router.put("/quejas/:id", async (req, res, next) => {
  try {
    const { estado } = req.body;
    const queja = await prisma.queja.update({
      where: { id: parseInt(req.params.id) },
      data: { estado },
    });
    res.json({ success: true, data: queja });
  } catch (err) { next(err); }
});

// GET /api/admin/auditoria
router.get("/auditoria", async (req, res, next) => {
  try {
    const logs = await prisma.auditoria.findMany({
      orderBy: { createdAt: "desc" }, take: 100,
      include: { usuario: { select: { nombre: true, correo: true } } },
    });
    res.json({ success: true, data: logs });
  } catch (err) { next(err); }
});

module.exports = router;
