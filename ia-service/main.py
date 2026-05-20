# Easy Buss — Microservicio IA con FastAPI
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from app.model import recomendar_rutas, entrenar_modelo
import uvicorn
import os

app = FastAPI(
    title="Easy Buss IA Service",
    description="Microservicio de recomendación de rutas con Machine Learning",
    version="1.0.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

class RecomendacionRequest(BaseModel):
    origen_lat: float
    origen_lng: float
    destino_lat: float
    destino_lng: float
    hora: int = 12  # hora del día 0-23

class RutaRecomendada(BaseModel):
    ruta_id: int
    numero: str
    nombre: str
    confianza: float
    tiempo_estimado: int

@app.get("/health")
def health():
    return {"status": "ok", "servicio": "Easy Buss IA", "version": "1.0.0"}

@app.post("/recommend", response_model=list[RutaRecomendada])
def recommend(req: RecomendacionRequest):
    try:
        resultados = recomendar_rutas(
            req.origen_lat, req.origen_lng,
            req.destino_lat, req.destino_lng,
            req.hora
        )
        if not resultados:
            raise HTTPException(status_code=404, detail="No se encontraron rutas para ese trayecto")
        return resultados
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error del modelo IA: {str(e)}")

@app.post("/train")
def train():
    """Reentrenar el modelo con datos actualizados de la BD"""
    resultado = entrenar_modelo()
    return {"success": True, "message": resultado}

if __name__ == "__main__":
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
