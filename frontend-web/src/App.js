/* Easy Buss — Panel de Administración Web */
import React, { useState, useEffect, useCallback, useRef } from "react";
import axios from "axios";
import { MapContainer, TileLayer, Polyline, CircleMarker, Popup, useMap, useMapEvents } from "react-leaflet";
import "leaflet/dist/leaflet.css";

const API = process.env.REACT_APP_API_URL || "http://localhost:3000/api";
const C = {
  primary:"#1D9E75", dark:"#0F6E56", light:"#E1F5EE", pale:"#C8EDE1",
  white:"#FFFFFF", bg:"#F4FAF8", text:"#1A1A1A", gray:"#5F5E5A",
  border:"#E0E0E0", error:"#C0392B", warning:"#E67E22", info:"#2980B9",
};

const PASTO_CENTER = [1.2136, -77.2811];

function api(token) {
  return axios.create({
    baseURL: API,
    headers: { Authorization: `Bearer ${token}` },
  });
}

/* ── OSRM routing — calles reales ────────────────── */
async function getRouteByRoad(waypoints) {
  if (waypoints.length < 2) return waypoints;
  const coords = waypoints.map(w => `${w[1]},${w[0]}`).join(";");
  try {
    const res = await fetch(
      `https://router.project-osrm.org/route/v1/driving/${coords}?overview=full&geometries=geojson`
    );
    const data = await res.json();
    if (data.code === "Ok" && data.routes[0]) {
      return data.routes[0].geometry.coordinates.map(c => [c[1], c[0]]);
    }
  } catch (e) { console.warn("OSRM error, usando linea recta:", e); }
  return waypoints;
}

/* ── Click handler para agregar paradas ─────────── */
function MapClickHandler({ onMapClick, active }) {
  useMapEvents({
    click(e) { if (active) onMapClick(e.latlng); },
  });
  return null;
}

/* ── FlyTo helper ────────────────────────────────── */
function FlyToRuta({ coords }) {
  const map = useMap();
  const prevRef = useRef(null);
  useEffect(() => {
    if (coords && coords.length > 0) {
      const key = JSON.stringify(coords[0]);
      if (prevRef.current !== key) {
        prevRef.current = key;
        map.flyToBounds(coords, { padding:[50,50], maxZoom:16, duration:1.2 });
      }
    }
  }, [coords, map]);
  return null;
}

