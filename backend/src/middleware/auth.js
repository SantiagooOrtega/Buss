// Middleware de autenticación JWT
const jwt = require("jsonwebtoken");
const { PrismaClient } = require("@prisma/client");
const prisma = new PrismaClient();

const authMiddleware = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({ success: false, error: "Token de acceso requerido" });
    }
    const token = authHeader.split(" ")[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const usuario = await prisma.usuario.findUnique({ where: { id: decoded.id } });
    if (!usuario) {
      return res.status(401).json({ success: false, error: "Usuario no encontrado" });
    }
    req.usuario = usuario;
    next();
  } catch (err) {
    if (err.name === "TokenExpiredError") {
      return res.status(401).json({ success: false, error: "Token expirado. Inicia sesión nuevamente." });
    }
    return res.status(401).json({ success: false, error: "Token inválido" });
  }
};

const adminMiddleware = (req, res, next) => {
  if (!req.usuario || req.usuario.rol !== "ADMINISTRADOR") {
    return res.status(403).json({ success: false, error: "Acceso denegado. Se requiere rol de administrador." });
  }
  next();
};

module.exports = { authMiddleware, adminMiddleware };
