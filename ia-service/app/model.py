# Modelo de recomendación de rutas — Easy Buss
import numpy as np
import pandas as pd
import joblib
import os
import math
from sklearn.ensemble import RandomForestClassifier
from sklearn.neighbors import KNeighborsClassifier
from sklearn.preprocessing import StandardScaler
from sklearn.pipeline import Pipeline

MODEL_PATH = "data/modelo_easybuss.pkl"

# Datos de rutas de Pasto (estáticos para MVP)
RUTAS = [
    {"id": 1, "numero": "3",  "nombre": "Centro – Lorenzo",
     "lat_origen": 1.2009, "lng_origen": -77.28,
     "lat_destino": 1.24,  "lng_destino": -77.286},
    {"id": 2, "numero": "7",  "nombre": "Bombona – La Rosa",
     "lat_origen": 1.195,  "lng_origen": -77.275,
     "lat_destino": 1.235, "lng_destino": -77.287},
    {"id": 3, "numero": "12", "nombre": "Torobajo – Centro",
     "lat_origen": 1.19,   "lng_origen": -77.27,
     "lat_destino": 1.22,  "lng_destino": -77.283},
    {"id": 4, "numero": "15", "nombre": "El Tejar – Mijitayo",
     "lat_origen": 1.245,  "lng_origen": -77.29,
     "lat_destino": 1.205, "lng_destino": -77.277},
]

def haversine(lat1, lon1, lat2, lon2):
    R = 6371000
    phi1, phi2 = math.radians(lat1), math.radians(lat2)
    dphi = math.radians(lat2 - lat1)
    dlambda = math.radians(lon2 - lon1)
    a = math.sin(dphi/2)**2 + math.cos(phi1)*math.cos(phi2)*math.sin(dlambda/2)**2
    return R * 2 * math.atan2(math.sqrt(a), math.sqrt(1-a))

def generar_datos_entrenamiento(n=1000):
    """Genera datos sintéticos para entrenar el modelo"""
    np.random.seed(42)
    X, y = [], []
    for _ in range(n):
        ruta = np.random.choice(RUTAS)
        noise = 0.005
        orig_lat = ruta["lat_origen"] + np.random.uniform(-noise, noise)
        orig_lng = ruta["lng_origen"] + np.random.uniform(-noise, noise)
        dest_lat = ruta["lat_destino"] + np.random.uniform(-noise, noise)
        dest_lng = ruta["lng_destino"] + np.random.uniform(-noise, noise)
        hora = np.random.randint(5, 23)
        dist_origen  = haversine(orig_lat, orig_lng, ruta["lat_origen"], ruta["lng_origen"])
        dist_destino = haversine(dest_lat, dest_lng, ruta["lat_destino"], ruta["lng_destino"])
        X.append([orig_lat, orig_lng, dest_lat, dest_lng, hora,
                  dist_origen, dist_destino])
        y.append(ruta["id"])
    return np.array(X), np.array(y)

def entrenar_modelo():
    os.makedirs("data", exist_ok=True)
    X, y = generar_datos_entrenamiento(1000)
    pipeline = Pipeline([
        ("scaler", StandardScaler()),
        ("clf", RandomForestClassifier(n_estimators=100, random_state=42)),
    ])
    pipeline.fit(X, y)
    joblib.dump(pipeline, MODEL_PATH)
    return f"Modelo entrenado con {len(X)} muestras y guardado en {MODEL_PATH}"

def cargar_modelo():
    if not os.path.exists(MODEL_PATH):
        print("Modelo no encontrado. Entrenando...")
        entrenar_modelo()
    return joblib.load(MODEL_PATH)

def recomendar_rutas(orig_lat, orig_lng, dest_lat, dest_lng, hora=12):
    modelo = cargar_modelo()
    scores = []
    for ruta in RUTAS:
        dist_origen  = haversine(orig_lat, orig_lng, ruta["lat_origen"], ruta["lng_origen"])
        dist_destino = haversine(dest_lat, dest_lng, ruta["lat_destino"], ruta["lng_destino"])
        features = np.array([[orig_lat, orig_lng, dest_lat, dest_lng,
                               hora, dist_origen, dist_destino]])
        proba = modelo.predict_proba(features)[0]
        clases = modelo.classes_
        idx = np.where(clases == ruta["id"])[0]
        confianza = float(proba[idx[0]]) if len(idx) > 0 else 0.0
        # Penalizar rutas muy lejanas del origen/destino
        penalizacion = min(dist_origen + dist_destino, 5000) / 5000
        score_final = confianza * (1 - penalizacion * 0.3)
        scores.append({
            "ruta_id": ruta["id"],
            "numero": ruta["numero"],
            "nombre": ruta["nombre"],
            "confianza": round(score_final, 3),
            "tiempo_estimado": max(5, int(dist_origen / 200) + 5),  # aprox en min
        })
    scores.sort(key=lambda x: x["confianza"], reverse=True)
    return scores[:3]

# Entrenar al iniciar si no existe modelo
if not os.path.exists(MODEL_PATH):
    print("🤖 Entrenando modelo IA por primera vez...")
    entrenar_modelo()
    print("✅ Modelo listo")