/* ── Mapa de Rutas ───────────────────────────────── */
function MapaRutas({ token }) {
  const [rutas, setRutas]             = useState([]);
  const [rutaActiva, setRutaActiva]   = useState(null);
  const [flyCoords, setFlyCoords]     = useState(null);
  const [loading, setLoading]         = useState(true);
  const [panelRuta, setPanelRuta]     = useState(null);
  const [routeLines, setRouteLines]   = useState({});
  const [loadingRoutes, setLoadingRoutes] = useState(false);
  const [modoCrear, setModoCrear]       = useState(false);
  const [newRuta, setNewRuta]           = useState({ numero:"", nombre:"", origen:"", destino:"", tarifa:"2800", colorHex:"1D9E75", descripcion:"" });
  const [newParadas, setNewParadas]     = useState([]);
  const [paradaNombre, setParadaNombre] = useState("");
  const [pendingLatLng, setPendingLatLng] = useState(null);
  const [saving, setSaving]             = useState(false);
  const [msg, setMsg]                   = useState("");
  const [previewLine, setPreviewLine]   = useState([]);

  const load = useCallback(() => {
    api(token).get("/admin/rutas")
      .then(r => { setRutas(r.data.data); setLoading(false); })
      .catch(e => { console.error(e); setLoading(false); });
  }, [token]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    if (rutas.length === 0) return;
    setLoadingRoutes(true);
    Promise.all(rutas.map(async ruta => {
      const paradas = ruta.paradas || [];
      if (paradas.length < 2) return { id:ruta.id, line:paradas.map(p=>[p.latitud,p.longitud]) };
      const line = await getRouteByRoad(paradas.map(p=>[p.latitud,p.longitud]));
      return { id:ruta.id, line };
    })).then(results => {
      const map = {};
      results.forEach(r => { map[r.id] = r.line; });
      setRouteLines(map);
      setLoadingRoutes(false);
    });
  }, [rutas]);

  useEffect(() => {
    if (newParadas.length < 2) { setPreviewLine(newParadas.map(p=>[p.latitud,p.longitud])); return; }
    getRouteByRoad(newParadas.map(p=>[p.latitud,p.longitud])).then(setPreviewLine);
  }, [newParadas]);

  const seleccionarRuta = (ruta) => {
    if (rutaActiva === ruta.id) {
      setRutaActiva(null); setFlyCoords(null); setPanelRuta(null);
    } else {
      setRutaActiva(ruta.id); setPanelRuta(ruta);
      const line = routeLines[ruta.id] || (ruta.paradas||[]).map(p=>[p.latitud,p.longitud]);
      if (line.length > 0) setFlyCoords(line);
    }
  };

  const handleMapClick = (latlng) => { setPendingLatLng(latlng); };

  const confirmarParada = () => {
    if (!pendingLatLng || !paradaNombre.trim()) return;
    setNewParadas(p => [...p, { nombre:paradaNombre.trim(), latitud:pendingLatLng.lat, longitud:pendingLatLng.lng, orden:p.length+1 }]);
    setParadaNombre(""); setPendingLatLng(null);
  };

  const removeParada = (i) => {
    setNewParadas(p => p.filter((_,idx)=>idx!==i).map((x,idx)=>({...x,orden:idx+1})));
  };

  const crearRuta = async (e) => {
    e.preventDefault();
    if (newParadas.length < 2) { setMsg("Agrega al menos 2 paradas en el mapa"); return; }
    setSaving(true);
    try {
      const { data } = await api(token).post("/admin/rutas", newRuta);
      const rutaId = data.data.id;
      for (const p of newParadas) {
        await api(token).post("/paradas", { ...p, rutaId });
      }
      setMsg("Ruta creada correctamente");
      setModoCrear(false); setNewParadas([]); setPreviewLine([]);
      setNewRuta({ numero:"", nombre:"", origen:"", destino:"", tarifa:"2800", colorHex:"1D9E75", descripcion:"" });
      load();
    } catch(err) { setMsg(err.response?.data?.error || "Error al crear ruta"); }
    finally { setSaving(false); setTimeout(()=>setMsg(""), 4000); }
  };

  const cancelarCrear = () => {
    setModoCrear(false); setNewParadas([]); setPreviewLine([]);
    setPendingLatLng(null); setParadaNombre("");
    setNewRuta({ numero:"", nombre:"", origen:"", destino:"", tarifa:"2800", colorHex:"1D9E75", descripcion:"" });
  };

  const estadoColor = { ACTIVA:C.primary, DEMORADA:C.warning, SUSPENDIDA:C.error, INACTIVA:C.gray };
  const rutasFiltradas = rutaActiva ? rutas.filter(r=>r.id===rutaActiva) : rutas;
  const previewColor = "#" + (newRuta.colorHex||"1D9E75");

  if (loading) return <Spinner />;

  return (
    <div>
      <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:12 }}>
        <h2 style={{ ...s.pageTitle, marginBottom:0 }}>Mapa de Rutas - Pasto, Narino</h2>
        {!modoCrear
          ? <button style={s.btnPrimary} onClick={()=>setModoCrear(true)}>+ Nueva ruta</button>
          : <div style={{ display:"flex", gap:8, alignItems:"center" }}>
              <span style={{ fontSize:13, color:C.warning, fontWeight:"600" }}>
                Clic en el mapa para agregar paradas
              </span>
              <button style={{ ...s.btnOutline, padding:"8px 14px", fontSize:13 }} onClick={cancelarCrear}>
                Cancelar
              </button>
            </div>
        }
      </div>

      {msg && <div style={s.msgBox}>{msg}</div>}
      {loadingRoutes && <div style={{ fontSize:12, color:C.gray, marginBottom:8 }}>Calculando rutas por calles...</div>}

      {!modoCrear && (
        <div style={{ display:"flex", gap:8, flexWrap:"wrap", marginBottom:12 }}>
          <button style={{ ...s.chipBtn, ...(rutaActiva===null ? s.chipBtnActive : {}) }}
            onClick={()=>{ setRutaActiva(null); setFlyCoords(null); setPanelRuta(null); }}>
            Todas
          </button>
          {rutas.map(r => (
            <button key={r.id}
              style={{ ...s.chipBtn,
                background: rutaActiva===r.id ? "#"+r.colorHex : C.white,
                color: rutaActiva===r.id ? C.white : "#"+r.colorHex,
                border:"2px solid #"+r.colorHex }}
              onClick={()=>seleccionarRuta(r)}>
              R{r.numero} - {r.nombre}
            </button>
          ))}
        </div>
      )}

      <div style={{ display:"flex", gap:16 }}>
        <div style={{ flex:1, borderRadius:12, overflow:"hidden",
          border: modoCrear ? "2px solid "+C.warning : "1px solid "+C.border,
          boxShadow:"0 2px 8px rgba(0,0,0,0.08)", position:"relative" }}>
          {modoCrear && (
            <div style={{ position:"absolute", top:10, left:"50%", transform:"translateX(-50%)",
              zIndex:1000, background:C.warning, color:C.white, padding:"6px 16px",
              borderRadius:20, fontSize:12, fontWeight:"600", pointerEvents:"none" }}>
              Modo edicion - clic para agregar paradas
            </div>
          )}
          <MapContainer center={PASTO_CENTER} zoom={14}
            style={{ height: modoCrear ? "600px" : "540px", width:"100%" }}
            scrollWheelZoom={true} zoomControl={true}>
            <TileLayer
              attribution="OpenStreetMap contributors"
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />
            {flyCoords && <FlyToRuta coords={flyCoords} />}
            <MapClickHandler active={modoCrear} onMapClick={handleMapClick} />

            {!modoCrear && rutasFiltradas.map(ruta => {
              const paradas = ruta.paradas || [];
              if (paradas.length < 1) return null;
              const line  = routeLines[ruta.id] || paradas.map(p=>[p.latitud,p.longitud]);
              const color = "#"+ruta.colorHex;
              const isSel = rutaActiva === ruta.id;
              return (
                <React.Fragment key={ruta.id}>
                  {line.length >= 2 && (
                    <Polyline positions={line}
                      pathOptions={{ color, weight:isSel?7:4, opacity:isSel?1:0.75,
                        dashArray: ruta.estado==="DEMORADA"?"10,7":ruta.estado==="SUSPENDIDA"?"5,5":null,
                        lineCap:"round", lineJoin:"round" }} />
                  )}
                  {paradas.map((p,i) => (
                    <CircleMarker key={p.id} center={[p.latitud,p.longitud]}
                      radius={i===0||i===paradas.length-1?10:6}
                      pathOptions={{ color:C.white, fillColor:color, fillOpacity:1, weight:isSel?3:2 }}>
                      <Popup>
                        <div style={{ minWidth:190 }}>
                          <p style={{ fontWeight:"700", color, marginBottom:6, fontSize:14 }}>
                            R{ruta.numero} - {ruta.nombre}
                          </p>
                          <p style={{ fontSize:13, marginBottom:3 }}>
                            {i===0?"Origen":i===paradas.length-1?"Destino":"Parada "+p.orden}
                          </p>
                          <p style={{ fontSize:13, fontWeight:"600", marginBottom:4 }}>{p.nombre}</p>
                          <p style={{ fontSize:11, color:C.gray, marginBottom:6 }}>
                            {p.latitud.toFixed(5)}, {p.longitud.toFixed(5)}
                          </p>
                          <span style={{ ...s.badge, background:estadoColor[ruta.estado]+"20", color:estadoColor[ruta.estado] }}>
                            {ruta.estado}
                          </span>
                          <p style={{ fontSize:11, color:C.gray, marginTop:4 }}>
                            Tarifa: ${ruta.tarifa && ruta.tarifa.toLocaleString("es-CO")}
                          </p>
                        </div>
                      </Popup>
                    </CircleMarker>
                  ))}
                </React.Fragment>
              );
            })}

            {modoCrear && (
              <React.Fragment>
                {previewLine.length >= 2 && (
                  <Polyline positions={previewLine}
                    pathOptions={{ color:previewColor, weight:5, opacity:0.85, dashArray:"8,5", lineCap:"round" }} />
                )}
                {newParadas.map((p,i) => (
                  <CircleMarker key={i} center={[p.latitud,p.longitud]}
                    radius={i===0||i===newParadas.length-1?11:8}
                    pathOptions={{ color:C.white, fillColor:previewColor, fillOpacity:1, weight:3 }}>
                    <Popup>
                      <div>
                        <p style={{ fontWeight:"700", marginBottom:4 }}>
                          {i===0?"Origen":i===newParadas.length-1?"Destino":"Parada "+p.orden}
                        </p>
                        <p style={{ fontSize:13 }}>{p.nombre}</p>
                        <button style={{ marginTop:6, fontSize:11, color:C.error, background:"none", padding:0 }}
                          onClick={()=>removeParada(i)}>Eliminar</button>
                      </div>
                    </Popup>
                  </CircleMarker>
                ))}
                {pendingLatLng && (
                  <CircleMarker center={[pendingLatLng.lat,pendingLatLng.lng]}
                    radius={10}
                    pathOptions={{ color:C.warning, fillColor:"#FFF", fillOpacity:0.9, weight:3, dashArray:"4,3" }} />
                )}
              </React.Fragment>
            )}
          </MapContainer>
        </div>

        {!modoCrear && panelRuta && (
          <div style={{ width:260, background:C.white, borderRadius:12,
            border:"1px solid "+C.border, padding:16,
            boxShadow:"0 2px 8px rgba(0,0,0,0.08)", overflowY:"auto", maxHeight:540 }}>
            <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:12 }}>
              <h3 style={{ fontSize:15, fontWeight:"700", color:C.dark }}>Detalle</h3>
              <button style={{ background:"none", fontSize:18, color:C.gray }}
                onClick={()=>{ setPanelRuta(null); setRutaActiva(null); setFlyCoords(null); }}>X</button>
            </div>
            <div style={{ display:"flex", alignItems:"center", gap:8, marginBottom:10 }}>
              <div style={{ width:14, height:14, borderRadius:"50%", background:"#"+panelRuta.colorHex }} />
              <span style={{ fontWeight:"700", fontSize:16, color:"#"+panelRuta.colorHex }}>R{panelRuta.numero}</span>
              <span style={{ ...s.badge, background:estadoColor[panelRuta.estado]+"20", color:estadoColor[panelRuta.estado] }}>
                {panelRuta.estado}
              </span>
            </div>
            <p style={{ fontSize:14, fontWeight:"600", marginBottom:4 }}>{panelRuta.nombre}</p>
            <p style={{ fontSize:12, color:C.gray, marginBottom:2 }}>{panelRuta.origen}</p>
            <p style={{ fontSize:12, color:C.gray, marginBottom:8 }}>{panelRuta.destino}</p>
            <p style={{ fontSize:12, color:C.gray, marginBottom:12 }}>
              Tarifa: <strong>${panelRuta.tarifa && panelRuta.tarifa.toLocaleString("es-CO")}</strong>
            </p>
            <p style={{ fontSize:12, fontWeight:"600", color:C.dark, marginBottom:8 }}>
              Paradas ({panelRuta.paradas && panelRuta.paradas.length || 0})
            </p>
            {(panelRuta.paradas||[]).map((p,i) => (
              <div key={p.id} style={{ display:"flex", gap:8, alignItems:"flex-start",
                marginBottom:8, paddingBottom:8,
                borderBottom: i<panelRuta.paradas.length-1?"1px solid "+C.border:"none" }}>
                <div style={{ width:22, height:22, borderRadius:"50%", flexShrink:0,
                  background:"#"+panelRuta.colorHex, color:C.white,
                  display:"flex", alignItems:"center", justifyContent:"center",
                  fontSize:10, fontWeight:"700" }}>{p.orden}</div>
                <div>
                  <p style={{ fontSize:12, fontWeight:"600" }}>{p.nombre}</p>
                  <p style={{ fontSize:10, color:C.gray }}>{p.latitud.toFixed(4)}, {p.longitud.toFixed(4)}</p>
                </div>
              </div>
            ))}
          </div>
        )}

        {modoCrear && (
          <div style={{ width:300, background:C.white, borderRadius:12,
            border:"2px solid "+C.warning, padding:16,
            boxShadow:"0 2px 8px rgba(0,0,0,0.08)", overflowY:"auto", maxHeight:600 }}>
            <h3 style={{ fontSize:15, fontWeight:"700", color:C.dark, marginBottom:14 }}>Nueva Ruta</h3>
            <form onSubmit={crearRuta}>
              {[
                { k:"numero",  l:"Numero",    ph:"3" },
                { k:"nombre",  l:"Nombre",    ph:"Centro - Lorenzo" },
                { k:"origen",  l:"Origen",    ph:"Terminal Pasto" },
                { k:"destino", l:"Destino",   ph:"Lorenzo" },
                { k:"tarifa",  l:"Tarifa",    ph:"2800" },
              ].map(f => (
                <div key={f.k} style={{ marginBottom:10 }}>
                  <label style={s.label}>{f.l}</label>
                  <input style={s.input} value={newRuta[f.k]}
                    onChange={e=>setNewRuta(r=>({...r,[f.k]:e.target.value}))}
                    placeholder={f.ph} required />
                </div>
              ))}
              <div style={{ marginBottom:12 }}>
                <label style={s.label}>Color (hex)</label>
                <div style={{ display:"flex", gap:8, alignItems:"center" }}>
                  <div style={{ width:28, height:28, borderRadius:6, background:previewColor, border:"1px solid "+C.border, flexShrink:0 }} />
                  <input style={s.input} value={newRuta.colorHex}
                    onChange={e=>setNewRuta(r=>({...r,colorHex:e.target.value}))}
                    placeholder="1D9E75" />
                </div>
              </div>

              <div style={{ marginBottom:10 }}>
                <p style={{ fontSize:12, fontWeight:"600", color:C.dark, marginBottom:6 }}>
                  Paradas ({newParadas.length}) - haz clic en el mapa
                </p>
                {newParadas.length===0 && (
                  <p style={{ fontSize:11, color:C.gray, fontStyle:"italic" }}>
                    Haz clic en el mapa para agregar paradas.
                  </p>
                )}
                {newParadas.map((p,i) => (
                  <div key={i} style={{ display:"flex", alignItems:"center", gap:6,
                    marginBottom:4, padding:"4px 8px", background:C.bg, borderRadius:6 }}>
                    <div style={{ width:18, height:18, borderRadius:"50%", flexShrink:0,
                      background:previewColor, color:C.white,
                      display:"flex", alignItems:"center", justifyContent:"center",
                      fontSize:9, fontWeight:"700" }}>{p.orden}</div>
                    <span style={{ fontSize:12, flex:1 }}>{p.nombre}</span>
                    <button type="button" style={{ background:"none", color:C.error, fontSize:14 }}
                      onClick={()=>removeParada(i)}>X</button>
                  </div>
                ))}
              </div>

              {pendingLatLng && (
                <div style={{ background:"#FFF8E1", border:"1px solid "+C.warning,
                  borderRadius:8, padding:10, marginBottom:10 }}>
                  <p style={{ fontSize:12, fontWeight:"600", marginBottom:6 }}>
                    {pendingLatLng.lat.toFixed(4)}, {pendingLatLng.lng.toFixed(4)}
                  </p>
                  <input style={{ ...s.input, marginBottom:6 }}
                    value={paradaNombre}
                    onChange={e=>setParadaNombre(e.target.value)}
                    placeholder="Nombre de la parada"
                    autoFocus
                    onKeyDown={e=>e.key==="Enter"&&(e.preventDefault(),confirmarParada())}
                  />
                  <div style={{ display:"flex", gap:6 }}>
                    <button type="button" style={{ ...s.btnPrimary, padding:"7px 12px", fontSize:12 }}
                      onClick={confirmarParada} disabled={!paradaNombre.trim()}>Confirmar</button>
                    <button type="button" style={{ ...s.btnOutline, padding:"7px 12px", fontSize:12 }}
                      onClick={()=>{ setPendingLatLng(null); setParadaNombre(""); }}>Cancelar</button>
                  </div>
                </div>
              )}

              <button type="submit" style={{ ...s.btnPrimary, width:"100%", marginTop:4 }} disabled={saving}>
                {saving?"Guardando...":"Crear ruta"}
              </button>
            </form>
          </div>
        )}
      </div>

      {!modoCrear && (
        <div style={{ ...s.card, marginTop:16 }}>
          <h3 style={s.cardTitle}>Leyenda</h3>
          <div style={{ display:"flex", gap:20, flexWrap:"wrap", alignItems:"center" }}>
            {rutas.map(r => (
              <div key={r.id} style={{ display:"flex", alignItems:"center", gap:6 }}>
                <div style={{ width:28, height:4, borderRadius:2, background:"#"+r.colorHex }} />
                <span style={{ fontSize:12 }}>R{r.numero} - {r.nombre}</span>
                <span style={{ ...s.badge, fontSize:10, background:estadoColor[r.estado]+"20", color:estadoColor[r.estado] }}>
                  {r.estado}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}


/* ── Gestión Rutas ───────────────────────────────── */
function RutasManager({ token }) {
  const [rutas, setRutas]     = useState([]);
  const [form, setForm]       = useState({ numero:"", nombre:"", origen:"", destino:"", tarifa:"2800", colorHex:"1D9E75", estado:"ACTIVA" });
  const [editing, setEditing] = useState(null);
  const [msg, setMsg]         = useState("");

  const load = useCallback(() => {
    api(token).get("/admin/rutas").then(r => setRutas(r.data.data)).catch(console.error);
  }, [token]);
  useEffect(() => { load(); }, [load]);

  const setF = (k,v) => setForm(f => ({...f,[k]:v}));

  const save = async (e) => {
    e.preventDefault();
    try {
      if (editing) {
        await api(token).put(`/admin/rutas/${editing}`, form);
        setMsg("✅ Ruta actualizada");
      } else {
        await api(token).post("/admin/rutas", form);
        setMsg("✅ Ruta creada");
      }
      setForm({ numero:"", nombre:"", origen:"", destino:"", tarifa:"2800", colorHex:"1D9E75", estado:"ACTIVA" });
      setEditing(null); load();
    } catch(err) { setMsg("❌ " + (err.response?.data?.error || "Error")); }
    setTimeout(() => setMsg(""), 3000);
  };

  const deactivate = async (id) => {
    if (!window.confirm("¿Desactivar esta ruta?")) return;
    await api(token).delete(`/admin/rutas/${id}`);
    setMsg("✅ Ruta desactivada"); load();
    setTimeout(() => setMsg(""), 2000);
  };

  const editRuta = (r) => {
    setEditing(r.id);
    setForm({ numero:r.numero, nombre:r.nombre, origen:r.origen, destino:r.destino,
      tarifa:String(r.tarifa), colorHex:r.colorHex, estado:r.estado });
    window.scrollTo({ top:0, behavior:"smooth" });
  };

  const ESTADOS = ["ACTIVA","DEMORADA","SUSPENDIDA","INACTIVA"];
  const estadoColor = { ACTIVA:C.primary, DEMORADA:C.warning, SUSPENDIDA:C.error, INACTIVA:C.gray };

  return (
    <div>
      <h2 style={s.pageTitle}>{editing ? "Editar ruta" : "Nueva ruta"}</h2>
      {msg && <div style={s.msgBox}>{msg}</div>}
      <div style={s.card}>
        <form onSubmit={save} style={s.formGrid}>
          {[
            { key:"numero",   label:"Número",      placeholder:"3" },
            { key:"nombre",   label:"Nombre",       placeholder:"Centro – Lorenzo" },
            { key:"origen",   label:"Origen",       placeholder:"Terminal Pasto" },
            { key:"destino",  label:"Destino",      placeholder:"Lorenzo" },
            { key:"tarifa",   label:"Tarifa",       placeholder:"2800" },
            { key:"colorHex", label:"Color (hex)",  placeholder:"1D9E75" },
          ].map(f => (
            <div key={f.key} style={{ display:"flex", flexDirection:"column", gap:4 }}>
              <label style={s.label}>{f.label}</label>
              <input style={s.input} value={form[f.key]}
                onChange={e=>setF(f.key, e.target.value)}
                placeholder={f.placeholder} required />
            </div>
          ))}
          {editing && (
            <div style={{ display:"flex", flexDirection:"column", gap:4 }}>
              <label style={s.label}>Estado</label>
              <select style={s.input} value={form.estado} onChange={e=>setF("estado", e.target.value)}>
                {ESTADOS.map(e => <option key={e} value={e}>{e}</option>)}
              </select>
            </div>
          )}
          <div style={{ display:"flex", gap:8, alignItems:"flex-end" }}>
            <button type="submit" style={s.btnPrimary}>
              {editing ? "💾 Guardar" : "➕ Crear ruta"}
            </button>
            {editing && (
              <button type="button" style={s.btnOutline}
                onClick={() => { setEditing(null); setForm({ numero:"",nombre:"",origen:"",destino:"",tarifa:"2800",colorHex:"1D9E75",estado:"ACTIVA" }); }}>
                Cancelar
              </button>
            )}
          </div>
        </form>
      </div>

      <h2 style={s.pageTitle}>Todas las rutas ({rutas.length})</h2>
      <div style={s.card}>
        <table style={s.table}>
          <thead><tr>
            {["#","Nombre","Origen → Destino","Paradas","Estado","Viajes","Acciones"].map(h => <th key={h} style={s.th}>{h}</th>)}
          </tr></thead>
          <tbody>
            {rutas.map((r,i) => (
              <tr key={r.id} style={{ background: i%2===0 ? C.bg : C.white }}>
                <td style={s.td}>
                  <span style={{ ...s.badge, background:`#${r.colorHex}20`, color:`#${r.colorHex}` }}>R{r.numero}</span>
                </td>
                <td style={s.td}>{r.nombre}</td>
                <td style={s.td}>{r.origen} → {r.destino}</td>
                <td style={s.td}>{r.paradas?.length || 0}</td>
                <td style={s.td}>
                  <span style={{ ...s.badge, background: estadoColor[r.estado]+"20", color: estadoColor[r.estado] }}>{r.estado}</span>
                </td>
                <td style={s.td}>{r._count?.viajes || 0}</td>
                <td style={s.td}>
                  <button style={s.btnSm} onClick={() => editRuta(r)}>✏️</button>
                  {r.estado !== "INACTIVA" && (
                    <button style={{ ...s.btnSm, color:C.error }} onClick={() => deactivate(r.id)}>🗑️</button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* ── Usuarios ────────────────────────────────────── */
function Usuarios({ token }) {
  const [usuarios, setUsuarios] = useState([]);
  const [msg, setMsg]           = useState("");
  const [showModal, setShowModal] = useState(false);
  const [form, setForm]         = useState({ nombre:"", correo:"", password:"", rol:"PASAJERO" });
  const [saving, setSaving]     = useState(false);
  const [busqueda, setBusqueda] = useState("");

  const load = useCallback(() => {
    api(token).get("/admin/usuarios").then(r => setUsuarios(r.data.data)).catch(console.error);
  }, [token]);
  useEffect(() => { load(); }, [load]);

  const flash = (m) => { setMsg(m); setTimeout(() => setMsg(""), 3000); };

  const crearUsuario = async (e) => {
    e.preventDefault(); setSaving(true);
    try {
      await api(token).post("/admin/usuarios", form);
      flash("✅ Usuario creado");
      setShowModal(false);
      setForm({ nombre:"", correo:"", password:"", rol:"PASAJERO" });
      load();
    } catch(err) { flash("❌ " + (err.response?.data?.error || "Error")); }
    finally { setSaving(false); }
  };

  const toggleBloqueo = async (u) => {
    const accion = u.bloqueado ? "desbloquear" : "bloquear";
    if (!window.confirm(`¿${accion.charAt(0).toUpperCase()+accion.slice(1)} a ${u.nombre}?`)) return;
    try {
      await api(token).put(`/admin/usuarios/${u.id}`, { bloqueado: !u.bloqueado });
      flash(`✅ Usuario ${accion}do`);
      load();
    } catch(err) { flash("❌ Error al actualizar usuario"); }
  };

  const eliminarUsuario = async (u) => {
    if (!window.confirm(`¿Eliminar permanentemente a ${u.nombre}? Esta acción no se puede deshacer.`)) return;
    try {
      await api(token).delete(`/admin/usuarios/${u.id}`);
      flash("✅ Usuario eliminado");
      load();
    } catch(err) { flash("❌ " + (err.response?.data?.error || "Error")); }
  };

  const filtrados = usuarios.filter(u =>
    u.nombre.toLowerCase().includes(busqueda.toLowerCase()) ||
    u.correo.toLowerCase().includes(busqueda.toLowerCase())
  );

  return (
    <div>
      <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:16 }}>
        <h2 style={{ ...s.pageTitle, marginBottom:0 }}>Usuarios ({usuarios.length})</h2>
        <button style={s.btnPrimary} onClick={() => setShowModal(true)}>➕ Nuevo usuario</button>
      </div>

      {msg && <div style={s.msgBox}>{msg}</div>}

      <div style={{ marginBottom:12 }}>
        <input style={{ ...s.input, maxWidth:320 }} value={busqueda}
          onChange={e => setBusqueda(e.target.value)}
          placeholder="🔍 Buscar por nombre o correo…" />
      </div>

      <div style={s.card}>
        <table style={s.table}>
          <thead><tr>
            {["Nombre","Correo","Rol","Estado","Viajes","Favoritas","Registro","Acciones"].map(h => <th key={h} style={s.th}>{h}</th>)}
          </tr></thead>
          <tbody>
            {filtrados.map((u,i) => (
              <tr key={u.id} style={{ background: i%2===0 ? C.bg : C.white,
                opacity: u.bloqueado ? 0.6 : 1 }}>
                <td style={s.td}>{u.nombre}</td>
                <td style={s.td}>{u.correo}</td>
                <td style={s.td}>
                  <span style={{ ...s.badge,
                    background: u.rol==="ADMINISTRADOR" ? C.light : "#EEE",
                    color: u.rol==="ADMINISTRADOR" ? C.dark : C.gray }}>
                    {u.rol}
                  </span>
                </td>
                <td style={s.td}>
                  <span style={{ ...s.badge,
                    background: u.bloqueado ? C.error+"20" : C.primary+"20",
                    color: u.bloqueado ? C.error : C.primary }}>
                    {u.bloqueado ? "🔒 Bloqueado" : "✅ Activo"}
                  </span>
                </td>
                <td style={s.td}>{u._count?.viajes||0}</td>
                <td style={s.td}>{u._count?.favoritas||0}</td>
                <td style={s.td}>{new Date(u.createdAt).toLocaleDateString("es-CO")}</td>
                <td style={s.td}>
                  <button style={{ ...s.btnSm, color: u.bloqueado ? C.primary : C.warning }}
                    title={u.bloqueado ? "Desbloquear" : "Bloquear"}
                    onClick={() => toggleBloqueo(u)}>
                    {u.bloqueado ? "🔓" : "🔒"}
                  </button>
                  <button style={{ ...s.btnSm, color:C.error }}
                    title="Eliminar usuario"
                    onClick={() => eliminarUsuario(u)}>🗑️</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Modal crear usuario */}
      {showModal && (
        <div style={s.modalOverlay}>
          <div style={s.modalBox}>
            <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:20 }}>
              <h3 style={{ fontSize:18, fontWeight:"700", color:C.dark }}>➕ Nuevo Usuario</h3>
              <button style={{ background:"none", fontSize:22, color:C.gray }}
                onClick={() => setShowModal(false)}>✕</button>
            </div>
            <form onSubmit={crearUsuario} style={{ display:"flex", flexDirection:"column", gap:12 }}>
              {[
                { k:"nombre",   l:"Nombre",      t:"text",     ph:"Juan Pérez" },
                { k:"correo",   l:"Correo",       t:"email",    ph:"juan@email.com" },
                { k:"password", l:"Contraseña",   t:"password", ph:"Mínimo 6 caracteres" },
              ].map(f => (
                <div key={f.k}>
                  <label style={s.label}>{f.l}</label>
                  <input style={s.input} type={f.t} value={form[f.k]}
                    onChange={e => setForm(x => ({...x,[f.k]:e.target.value}))}
                    placeholder={f.ph} required />
                </div>
              ))}
              <div>
                <label style={s.label}>Rol</label>
                <select style={s.input} value={form.rol}
                  onChange={e => setForm(x => ({...x, rol:e.target.value}))}>
                  <option value="PASAJERO">PASAJERO</option>
                  <option value="ADMINISTRADOR">ADMINISTRADOR</option>
                </select>
              </div>
              <div style={{ display:"flex", gap:10, marginTop:8 }}>
                <button type="submit" style={s.btnPrimary} disabled={saving}>
                  {saving ? "Creando…" : "Crear usuario"}
                </button>
                <button type="button" style={s.btnOutline} onClick={() => setShowModal(false)}>
                  Cancelar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

/* ── Quejas ──────────────────────────────────────── */
function Quejas({ token }) {
  const [quejas, setQuejas]   = useState([]);
  const [rutas, setRutas]     = useState([]);
  const [msg, setMsg]         = useState("");
  const [filtroEstado, setFiltroEstado] = useState("TODAS");
  const [showModal, setShowModal] = useState(false);
  const [form, setForm]       = useState({ rutaId:"", tipo:"OTRO", descripcion:"" });
  const [saving, setSaving]   = useState(false);

  const load = useCallback(() => {
    api(token).get("/admin/quejas").then(r => setQuejas(r.data.data)).catch(console.error);
    api(token).get("/admin/rutas").then(r => setRutas(r.data.data)).catch(console.error);
  }, [token]);
  useEffect(() => { load(); }, [load]);

  const flash = (m) => { setMsg(m); setTimeout(() => setMsg(""), 3000); };

  const cambiarEstado = async (id, estado) => {
    try {
      await api(token).put(`/admin/quejas/${id}`, { estado });
      flash("✅ Estado actualizado");
      load();
    } catch { flash("❌ Error al actualizar"); }
  };

  const enviarQueja = async (e) => {
    e.preventDefault(); setSaving(true);
    try {
      await api(token).post("/quejas", form);
      flash("✅ Queja enviada");
      setShowModal(false);
      setForm({ rutaId:"", tipo:"OTRO", descripcion:"" });
      load();
    } catch(err) { flash("❌ " + (err.response?.data?.error || "Error")); }
    finally { setSaving(false); }
  };

  const TIPOS = ["CONDUCTOR","VEHICULO","RETRASO","RUTA","OTRO"];
  const ESTADOS_QUEJA = ["PENDIENTE","EN_REVISION","RESUELTA"];
  const estadoQuejaColor = { PENDIENTE:C.warning, EN_REVISION:C.info, RESUELTA:C.primary };
  const tipoIcon = { CONDUCTOR:"👤", VEHICULO:"🚌", RETRASO:"⏰", RUTA:"🗺️", OTRO:"📝" };

  const filtradas = filtroEstado === "TODAS"
    ? quejas
    : quejas.filter(q => q.estado === filtroEstado);

  const conteo = ESTADOS_QUEJA.reduce((acc, e) => {
    acc[e] = quejas.filter(q => q.estado === e).length;
    return acc;
  }, {});

  return (
    <div>
      <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:16 }}>
        <h2 style={{ ...s.pageTitle, marginBottom:0 }}>Quejas y Reportes ({quejas.length})</h2>
        <button style={s.btnPrimary} onClick={() => setShowModal(true)}>📣 Nueva queja</button>
      </div>

      {msg && <div style={s.msgBox}>{msg}</div>}

      {/* Resumen */}
      <div style={{ display:"flex", gap:12, marginBottom:16 }}>
        {[{ label:"Pendientes", estado:"PENDIENTE", color:C.warning },
          { label:"En revisión", estado:"EN_REVISION", color:C.info },
          { label:"Resueltas",  estado:"RESUELTA",    color:C.primary }].map(x => (
          <div key={x.estado} style={{ ...s.statCard, flex:1, cursor:"pointer",
            border: filtroEstado===x.estado ? `2px solid ${x.color}` : `1px solid ${C.border}` }}
            onClick={() => setFiltroEstado(filtroEstado===x.estado ? "TODAS" : x.estado)}>
            <div style={{ width:12, height:12, borderRadius:"50%", background:x.color }} />
            <div>
              <p style={{ ...s.statNum, fontSize:22, color:x.color }}>{conteo[x.estado]||0}</p>
              <p style={s.statLabel}>{x.label}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Filtro */}
      <div style={{ display:"flex", gap:8, marginBottom:12 }}>
        {["TODAS",...ESTADOS_QUEJA].map(e => (
          <button key={e}
            style={{ ...s.chipBtn,
              background: filtroEstado===e ? C.primary : C.white,
              color: filtroEstado===e ? C.white : C.text,
              border:`1px solid ${C.border}` }}
            onClick={() => setFiltroEstado(e)}>
            {e}
          </button>
        ))}
      </div>

      <div style={s.card}>
        {filtradas.length === 0 ? (
          <p style={{ textAlign:"center", color:C.gray, padding:32 }}>No hay quejas en este estado</p>
        ) : (
          <table style={s.table}>
            <thead><tr>
              {["Fecha","Usuario","Ruta","Tipo","Descripción","Estado","Acción"].map(h => <th key={h} style={s.th}>{h}</th>)}
            </tr></thead>
            <tbody>
              {filtradas.map((q,i) => (
                <tr key={q.id} style={{ background: i%2===0 ? C.bg : C.white }}>
                  <td style={s.td}>{new Date(q.createdAt).toLocaleDateString("es-CO")}</td>
                  <td style={s.td}>{q.usuario?.nombre || "—"}</td>
                  <td style={s.td}>
                    <span style={{ ...s.badge, background:C.light, color:C.dark }}>
                      R{q.ruta?.numero} — {q.ruta?.nombre}
                    </span>
                  </td>
                  <td style={s.td}>
                    <span style={{ fontSize:16 }}>{tipoIcon[q.tipo]}</span>{" "}
                    <span style={{ fontSize:12 }}>{q.tipo}</span>
                  </td>
                  <td style={{ ...s.td, maxWidth:220 }}>
                    <span style={{ fontSize:12 }}>{q.descripcion}</span>
                  </td>
                  <td style={s.td}>
                    <span style={{ ...s.badge,
                      background: estadoQuejaColor[q.estado]+"20",
                      color: estadoQuejaColor[q.estado] }}>
                      {q.estado}
                    </span>
                  </td>
                  <td style={s.td}>
                    <select style={{ ...s.input, padding:"4px 8px", fontSize:12, width:"auto" }}
                      value={q.estado}
                      onChange={e => cambiarEstado(q.id, e.target.value)}>
                      {ESTADOS_QUEJA.map(e => <option key={e} value={e}>{e}</option>)}
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Modal nueva queja */}
      {showModal && (
        <div style={s.modalOverlay}>
          <div style={s.modalBox}>
            <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:20 }}>
              <h3 style={{ fontSize:18, fontWeight:"700", color:C.dark }}>📣 Reportar queja</h3>
              <button style={{ background:"none", fontSize:22, color:C.gray }}
                onClick={() => setShowModal(false)}>✕</button>
            </div>
            <form onSubmit={enviarQueja} style={{ display:"flex", flexDirection:"column", gap:14 }}>
              <div>
                <label style={s.label}>Ruta afectada</label>
                <select style={s.input} value={form.rutaId}
                  onChange={e => setForm(f => ({...f, rutaId:e.target.value}))} required>
                  <option value="">Selecciona una ruta…</option>
                  {rutas.map(r => (
                    <option key={r.id} value={r.id}>R{r.numero} — {r.nombre}</option>
                  ))}
                </select>
              </div>
              <div>
                <label style={s.label}>Tipo de queja</label>
                <select style={s.input} value={form.tipo}
                  onChange={e => setForm(f => ({...f, tipo:e.target.value}))}>
                  {TIPOS.map(t => (
                    <option key={t} value={t}>{tipoIcon[t]} {t}</option>
                  ))}
                </select>
              </div>
              <div>
                <label style={s.label}>Descripción</label>
                <textarea style={{ ...s.input, height:100, resize:"vertical" }}
                  value={form.descripcion}
                  onChange={e => setForm(f => ({...f, descripcion:e.target.value}))}
                  placeholder="Describe lo que observaste…" required />
              </div>
              <div style={{ display:"flex", gap:10 }}>
                <button type="submit" style={s.btnPrimary} disabled={saving}>
                  {saving ? "Enviando…" : "📣 Enviar queja"}
                </button>
                <button type="button" style={s.btnOutline} onClick={() => setShowModal(false)}>
                  Cancelar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

/* ── Auditoría ───────────────────────────────────── */
function Auditoria({ token }) {
  const [logs, setLogs] = useState([]);
  useEffect(() => {
    api(token).get("/admin/auditoria").then(r => setLogs(r.data.data)).catch(console.error);
  }, [token]);
  return (
    <div>
      <h2 style={s.pageTitle}>Auditoría ({logs.length} registros)</h2>
      <div style={s.card}>
        <table style={s.table}>
          <thead><tr>
            {["Fecha","Usuario","Acción","Detalle"].map(h=><th key={h} style={s.th}>{h}</th>)}
          </tr></thead>
          <tbody>
            {logs.map((l,i) => (
              <tr key={l.id} style={{ background: i%2===0 ? C.bg : C.white }}>
                <td style={s.td}>{new Date(l.createdAt).toLocaleString("es-CO")}</td>
                <td style={s.td}>{l.usuario?.nombre || "—"}</td>
                <td style={s.td}><span style={s.badge}>{l.accion}</span></td>
                <td style={s.td}>{l.detalle}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* ── Spinner ─────────────────────────────────────── */
function Spinner() {
  return (
    <div style={{ display:"flex", justifyContent:"center", padding:40 }}>
      <div style={{ width:40, height:40, border:`4px solid ${C.light}`,
        borderTopColor:C.primary, borderRadius:"50%",
        animation:"spin 0.8s linear infinite" }} />
    </div>
  );
}

/* ── App Root ────────────────────────────────────── */
export default function App() {
  const [token,   setToken]   = useState(localStorage.getItem("token") || "");
  const [usuario, setUsuario] = useState(null);
  const [active,  setActive]  = useState("dashboard");

  const handleLogin  = (tk, usr) => { setToken(tk); setUsuario(usr); localStorage.setItem("token", tk); };
  const handleLogout = () => { setToken(""); setUsuario(null); localStorage.removeItem("token"); };

  if (!token) return <Login onLogin={handleLogin} />;

  const pages = {
    dashboard: <Dashboard token={token} />,
    mapa:      <MapaRutas token={token} />,
    rutas:     <RutasManager token={token} />,
    usuarios:  <Usuarios token={token} />,
    quejas:    <Quejas token={token} />,
    auditoria: <Auditoria token={token} />,
  };

  return (
    <div style={s.appLayout}>
      <style>{`
        * { box-sizing:border-box; margin:0; padding:0; font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif; }
        @keyframes spin { to { transform:rotate(360deg); } }
        button { cursor:pointer; border:none; outline:none; }
        input, select, textarea { outline:none; }
        table { border-collapse:collapse; width:100%; }
        ::-webkit-scrollbar { width:6px; }
        ::-webkit-scrollbar-thumb { background:${C.pale}; border-radius:3px; }
      `}</style>
      <Sidebar active={active} setActive={setActive} onLogout={handleLogout} />
      <main style={s.mainContent}>
        <div style={s.topBar}>
          <span style={s.topBarTitle}>
            {active.charAt(0).toUpperCase() + active.slice(1)}
          </span>
          <span style={s.topBarUser}>👤 {usuario?.nombre || "Admin"}</span>
        </div>
        <div style={s.pageContent}>{pages[active]}</div>
      </main>
    </div>
  );
}

/* ── Styles ──────────────────────────────────────── */
const s = {
  loginPage:    { minHeight:"100vh", display:"flex", alignItems:"center", justifyContent:"center", background:C.bg },
  loginCard:    { background:C.white, borderRadius:16, padding:40, width:380, boxShadow:"0 8px 32px rgba(0,0,0,0.10)" },
  loginHeader:  { textAlign:"center", marginBottom:28 },
  loginTitle:   { fontSize:28, fontWeight:"700", color:C.dark, margin:"8px 0 4px" },
  loginSub:     { fontSize:13, color:C.gray },
  label:        { fontSize:11, fontWeight:"600", color:C.gray, textTransform:"uppercase", letterSpacing:"0.05em", display:"block", marginBottom:4 },
  input:        { padding:"10px 12px", borderRadius:8, border:`1px solid ${C.border}`, fontSize:14, color:C.text, background:"#F8F8F8", width:"100%" },
  btnPrimary:   { padding:"11px 20px", background:C.primary, color:C.white, borderRadius:10, fontSize:14, fontWeight:"600" },
  btnOutline:   { padding:"11px 20px", background:"transparent", color:C.primary, borderRadius:10, fontSize:14, fontWeight:"600", border:`1px solid ${C.primary}` },
  btnSm:        { padding:"5px 10px", background:"transparent", fontSize:16, borderRadius:6 },
  chipBtn:      { padding:"6px 14px", fontSize:12, fontWeight:"600", borderRadius:20, border:`1px solid ${C.border}`, background:C.white, color:C.text },
  chipBtnActive:{ background:C.primary, color:C.white, border:`1px solid ${C.primary}` },
  errMsg:       { color:C.error, fontSize:13, textAlign:"center" },
  appLayout:    { display:"flex", minHeight:"100vh", background:C.bg },
  sidebar:      { width:220, background:C.dark, display:"flex", flexDirection:"column", padding:"0 0 20px", position:"sticky", top:0, height:"100vh" },
  sidebarLogo:  { padding:"24px 20px 20px", display:"flex", alignItems:"center", gap:10, borderBottom:`1px solid rgba(255,255,255,0.1)` },
  sidebarName:  { fontSize:17, fontWeight:"700", color:C.white },
  navItem:      { display:"flex", alignItems:"center", padding:"12px 20px", background:"transparent", color:"rgba(255,255,255,0.75)", fontSize:14, width:"100%", textAlign:"left" },
  navItemActive:{ background:"rgba(255,255,255,0.12)", color:C.white, borderLeft:`3px solid #1D9E75` },
  logoutBtn:    { margin:"0 16px", padding:"10px 16px", background:"rgba(255,255,255,0.08)", color:"rgba(255,255,255,0.6)", borderRadius:8, fontSize:13, width:"calc(100% - 32px)" },
  mainContent:  { flex:1, display:"flex", flexDirection:"column", overflow:"auto" },
  topBar:       { background:C.white, padding:"14px 28px", display:"flex", justifyContent:"space-between", alignItems:"center", borderBottom:`1px solid ${C.border}`, position:"sticky", top:0, zIndex:10 },
  topBarTitle:  { fontSize:18, fontWeight:"600", color:C.dark },
  topBarUser:   { fontSize:13, color:C.gray },
  pageContent:  { padding:28 },
  pageTitle:    { fontSize:20, fontWeight:"700", color:C.dark, marginBottom:16 },
  statsGrid:    { display:"grid", gridTemplateColumns:"repeat(4,1fr)", gap:16, marginBottom:24 },
  statCard:     { background:C.white, borderRadius:12, padding:"20px 24px", display:"flex", alignItems:"center", gap:16, boxShadow:"0 2px 8px rgba(0,0,0,0.06)", border:`1px solid ${C.border}` },
  statNum:      { fontSize:28, fontWeight:"700" },
  statLabel:    { fontSize:12, color:C.gray, marginTop:2 },
  card:         { background:C.white, borderRadius:12, padding:20, marginBottom:20, boxShadow:"0 2px 8px rgba(0,0,0,0.06)", border:`1px solid ${C.border}` },
  cardTitle:    { fontSize:15, fontWeight:"600", color:C.dark, marginBottom:14 },
  formGrid:     { display:"grid", gridTemplateColumns:"repeat(3,1fr)", gap:16 },
  table:        { width:"100%" },
  th:           { padding:"10px 12px", background:C.dark, color:C.white, fontSize:12, fontWeight:"600", textAlign:"left" },
  td:           { padding:"10px 12px", fontSize:13, color:C.text, borderBottom:`1px solid ${C.border}` },
  badge:        { padding:"3px 10px", borderRadius:20, fontSize:11, fontWeight:"600", background:C.light, color:C.dark },
  msgBox:       { background:C.light, border:`1px solid ${C.primary}`, borderRadius:8, padding:"10px 16px", marginBottom:16, color:C.dark, fontSize:13 },
  modalOverlay: { position:"fixed", inset:0, background:"rgba(0,0,0,0.5)", display:"flex", alignItems:"center", justifyContent:"center", zIndex:1000 },
  modalBox:     { background:C.white, borderRadius:16, padding:28, width:"90%", maxWidth:500, boxShadow:"0 16px 48px rgba(0,0,0,0.2)" },
};
