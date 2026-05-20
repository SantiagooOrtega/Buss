// Recomendación IA — Easy Buss
const express = require("express");
const router = express.Router();
const axios = require("axios");
const { authMiddleware } = require("../middleware/auth");

// POST /api/recommend
router.post("/", authMiddleware, async (req, res, next) => {
  try {
    const { origen_lat, origen_lng, destino_lat, destino_lng } = req.body;
    if (!origen_lat || !origen_lng || !destino_lat || !destino_lng) {
      return res.status(400).json({ success: false,
        error: "Se requieren coordenadas de origen y destino" });
    }
    const hora = new Date().getHours();
    const response = await axios.post(
      `${process.env.IA_SERVICE_URL}/recommend`,
      { origen_lat, origen_lng, destino_lat, destino_lng, hora },
      { timeout: 10000 }
    );
    res.json({ success: true, data: response.data });
  } catch (err) {
    if (err.code === "ECONNABORTED" || err.code === "ECONNREFUSED") {
      return res.status(503).json({
        success: false,
        error: "El servicio de IA no está disponible. Usa la búsqueda manual.",
      });
    }
    next(err);
  }
});

module.exports = router;
