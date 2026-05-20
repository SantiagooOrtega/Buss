# 🚌 Easy Buss — App de Rutas de Bus · Pasto, Nariño

App móvil multiplataforma para consultar rutas de transporte público en Pasto, Nariño,
con mapa interactivo, geolocalización, recomendaciones con IA y notificaciones push.

---

## Equipo de desarrollo

| Rol | Nombre |
|---|---|
| Scrum Master | Miguel Pantoja |
| Ing. Requisitos | Juan Camilo Rosero |
| Ing. Calidad | Santiago Ortega |
| Ing. Software | Johan Mosquera |

---

## Arquitectura

```
easybuss/
├── backend/          Node.js + Express + PostgreSQL + Redis
├── mobile/           React Native + Expo (Android & iOS)
├── frontend-web/     React.js (Panel de administración)
├── ia-service/       Python + FastAPI + scikit-learn
└── docker-compose.yml
```

---

## Requisitos previos

- Node.js 20+
- Python 3.11+
- Docker & Docker Compose
- Expo CLI (`npm install -g expo-cli`)
- Una API Key de Google Maps

---

## Instalación rápida con Docker

```bash
# 1. Clonar el repositorio
git clone https://github.com/tu-usuario/easybuss.git
cd easybuss

# 2. Crear archivo de variables de entorno
cp .env.example .env
# Editar .env con tus credenciales

# 3. Levantar todos los servicios
docker compose up -d

# 4. Correr el seed de datos
docker exec easybuss_backend npm run seed

# 5. Acceder a los servicios
# Panel Admin:  http://localhost:80
# API Backend:  http://localhost:3000
# Docs IA:      http://localhost:8000/docs
```

---

## Instalación manual (desarrollo)

### Backend

```bash
cd backend
npm install
cp ../.env.example .env     # completar variables
npx prisma migrate dev
npx prisma generate
node src/utils/seed.js       # cargar datos iniciales
npm run dev                  # inicia en puerto 3000
```

### Microservicio IA

```bash
cd ia-service
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
# Documentación: http://localhost:8000/docs
```

### App Móvil

```bash
cd mobile
npm install
# Crear archivo .env con:
# EXPO_PUBLIC_API_URL=http://TU_IP_LOCAL:3000/api
# EXPO_PUBLIC_MAPS_KEY=TU_GOOGLE_MAPS_KEY
npx expo start
# Escanear QR con la app Expo Go en tu celular
```

### Panel Admin Web

```bash
cd frontend-web
npm install
# Crear .env con: REACT_APP_API_URL=http://localhost:3000/api
npm start    # abre en http://localhost:3001
```

---

## Credenciales de prueba

| Rol | Correo | Contraseña |
|---|---|---|
| Administrador | admin@easybuss.com | Admin123 |
| Pasajero | usuario@easybuss.com | Usuario123 |
| Pasajero 2 | test@easybuss.com | Test123 |

---

## Endpoints principales de la API

| Método | Endpoint | Descripción |
|---|---|---|
| POST | /api/auth/login | Iniciar sesión |
| POST | /api/auth/register | Registrarse |
| GET | /api/rutas | Listar rutas activas |
| GET | /api/rutas/cercanas?lat=&lng= | Rutas cercanas por GPS |
| GET | /api/rutas/:id | Detalle de ruta |
| POST | /api/recommend | Recomendación IA |
| GET | /api/favoritas | Mis favoritas |
| POST | /api/viajes | Registrar viaje |
| GET | /api/perfil | Mi perfil |
| GET | /api/admin/dashboard | Dashboard admin |
| POST | /api/admin/rutas | Crear ruta (admin) |

---

## Pruebas

```bash
# Backend - pruebas unitarias + cobertura
cd backend
npm test

# Verificar cobertura (meta: >= 80%)
npm test -- --coverage
```

---

## Rutas de Pasto incluidas

| # | Ruta | Origen → Destino | Paradas |
|---|---|---|---|
| 3 | Centro – Lorenzo | Terminal Pasto → Lorenzo | 6 |
| 7 | Bombona – La Rosa | Bombona → La Rosa | 5 |
| 12 | Torobajo – Centro | Torobajo → Centro | 5 |
| 15 | El Tejar – Mijitayo | El Tejar → Mijitayo | 5 |

---

## Stack tecnológico

| Capa | Tecnología |
|---|---|
| App móvil | React Native + Expo |
| Backend | Node.js + Express.js |
| Base de datos | PostgreSQL + Prisma ORM |
| Caché | Redis |
| IA | Python + FastAPI + scikit-learn |
| Admin web | React.js + Tailwind-inspired CSS |
| DevOps | Docker + GitHub Actions |
| Seguridad | JWT + Helmet + OWASP ZAP |
| Mapas | Google Maps API |
| Notificaciones | Firebase Cloud Messaging |

---

## Licencia

MIT — Proyecto académico · Calidad de Software · 2025
