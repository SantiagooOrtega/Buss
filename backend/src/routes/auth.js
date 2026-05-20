// Rutas de autenticación — Easy Buss
const express = require("express");
const router = express.Router();
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { body, validationResult } = require("express-validator");
const { PrismaClient } = require("@prisma/client");
const prisma = new PrismaClient();

const generateTokens = (usuario) => {
  const accessToken = jwt.sign(
    { id: usuario.id, correo: usuario.correo, rol: usuario.rol },
    process.env.JWT_SECRET,
    { expiresIn: "24h" }
  );
  const refreshToken = jwt.sign(
    { id: usuario.id },
    process.env.JWT_REFRESH_SECRET,
    { expiresIn: "7d" }
  );
  return { accessToken, refreshToken };
};

// POST /api/auth/register
router.post("/register", [
  body("nombre").trim().notEmpty().withMessage("El nombre es requerido"),
  body("correo").isEmail().withMessage("Correo inválido").normalizeEmail(),
  body("password").isLength({ min: 8 }).withMessage("La contraseña debe tener mínimo 8 caracteres"),
], async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ success: false, error: errors.array()[0].msg });
  }
  try {
    const { nombre, correo, password } = req.body;
    const existe = await prisma.usuario.findUnique({ where: { correo } });
    if (existe) {
      return res.status(409).json({ success: false, error: "El correo ya está registrado" });
    }
    const hash = await bcrypt.hash(password, 12);
    const usuario = await prisma.usuario.create({
      data: { nombre, correo, password: hash },
      select: { id: true, nombre: true, correo: true, rol: true, createdAt: true },
    });
    const tokens = generateTokens(usuario);
    res.status(201).json({ success: true, data: { usuario, ...tokens } });
  } catch (err) {
    next(err);
  }
});

// POST /api/auth/login
router.post("/login", [
  body("correo").isEmail().normalizeEmail(),
  body("password").notEmpty(),
], async (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ success: false, error: "Datos inválidos" });
  }
  try {
    const { correo, password } = req.body;
    const usuario = await prisma.usuario.findUnique({ where: { correo } });
    if (!usuario || !usuario.password) {
      return res.status(401).json({ success: false, error: "Credenciales incorrectas" });
    }
    const valido = await bcrypt.compare(password, usuario.password);
    if (!valido) {
      return res.status(401).json({ success: false, error: "Credenciales incorrectas" });
    }
    const tokens = generateTokens(usuario);
    // Guardar auditoría
    await prisma.auditoria.create({
      data: { usuarioId: usuario.id, accion: "LOGIN", detalle: "Inicio de sesión exitoso" },
    });
    const { password: _, ...usuarioSin } = usuario;
    res.json({ success: true, data: { usuario: usuarioSin, ...tokens } });
  } catch (err) {
    next(err);
  }
});

// POST /api/auth/refresh
router.post("/refresh", async (req, res, next) => {
  try {
    const { refreshToken } = req.body;
    if (!refreshToken) {
      return res.status(400).json({ success: false, error: "Refresh token requerido" });
    }
    const decoded = jwt.verify(refreshToken, process.env.JWT_REFRESH_SECRET);
    const usuario = await prisma.usuario.findUnique({ where: { id: decoded.id } });
    if (!usuario) {
      return res.status(401).json({ success: false, error: "Usuario no encontrado" });
    }
    const tokens = generateTokens(usuario);
    res.json({ success: true, data: tokens });
  } catch (err) {
    res.status(401).json({ success: false, error: "Refresh token inválido o expirado" });
  }
});

// POST /api/auth/logout
router.post("/logout", async (req, res) => {
  // En producción se puede mantener una lista negra de tokens en Redis
  res.json({ success: true, message: "Sesión cerrada correctamente" });
});

module.exports = router;
