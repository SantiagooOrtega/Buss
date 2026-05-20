// Seed de base de datos — Easy Buss
require("dotenv").config();
const { PrismaClient } = require("@prisma/client");
const bcrypt = require("bcryptjs");
const prisma = new PrismaClient();

const rutasData = [
  {
    numero: "3", nombre: "Centro – Lorenzo", origen: "Terminal Pasto",
    destino: "Lorenzo", tarifa: 2800, colorHex: "1D9E75",
    paradas: [
      { nombre: "Terminal Pasto",           latitud: 1.2009, longitud: -77.2800, orden: 1 },
      { nombre: "Parque Nariño",            latitud: 1.2136, longitud: -77.2811, orden: 2 },
      { nombre: "Av. de los Estudiantes",   latitud: 1.2200, longitud: -77.2820, orden: 3 },
      { nombre: "Carrera 25 (Centro)",      latitud: 1.2250, longitud: -77.2830, orden: 4 },
      { nombre: "San Andresito",            latitud: 1.2300, longitud: -77.2840, orden: 5 },
      { nombre: "Lorenzo",                  latitud: 1.2400, longitud: -77.2860, orden: 6 },
    ],
  },
  {
    numero: "7", nombre: "Bombona – La Rosa", origen: "Bombona",
    destino: "La Rosa", tarifa: 2800, colorHex: "185FA5",
    paradas: [
      { nombre: "Bombona",                  latitud: 1.1950, longitud: -77.2750, orden: 1 },
      { nombre: "Cra 22 con Cll 18",        latitud: 1.2050, longitud: -77.2780, orden: 2 },
      { nombre: "Parque Infantil",          latitud: 1.2100, longitud: -77.2800, orden: 3 },
      { nombre: "Av. Los Estudiantes",      latitud: 1.2180, longitud: -77.2820, orden: 4 },
      { nombre: "La Rosa",                  latitud: 1.2350, longitud: -77.2870, orden: 5 },
    ],
  },
  {
    numero: "12", nombre: "Torobajo – Centro", origen: "Torobajo",
    destino: "Centro", tarifa: 2800, colorHex: "BA7517",
    paradas: [
      { nombre: "Torobajo",                 latitud: 1.1900, longitud: -77.2700, orden: 1 },
      { nombre: "Chapal",                   latitud: 1.2000, longitud: -77.2750, orden: 2 },
      { nombre: "Supermaxi",                latitud: 1.2080, longitud: -77.2790, orden: 3 },
      { nombre: "Parque Nariño",            latitud: 1.2136, longitud: -77.2811, orden: 4 },
      { nombre: "Centro",                   latitud: 1.2200, longitud: -77.2830, orden: 5 },
    ],
  },
  {
    numero: "15", nombre: "El Tejar – Mijitayo", origen: "El Tejar",
    destino: "Mijitayo", tarifa: 2800, colorHex: "993C1D",
    paradas: [
      { nombre: "El Tejar",                 latitud: 1.2450, longitud: -77.2900, orden: 1 },
      { nombre: "Cll 20 con Cra 27",        latitud: 1.2350, longitud: -77.2860, orden: 2 },
      { nombre: "Hospital Departamental",   latitud: 1.2250, longitud: -77.2840, orden: 3 },
      { nombre: "Universidad Nariño",       latitud: 1.2150, longitud: -77.2810, orden: 4 },
      { nombre: "Mijitayo",                 latitud: 1.2050, longitud: -77.2770, orden: 5 },
    ],
  },
];

async function seed() {
  console.log("🌱 Iniciando seed de Easy Buss...");

  // Usuarios de prueba
  const hash = (p) => bcrypt.hash(p, 12);
  await prisma.usuario.upsert({
    where: { correo: "admin@easybuss.com" },
    update: {},
    create: { nombre: "Administrador Easy Buss", correo: "admin@easybuss.com",
      password: await hash("Admin123"), rol: "ADMINISTRADOR" },
  });
  await prisma.usuario.upsert({
    where: { correo: "usuario@easybuss.com" },
    update: {},
    create: { nombre: "Carlos Andrade", correo: "usuario@easybuss.com",
      password: await hash("Usuario123"), rol: "PASAJERO" },
  });
  await prisma.usuario.upsert({
    where: { correo: "test@easybuss.com" },
    update: {},
    create: { nombre: "María Ruiz", correo: "test@easybuss.com",
      password: await hash("Test123"), rol: "PASAJERO" },
  });
  console.log("✅ Usuarios creados");

  // Rutas y paradas
  for (const r of rutasData) {
    const { paradas, ...rutaData } = r;
    const ruta = await prisma.ruta.upsert({
      where: { numero: r.numero },
      update: rutaData,
      create: rutaData,
    });
    await prisma.parada.deleteMany({ where: { rutaId: ruta.id } });
    await prisma.parada.createMany({
      data: paradas.map((p) => ({ ...p, rutaId: ruta.id })),
    });
    console.log(`✅ Ruta ${r.numero} creada con ${paradas.length} paradas`);
  }

  // Viajes históricos simulados para entrenar la IA
  const usuarios = await prisma.usuario.findMany({ where: { rol: "PASAJERO" } });
  const rutas = await prisma.ruta.findMany();
  const viajes = [];
  for (let i = 0; i < 500; i++) {
    viajes.push({
      usuarioId: usuarios[Math.floor(Math.random() * usuarios.length)].id,
      rutaId: rutas[Math.floor(Math.random() * rutas.length)].id,
      calificacion: Math.floor(Math.random() * 5) + 1,
      fechaHora: new Date(Date.now() - Math.random() * 30 * 24 * 60 * 60 * 1000),
    });
  }
  await prisma.viaje.createMany({ data: viajes });
  console.log("✅ 500 viajes históricos generados");
  console.log("🚌 Seed completado exitosamente");
}

seed()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(() => prisma.$disconnect());
